import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ query: vi.fn() }));

vi.mock("../../src/lib/database", () => ({
  getDatabasePool: () => ({ query: mocks.query })
}));

import {
  NvidiaEntitlementRequiredError,
  resolveVerifiedNvidiaEntitlements
} from "../../src/lib/nvidia/entitlements";

const institutionId = "123e4567-e89b-42d3-a456-426614174000";

describe("verified NVIDIA entitlements", () => {
  beforeEach(() => vi.clearAllMocks());

  it("uses an active personal Stripe subscription", async () => {
    mocks.query.mockResolvedValueOnce({ rows: [{ plan_code: "level_2" }] });

    await expect(resolveVerifiedNvidiaEntitlements({ userId: "user-1" }))
      .resolves.toEqual({
        planCode: "level_2",
        personalSubscription: true,
        institutionSubscription: false
      });

    expect(mocks.query).toHaveBeenCalledWith(
      expect.stringContaining("current_period_end > NOW()"),
      ["user-1"]
    );
  });

  it("requires active membership and an active institution subscription", async () => {
    mocks.query
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ "?column?": 1 }] })
      .mockResolvedValueOnce({ rows: [{ plan_code: "level_3" }] });

    await expect(resolveVerifiedNvidiaEntitlements({
      userId: "learner-1",
      institutionId
    })).resolves.toEqual({
      planCode: "level_3",
      personalSubscription: false,
      institutionSubscription: true,
      institutionId
    });
  });

  it("prefers the personal plan while still requiring the institution subscription", async () => {
    mocks.query
      .mockResolvedValueOnce({ rows: [{ plan_code: "level_2" }] })
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ "?column?": 1 }] })
      .mockResolvedValueOnce({ rows: [{ plan_code: "level_3" }] });

    await expect(resolveVerifiedNvidiaEntitlements({
      userId: "learner-1",
      institutionId
    })).resolves.toMatchObject({
      planCode: "level_2",
      personalSubscription: true,
      institutionSubscription: true
    });
  });

  it("fails closed when no active personal or institutional subscription exists", async () => {
    mocks.query.mockResolvedValue({ rows: [], rowCount: 0 });

    await expect(resolveVerifiedNvidiaEntitlements({ userId: "user-1" }))
      .rejects.toBeInstanceOf(NvidiaEntitlementRequiredError);
  });

  it("rejects inactive institution membership", async () => {
    mocks.query
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rowCount: 0, rows: [] });

    await expect(resolveVerifiedNvidiaEntitlements({
      userId: "learner-1",
      institutionId
    })).rejects.toBeInstanceOf(NvidiaEntitlementRequiredError);
    expect(mocks.query).toHaveBeenCalledTimes(2);
  });

  it("does not accept unsupported plan codes", async () => {
    mocks.query.mockResolvedValueOnce({ rows: [{ plan_code: "free" }] });

    await expect(resolveVerifiedNvidiaEntitlements({ userId: "user-1" }))
      .rejects.toBeInstanceOf(NvidiaEntitlementRequiredError);
  });

  it("validates IDs before querying the database", async () => {
    await expect(resolveVerifiedNvidiaEntitlements({
      userId: "user-1",
      institutionId: "bad-id"
    })).rejects.toThrow(TypeError);
    expect(mocks.query).not.toHaveBeenCalled();
  });
});
