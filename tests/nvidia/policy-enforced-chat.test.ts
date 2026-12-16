import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  resolve: vi.fn(),
  entitlements: vi.fn(),
  reserve: vi.fn(),
  settle: vi.fn(),
  release: vi.fn()
}));

vi.mock("../../src/lib/nvidia/policy", () => ({
  resolveNvidiaUsagePolicies: mocks.resolve
}));
vi.mock("../../src/lib/nvidia/entitlements", () => ({
  resolveVerifiedNvidiaEntitlements: mocks.entitlements
}));
vi.mock("../../src/lib/nvidia/usage", () => ({
  reserveNvidiaUsage: mocks.reserve,
  settleNvidiaUsage: mocks.settle,
  releaseNvidiaUsageReservation: mocks.release
}));

import { createNvidiaChatCompletionWithPolicy } from "../../src/lib/nvidia/policy-enforced-chat";

const input = {
  userId: "learner-1",
  institutionId: "123e4567-e89b-42d3-a456-426614174000",
  options: { messages: [{ role: "user" as const, content: "Bonjour" }] },
  reservedTokens: 200
};
const individualPolicy = { maxRequestsPerMonth: 50, maxTokensPerMonth: 20_000 };
const institutionPolicy = {
  institutionId: input.institutionId,
  policy: { maxRequestsPerMonth: 500, maxTokensPerMonth: 200_000 }
};

function configureNvidia() {
  vi.stubEnv("NODE_ENV", "test");
  vi.stubEnv("NVIDIA_ENABLED", "true");
  vi.stubEnv("NVIDIA_API_KEY", "test-secret-never-real");
  vi.stubEnv("NVIDIA_NIM_MODEL", "test-model");
  vi.stubEnv("NVIDIA_NIM_BASE_URL", "https://integrate.api.nvidia.com/v1");
  vi.stubEnv("NVIDIA_NIM_ALLOWED_HOSTS", "");
}

describe("policy-enforced NVIDIA chat", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    configureNvidia();
    vi.stubGlobal("fetch", vi.fn());
    mocks.entitlements.mockResolvedValue({
      planCode: "level_3",
      personalSubscription: true,
      institutionSubscription: true,
      institutionId: input.institutionId
    });
    mocks.resolve.mockResolvedValue({ individualPolicy, institutionPolicy, source: "plan" });
    mocks.reserve.mockResolvedValue({
      allowed: true,
      reservationId: "reservation-1",
      periodStart: "2026-12-01"
    });
    mocks.settle.mockResolvedValue(true);
    mocks.release.mockResolvedValue(true);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("resolves verified plan and institution policy before reserving", async () => {
    vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({
      model: "test-model",
      choices: [{ message: { content: "Réponse" } }],
      usage: { prompt_tokens: 7, completion_tokens: 5, total_tokens: 12 }
    }), { status: 200 }));

    await createNvidiaChatCompletionWithPolicy(input);

    expect(mocks.entitlements).toHaveBeenCalledWith({
      userId: "learner-1",
      institutionId: input.institutionId
    });
    expect(mocks.resolve).toHaveBeenCalledWith({
      userId: "learner-1",
      planCode: "level_3",
      institutionId: input.institutionId
    });
    expect(mocks.reserve).toHaveBeenCalledWith({
      userId: "learner-1",
      reservedTokens: 200,
      policy: individualPolicy,
      institution: institutionPolicy
    });
    expect(mocks.settle).toHaveBeenCalledWith("reservation-1", 12);
  });

  it("does not reserve or call NVIDIA when policy resolution fails", async () => {
    mocks.entitlements.mockRejectedValue(new Error("No verified subscription"));

    await expect(createNvidiaChatCompletionWithPolicy(input)).rejects.toThrow("No verified subscription");
    expect(mocks.reserve).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("does not call NVIDIA when quota reservation is denied", async () => {
    mocks.reserve.mockResolvedValue({ allowed: false, reason: "QUOTA_EXCEEDED" });

    await expect(createNvidiaChatCompletionWithPolicy(input))
      .rejects.toMatchObject({ name: "NvidiaProviderError", code: "QUOTA_EXCEEDED" });
    expect(fetch).not.toHaveBeenCalled();
    expect(mocks.settle).not.toHaveBeenCalled();
  });

  it("charges the full reservation when NVIDIA omits usage metadata", async () => {
    vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({
      model: "test-model",
      choices: [{ message: { content: "Réponse" } }]
    }), { status: 200 }));

    await createNvidiaChatCompletionWithPolicy(input);
    expect(mocks.settle).toHaveBeenCalledWith("reservation-1", 200);
  });

  it("releases the reservation when the provider fails", async () => {
    vi.mocked(fetch).mockResolvedValue(new Response("provider unavailable", { status: 503 }));

    await expect(createNvidiaChatCompletionWithPolicy(input))
      .rejects.toMatchObject({ name: "NvidiaProviderError", code: "UPSTREAM_ERROR" });
    expect(mocks.release).toHaveBeenCalledWith("reservation-1");
    expect(mocks.settle).not.toHaveBeenCalled();
  });

  it("fails closed when quota settlement is not confirmed", async () => {
    mocks.settle.mockResolvedValue(false);
    vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({
      model: "test-model",
      choices: [{ message: { content: "Réponse" } }],
      usage: { prompt_tokens: 2, completion_tokens: 2, total_tokens: 4 }
    }), { status: 200 }));

    await expect(createNvidiaChatCompletionWithPolicy(input))
      .rejects.toMatchObject({
        name: "NvidiaProviderError",
        code: "USAGE_RECONCILIATION_FAILED"
      });
  });
});
