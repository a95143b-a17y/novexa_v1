import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  poolQuery: vi.fn(),
  clientQuery: vi.fn(),
  release: vi.fn(),
  connect: vi.fn()
}));

vi.mock("../../src/lib/auth-guards", () => ({
  getSessionFromHeaders: mocks.getSession
}));
vi.mock("../../src/lib/database", () => ({
  isDatabaseConfigured: () => true,
  getDatabasePool: () => ({
    query: mocks.poolQuery,
    connect: mocks.connect
  })
}));

import { GET, PATCH, POST } from "../../src/app/api/admin/providers/nvidia/policies/route";

const policyId = "123e4567-e89b-42d3-a456-426614174000";

function request(method: string, body?: unknown) {
  return new NextRequest("http://localhost/api/admin/providers/nvidia/policies", {
    method,
    headers: { "content-type": "application/json", origin: "http://localhost" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) })
  });
}

describe("NVIDIA quota policy admin route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getSession.mockResolvedValue({
      user: { id: "admin-2", role: "platform_admin" }
    });
    mocks.poolQuery.mockResolvedValue({ rows: [], rowCount: 0 });
    mocks.clientQuery.mockResolvedValue({ rows: [], rowCount: 1 });
    mocks.connect.mockResolvedValue({
      query: mocks.clientQuery,
      release: mocks.release
    });
  });

  it("requires an authenticated platform administrator", async () => {
    mocks.getSession.mockResolvedValueOnce(null);
    const response = await GET(request("GET"));
    expect(response.status).toBe(401);

    mocks.getSession.mockResolvedValueOnce({ user: { id: "teacher-1", role: "teacher" } });
    const forbidden = await GET(request("GET"));
    expect(forbidden.status).toBe(403);
  });

  it("lists policy metadata only for platform administrators", async () => {
    mocks.poolQuery.mockResolvedValueOnce({ rows: [{ id: policyId, status: "draft" }] });
    const response = await GET(request("GET"));
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      policies: [{ id: policyId, status: "draft" }]
    });
  });

  it("rejects cross-origin policy mutations", async () => {
    const crossOrigin = new NextRequest("http://localhost/api/admin/providers/nvidia/policies", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "https://attacker.example" },
      body: JSON.stringify({
        scopeType: "plan",
        scopeKey: "level_2",
        maxRequestsPerMonth: 100,
        maxTokensPerMonth: 50_000
      })
    });
    const response = await POST(crossOrigin);
    expect(response.status).toBe(403);
    expect(mocks.connect).not.toHaveBeenCalled();
  });

  it("creates a draft policy and an audit proposal, never an active policy", async () => {
    mocks.clientQuery.mockImplementation(async (sql: string) => {
      if (sql.includes("INSERT INTO nvidia_quota_policies")) {
        return { rows: [{
          id: policyId,
          scope_type: "plan",
          scope_key: "level_2",
          max_requests_per_month: 100,
          max_tokens_per_month: 50_000,
          status: "draft",
          created_by: "admin-2"
        }], rowCount: 1 };
      }
      return { rows: [], rowCount: 1 };
    });

    const response = await POST(request("POST", {
      scopeType: "plan",
      scopeKey: "level_2",
      maxRequestsPerMonth: 100,
      maxTokensPerMonth: 50_000
    }));

    expect(response.status).toBe(201);
    expect(mocks.clientQuery).toHaveBeenCalledWith(
      expect.stringContaining("VALUES ($1, $2, $3, $4, 'draft', $5)"),
      ["plan", "level_2", 100, 50_000, "admin-2"]
    );
    expect(mocks.clientQuery).toHaveBeenCalledWith(
      expect.stringContaining("nvidia.quota_policy.created"),
      expect.any(Array)
    );
    expect(mocks.clientQuery).toHaveBeenCalledWith("COMMIT");
  });

  it("rejects unknown plan codes and invalid quota values", async () => {
    const invalidPlan = await POST(request("POST", {
      scopeType: "plan",
      scopeKey: "free",
      maxRequestsPerMonth: 100,
      maxTokensPerMonth: 50_000
    }));
    expect(invalidPlan.status).toBe(400);

    const invalidTokens = await POST(request("POST", {
      scopeType: "user",
      scopeKey: "user-1",
      maxRequestsPerMonth: 100,
      maxTokensPerMonth: -10
    }));
    expect(invalidTokens.status).toBe(400);
    expect(mocks.connect).not.toHaveBeenCalled();
  });

  it("prevents the policy creator from approving their own draft", async () => {
    mocks.clientQuery.mockImplementation(async (sql: string) => {
      if (sql.includes("SELECT id, scope_type")) {
        return { rows: [{
          id: policyId,
          scope_type: "plan",
          scope_key: "level_2",
          created_by: "admin-2",
          status: "draft",
          effective_from: null,
          effective_until: null
        }], rowCount: 1 };
      }
      return { rows: [], rowCount: 1 };
    });

    const response = await PATCH(request("PATCH", { policyId }));
    expect(response.status).toBe(403);
    expect(mocks.clientQuery).toHaveBeenCalledWith("ROLLBACK");
    expect(mocks.clientQuery.mock.calls.some(([sql]) => String(sql).includes("SET status = 'active'"))).toBe(false);
  });

  it("activates a draft only after a different administrator approves it", async () => {
    mocks.clientQuery.mockImplementation(async (sql: string) => {
      if (sql.includes("SELECT id, scope_type")) {
        return { rows: [{
          id: policyId,
          scope_type: "plan",
          scope_key: "level_2",
          created_by: "admin-1",
          status: "draft",
          effective_from: null,
          effective_until: null
        }], rowCount: 1 };
      }
      if (sql.includes("SET status = 'active'")) {
        return { rows: [{
          id: policyId,
          scope_type: "plan",
          scope_key: "level_2",
          max_requests_per_month: 100,
          max_tokens_per_month: 50_000,
          status: "active",
          created_by: "admin-1"
        }], rowCount: 1 };
      }
      return { rows: [], rowCount: 1 };
    });

    const response = await PATCH(request("PATCH", { policyId }));
    expect(response.status).toBe(200);
    expect(mocks.clientQuery).toHaveBeenCalledWith(
      expect.stringContaining("SET status = 'archived'"),
      ["plan", "level_2"]
    );
    expect(mocks.clientQuery).toHaveBeenCalledWith(
      expect.stringContaining("nvidia.quota_policy.activated"),
      expect.any(Array)
    );
    expect(mocks.clientQuery).toHaveBeenCalledWith("COMMIT");
  });
});
