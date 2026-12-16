import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  query: vi.fn(),
  release: vi.fn(),
  connect: vi.fn()
}));

vi.mock("../../src/lib/database", () => ({
  getDatabasePool: () => ({ connect: mocks.connect })
}));

import {
  releaseNvidiaUsageReservation,
  reserveNvidiaUsage,
  settleNvidiaUsage
} from "../../src/lib/nvidia/usage";

const policy = { maxRequestsPerMonth: 100, maxTokensPerMonth: 50_000 };

describe("NVIDIA usage reservations", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.connect.mockResolvedValue({ query: mocks.query, release: mocks.release });
  });

  it("reserves requests and tokens atomically for the UTC month", async () => {
    mocks.query.mockImplementation(async (sql: string) => {
      if (sql.includes("UPDATE nvidia_usage_buckets")) {
        return { rowCount: 1, rows: [{ request_count: 1 }] };
      }
      if (sql.includes("INSERT INTO nvidia_usage_reservations")) {
        return { rowCount: 1, rows: [{ id: "reservation-1" }] };
      }
      return { rowCount: 1, rows: [] };
    });

    await expect(reserveNvidiaUsage({
      userId: "user-1",
      reservedTokens: 1200,
      policy,
      now: new Date("2026-12-15T23:30:00-05:00")
    })).resolves.toEqual({
      allowed: true,
      reservationId: "reservation-1",
      periodStart: "2026-12-01"
    });

    expect(mocks.query).toHaveBeenCalledWith(
      expect.stringContaining("request_count < $4"),
      ["user-1", "2026-12-01", 1200, 100, 50_000]
    );
    expect(mocks.query).toHaveBeenCalledWith("COMMIT");
    expect(mocks.release).toHaveBeenCalledOnce();
  });

  it("rejects a reservation when the atomic bucket update returns no row", async () => {
    mocks.query.mockImplementation(async (sql: string) => {
      if (sql.includes("UPDATE nvidia_usage_buckets")) return { rowCount: 0, rows: [] };
      return { rowCount: 1, rows: [] };
    });

    await expect(reserveNvidiaUsage({
      userId: "user-1",
      reservedTokens: 1000,
      policy
    })).resolves.toEqual({ allowed: false, reason: "QUOTA_EXCEEDED" });

    expect(mocks.query).toHaveBeenCalledWith("ROLLBACK");
    expect(mocks.query.mock.calls.some(([sql]) => String(sql).includes("INSERT INTO nvidia_usage_reservations"))).toBe(false);
  });

  it("validates the policy and reservation before opening a database connection", async () => {
    await expect(reserveNvidiaUsage({
      userId: "user-1",
      reservedTokens: 0,
      policy
    })).rejects.toThrow(TypeError);
    await expect(reserveNvidiaUsage({
      userId: "user-1",
      reservedTokens: 100,
      policy: { maxRequestsPerMonth: 0, maxTokensPerMonth: 100 }
    })).rejects.toThrow(TypeError);
    expect(mocks.connect).not.toHaveBeenCalled();
  });

  it("settles a reservation once and records actual token usage", async () => {
    mocks.query.mockImplementation(async (sql: string) => {
      if (sql.includes("SELECT user_id")) {
        return { rowCount: 1, rows: [{
          user_id: "user-1",
          period_start: "2026-12-01",
          reserved_tokens: 1200
        }] };
      }
      return { rowCount: 1, rows: [] };
    });

    await expect(settleNvidiaUsage("reservation-1", 980)).resolves.toBe(true);
    expect(mocks.query).toHaveBeenCalledWith(
      expect.stringContaining("consumed_tokens = consumed_tokens + $4"),
      ["user-1", "2026-12-01", 1200, 980]
    );
    expect(mocks.query).toHaveBeenCalledWith("COMMIT");
  });

  it("does not settle a reservation that is already closed or missing", async () => {
    mocks.query.mockImplementation(async (sql: string) => {
      if (sql.includes("SELECT user_id")) return { rowCount: 0, rows: [] };
      return { rowCount: 1, rows: [] };
    });

    await expect(settleNvidiaUsage("reservation-closed", 20)).resolves.toBe(false);
    expect(mocks.query).toHaveBeenCalledWith("ROLLBACK");
  });

  it("releases unused tokens after a failed provider call", async () => {
    mocks.query.mockImplementation(async (sql: string) => {
      if (sql.includes("SELECT user_id")) {
        return { rowCount: 1, rows: [{
          user_id: "user-1",
          period_start: "2026-12-01",
          reserved_tokens: 1200
        }] };
      }
      return { rowCount: 1, rows: [] };
    });

    await expect(releaseNvidiaUsageReservation("reservation-1")).resolves.toBe(true);
    expect(mocks.query).toHaveBeenCalledWith(
      expect.stringContaining("reserved_tokens = reserved_tokens - $3"),
      ["user-1", "2026-12-01", 1200]
    );
    expect(mocks.query).toHaveBeenCalledWith("COMMIT");
  });

  it("requires an active institution membership before reserving pooled quota", async () => {
    mocks.query.mockImplementation(async (sql: string) => {
      if (sql.includes("FROM institution_memberships")) return { rowCount: 0, rows: [] };
      return { rowCount: 1, rows: [] };
    });

    await expect(reserveNvidiaUsage({
      userId: "user-1",
      reservedTokens: 500,
      policy,
      institution: {
        institutionId: "123e4567-e89b-42d3-a456-426614174000",
        policy
      }
    })).resolves.toEqual({
      allowed: false,
      reason: "INSTITUTION_MEMBERSHIP_REQUIRED"
    });

    expect(mocks.query.mock.calls.some(([sql]) => String(sql).includes("UPDATE nvidia_usage_buckets"))).toBe(false);
    expect(mocks.query).toHaveBeenCalledWith("ROLLBACK");
  });

  it("reserves individual and institution allowances in one transaction", async () => {
    mocks.query.mockImplementation(async (sql: string) => {
      if (sql.includes("UPDATE nvidia_usage_buckets") ||
          sql.includes("UPDATE nvidia_institution_usage_buckets")) {
        return { rowCount: 1, rows: [{ request_count: 1 }] };
      }
      if (sql.includes("INSERT INTO nvidia_usage_reservations")) {
        return { rowCount: 1, rows: [{ id: "reservation-org-1" }] };
      }
      return { rowCount: 1, rows: [] };
    });

    await expect(reserveNvidiaUsage({
      userId: "user-1",
      reservedTokens: 500,
      policy,
      institution: {
        institutionId: "123e4567-e89b-42d3-a456-426614174000",
        policy
      }
    })).resolves.toMatchObject({ allowed: true, reservationId: "reservation-org-1" });

    expect(mocks.query).toHaveBeenCalledWith(
      expect.stringContaining("FROM institution_memberships"),
      ["123e4567-e89b-42d3-a456-426614174000", "user-1"]
    );
    expect(mocks.query).toHaveBeenCalledWith(
      expect.stringContaining("UPDATE nvidia_institution_usage_buckets"),
      ["123e4567-e89b-42d3-a456-426614174000", expect.any(String), 500, 100, 50_000]
    );
    expect(mocks.query).toHaveBeenCalledWith(
      expect.stringContaining("institution_id"),
      ["user-1", expect.any(String), 500, "123e4567-e89b-42d3-a456-426614174000"]
    );
    expect(mocks.query).toHaveBeenCalledWith("COMMIT");
  });

  it("rolls back the personal reservation if the institution ceiling is reached", async () => {
    mocks.query.mockImplementation(async (sql: string) => {
      if (sql.includes("UPDATE nvidia_institution_usage_buckets")) return { rowCount: 0, rows: [] };
      if (sql.includes("UPDATE nvidia_usage_buckets")) return { rowCount: 1, rows: [] };
      return { rowCount: 1, rows: [] };
    });

    await expect(reserveNvidiaUsage({
      userId: "user-1",
      reservedTokens: 500,
      policy,
      institution: {
        institutionId: "123e4567-e89b-42d3-a456-426614174000",
        policy
      }
    })).resolves.toEqual({ allowed: false, reason: "QUOTA_EXCEEDED" });

    expect(mocks.query).toHaveBeenCalledWith("ROLLBACK");
    expect(mocks.query.mock.calls.some(([sql]) => String(sql).includes("INSERT INTO nvidia_usage_reservations"))).toBe(false);
  });

  it("settles both personal and institution counters for a pooled reservation", async () => {
    mocks.query.mockImplementation(async (sql: string) => {
      if (sql.includes("SELECT user_id")) {
        return { rowCount: 1, rows: [{
          user_id: "user-1",
          period_start: "2026-12-01",
          reserved_tokens: 500,
          institution_id: "123e4567-e89b-42d3-a456-426614174000"
        }] };
      }
      return { rowCount: 1, rows: [] };
    });

    await expect(settleNvidiaUsage("reservation-org-1", 420)).resolves.toBe(true);
    expect(mocks.query).toHaveBeenCalledWith(
      expect.stringContaining("UPDATE nvidia_institution_usage_buckets"),
      ["123e4567-e89b-42d3-a456-426614174000", "2026-12-01", 500, 420]
    );
    expect(mocks.query).toHaveBeenCalledWith("COMMIT");
  });

});
