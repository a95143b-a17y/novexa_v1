import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  reserve: vi.fn(),
  settle: vi.fn(),
  release: vi.fn()
}));

vi.mock("../../src/lib/nvidia/usage", () => ({
  reserveNvidiaUsage: mocks.reserve,
  settleNvidiaUsage: mocks.settle,
  releaseNvidiaUsageReservation: mocks.release
}));

import { createNvidiaChatCompletionWithQuota } from "../../src/lib/nvidia/quota-guard";

const input = {
  userId: "learner-1",
  options: { messages: [{ role: "user" as const, content: "Bonjour" }] },
  reservedTokens: 200,
  policy: { maxRequestsPerMonth: 50, maxTokensPerMonth: 20_000 }
};

function configureNvidia() {
  vi.stubEnv("NODE_ENV", "test");
  vi.stubEnv("NVIDIA_ENABLED", "true");
  vi.stubEnv("NVIDIA_API_KEY", "test-secret-never-real");
  vi.stubEnv("NVIDIA_NIM_MODEL", "test-model");
  vi.stubEnv("NVIDIA_NIM_BASE_URL", "https://integrate.api.nvidia.com/v1");
  vi.stubEnv("NVIDIA_NIM_ALLOWED_HOSTS", "");
}

describe("quota-guarded NVIDIA chat", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    configureNvidia();
    vi.stubGlobal("fetch", vi.fn());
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

  it("does not call NVIDIA when the monthly quota is exceeded", async () => {
    mocks.reserve.mockResolvedValue({ allowed: false, reason: "QUOTA_EXCEEDED" });

    await expect(createNvidiaChatCompletionWithQuota(input))
      .rejects.toMatchObject({ name: "NvidiaProviderError", code: "QUOTA_EXCEEDED" });

    expect(fetch).not.toHaveBeenCalled();
    expect(mocks.settle).not.toHaveBeenCalled();
  });

  it("reserves before calling NVIDIA and settles actual provider usage", async () => {
    vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({
      model: "test-model",
      choices: [{ message: { content: "Réponse" } }],
      usage: { prompt_tokens: 7, completion_tokens: 5, total_tokens: 12 }
    }), { status: 200 }));

    await expect(createNvidiaChatCompletionWithQuota(input))
      .resolves.toMatchObject({ content: "Réponse", usage: { totalTokens: 12 } });

    expect(mocks.reserve).toHaveBeenCalledWith({
      userId: "learner-1",
      reservedTokens: 200,
      policy: input.policy
    });
    expect(mocks.settle).toHaveBeenCalledWith("reservation-1", 12);
    expect(mocks.release).not.toHaveBeenCalled();
  });

  it("charges the full reservation when the provider omits usage metadata", async () => {
    vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({
      model: "test-model",
      choices: [{ message: { content: "Réponse" } }]
    }), { status: 200 }));

    await createNvidiaChatCompletionWithQuota(input);
    expect(mocks.settle).toHaveBeenCalledWith("reservation-1", 200);
  });

  it("releases reserved capacity when the provider call fails", async () => {
    vi.mocked(fetch).mockResolvedValue(new Response("provider unavailable", { status: 503 }));

    await expect(createNvidiaChatCompletionWithQuota(input))
      .rejects.toMatchObject({ name: "NvidiaProviderError", code: "UPSTREAM_ERROR" });

    expect(mocks.release).toHaveBeenCalledWith("reservation-1");
    expect(mocks.settle).not.toHaveBeenCalled();
  });

  it("fails closed when usage reconciliation cannot complete", async () => {
    mocks.settle.mockResolvedValue(false);
    vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({
      model: "test-model",
      choices: [{ message: { content: "Réponse" } }],
      usage: { prompt_tokens: 2, completion_tokens: 2, total_tokens: 4 }
    }), { status: 200 }));

    await expect(createNvidiaChatCompletionWithQuota(input))
      .rejects.toMatchObject({
        name: "NvidiaProviderError",
        code: "USAGE_RECONCILIATION_FAILED"
      });
    expect(mocks.release).not.toHaveBeenCalled();
  });
});
