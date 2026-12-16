import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ query: vi.fn() }));

vi.mock("../../src/lib/database", () => ({
  getDatabasePool: () => ({ query: mocks.query })
}));

import {
  NvidiaQuotaPolicyNotConfiguredError,
  resolveNvidiaUsagePolicies
} from "../../src/lib/nvidia/policy";

describe("NVIDIA quota policy resolver", () => {
  beforeEach(() => vi.clearAllMocks());

  it("uses a user override before the plan policy", async () => {
    mocks.query.mockResolvedValueOnce({
      rows: [{ max_requests_per_month: 20, max_tokens_per_month: "10000" }]
    });

    await expect(resolveNvidiaUsagePolicies({
      userId: "user-1",
      planCode: "level_2"
    })).resolves.toEqual({
      individualPolicy: { maxRequestsPerMonth: 20, maxTokensPerMonth: 10_000 },
      source: "user_override"
    });

    expect(mocks.query).toHaveBeenCalledTimes(1);
    expect(mocks.query).toHaveBeenCalledWith(
      expect.stringContaining("scope_type = $1"),
      ["user", "user-1"]
    );
  });

  it("falls back to the verified plan policy when no user override exists", async () => {
    mocks.query
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({
        rows: [{ max_requests_per_month: 100, max_tokens_per_month: "50000" }]
      });

    await expect(resolveNvidiaUsagePolicies({
      userId: "user-1",
      planCode: "level_3"
    })).resolves.toEqual({
      individualPolicy: { maxRequestsPerMonth: 100, maxTokensPerMonth: 50_000 },
      source: "plan"
    });
    expect(mocks.query).toHaveBeenNthCalledWith(2, expect.any(String), ["plan", "level_3"]);
  });

  it("requires a configured institution policy when an institution is supplied", async () => {
    mocks.query
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({
        rows: [{ max_requests_per_month: 100, max_tokens_per_month: "50000" }]
      })
      .mockResolvedValueOnce({
        rows: [{ max_requests_per_month: 500, max_tokens_per_month: "500000" }]
      });

    await expect(resolveNvidiaUsagePolicies({
      userId: "user-1",
      planCode: "level_3",
      institutionId: "123e4567-e89b-42d3-a456-426614174000"
    })).resolves.toMatchObject({
      source: "plan",
      institutionPolicy: {
        institutionId: "123e4567-e89b-42d3-a456-426614174000",
        policy: { maxRequestsPerMonth: 500, maxTokensPerMonth: 500_000 }
      }
    });
  });

  it("fails closed when no user override or plan policy is active", async () => {
    mocks.query.mockResolvedValue({ rows: [] });

    await expect(resolveNvidiaUsagePolicies({
      userId: "user-1",
      planCode: "level_2"
    })).rejects.toBeInstanceOf(NvidiaQuotaPolicyNotConfiguredError);
  });

  it("rejects malformed or unsafe policy values", async () => {
    mocks.query.mockResolvedValue({
      rows: [{ max_requests_per_month: 0, max_tokens_per_month: "99999999999999999999" }]
    });

    await expect(resolveNvidiaUsagePolicies({
      userId: "user-1",
      planCode: "level_2"
    })).rejects.toThrow("politique de quota NVIDIA enregistrée est invalide");
  });

  it("validates the institution identifier before querying", async () => {
    await expect(resolveNvidiaUsagePolicies({
      userId: "user-1",
      planCode: "level_2",
      institutionId: "not-a-uuid"
    })).rejects.toThrow(TypeError);
    expect(mocks.query).not.toHaveBeenCalled();
  });
});
