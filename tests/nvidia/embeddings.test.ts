import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createNvidiaEmbeddings } from "../../src/lib/nvidia/embeddings";

function configureEmbedding(overrides: Record<string, string> = {}) {
  vi.stubEnv("NODE_ENV", "test");
  vi.stubEnv("NVIDIA_ENABLED", "true");
  vi.stubEnv("NVIDIA_API_KEY", "test-secret-never-real");
  vi.stubEnv("NVIDIA_NIM_MODEL", "");
  vi.stubEnv("NVIDIA_NIM_EMBEDDING_MODEL", "nvidia/nemotron-3.5-embed-1b");
  vi.stubEnv("NVIDIA_NIM_BASE_URL", "https://integrate.api.nvidia.com/v1");
  vi.stubEnv("NVIDIA_NIM_ALLOWED_HOSTS", "");
  for (const [key, value] of Object.entries(overrides)) vi.stubEnv(key, value);
}

function providerError(promise: Promise<unknown>, code: string) {
  return expect(promise).rejects.toMatchObject({ name: "NvidiaProviderError", code });
}

describe("NVIDIA NIM embeddings adapter", () => {
  beforeEach(() => {
    configureEmbedding();
    vi.stubGlobal("fetch", vi.fn());
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("does not call the provider when NVIDIA is disabled", async () => {
    vi.stubEnv("NVIDIA_ENABLED", "false");
    await providerError(createNvidiaEmbeddings({ input: "cours de SES" }), "DISABLED");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("requires an explicit embedding model", async () => {
    vi.stubEnv("NVIDIA_NIM_EMBEDDING_MODEL", "");
    await providerError(createNvidiaEmbeddings({ input: "cours de SES" }), "NOT_CONFIGURED");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("validates and bounds inputs before network access", async () => {
    await providerError(createNvidiaEmbeddings({ input: "" }), "INVALID_INPUT");
    await providerError(createNvidiaEmbeddings({ input: ["un", " ".repeat(2)] }), "INVALID_INPUT");
    await providerError(createNvidiaEmbeddings({ input: "x".repeat(20_001) }), "INVALID_INPUT");
    await providerError(createNvidiaEmbeddings({ input: Array.from({ length: 17 }, () => "x") }), "INVALID_INPUT");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("sends a query embedding request and returns its vector", async () => {
    vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({
      model: "nvidia/nemotron-3.5-embed-1b",
      data: [{ index: 0, embedding: [0.1, -0.2, 0.3] }]
    }), { status: 200 }));

    await expect(createNvidiaEmbeddings({ input: "Quelle est la liberté ?", inputType: "query" }))
      .resolves.toEqual({
        model: "nvidia/nemotron-3.5-embed-1b",
        embeddings: [[0.1, -0.2, 0.3]]
      });

    const [url, init] = vi.mocked(fetch).mock.calls[0];
    expect(url).toBe("https://integrate.api.nvidia.com/v1/embeddings");
    expect(new Headers(init?.headers).get("authorization")).toBe("Bearer test-secret-never-real");
    expect(JSON.parse(String(init?.body))).toMatchObject({
      model: "nvidia/nemotron-3.5-embed-1b",
      input: "Quelle est la liberté ?",
      input_type: "query",
      encoding_format: "float",
      truncate: "NONE"
    });
    expect(init?.redirect).toBe("error");
    expect(init?.cache).toBe("no-store");
  });

  it("sorts batched vectors by their provider index", async () => {
    vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({
      data: [
        { index: 1, embedding: [0.4, 0.5] },
        { index: 0, embedding: [0.1, 0.2] }
      ]
    }), { status: 200 }));

    await expect(createNvidiaEmbeddings({ input: ["texte A", "texte B"], inputType: "passage" }))
      .resolves.toMatchObject({ embeddings: [[0.1, 0.2], [0.4, 0.5]] });
  });

  it("rejects malformed, non-finite, inconsistent or missing vectors", async () => {
    for (const data of [
      { data: [] },
      { data: [{ index: 0, embedding: [0.1, Number.NaN] }] },
      { data: [{ index: 0, embedding: [0.1, 0.2] }, { index: 1, embedding: [0.3] }] },
      { data: [{ index: 2, embedding: [0.1, 0.2] }] }
    ]) {
      vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify(data), { status: 200 }));
      await providerError(createNvidiaEmbeddings({ input: data.data.length === 2 ? ["A", "B"] : "A" }), "INVALID_RESPONSE");
    }
  });

  it("normalizes provider errors without exposing response content", async () => {
    vi.mocked(fetch).mockResolvedValue(new Response("private provider details", { status: 500 }));
    await expect(createNvidiaEmbeddings({ input: "texte" }))
      .rejects.toMatchObject({ code: "UPSTREAM_ERROR" });
    await expect(createNvidiaEmbeddings({ input: "texte" }))
      .rejects.not.toThrow("private provider details");
  });
});
