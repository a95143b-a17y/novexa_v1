import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getNvidiaPublicStatus, getNvidiaRuntimeConfig } from "../../src/lib/nvidia/config";
import { createNvidiaChatCompletion } from "../../src/lib/nvidia/client";

const validMessage = [{ role: "user" as const, content: "Bonjour" }];

function configureNvidia(overrides: Record<string, string> = {}) {
  vi.stubEnv("NODE_ENV", "test");
  vi.stubEnv("NVIDIA_ENABLED", "true");
  vi.stubEnv("NVIDIA_API_KEY", "test-secret-never-real");
  vi.stubEnv("NVIDIA_NIM_MODEL", "test-model");
  vi.stubEnv("NVIDIA_NIM_BASE_URL", "https://integrate.api.nvidia.com/v1");
  vi.stubEnv("NVIDIA_NIM_ALLOWED_HOSTS", "");
  for (const [key, value] of Object.entries(overrides)) vi.stubEnv(key, value);
}

function providerError(promise: Promise<unknown>, code: string) {
  return expect(promise).rejects.toMatchObject({ name: "NvidiaProviderError", code });
}

describe("NVIDIA NIM configuration", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("is disabled and unconfigured when no credentials are supplied", () => {
    vi.stubEnv("NVIDIA_ENABLED", "false");
    vi.stubEnv("NVIDIA_API_KEY", "");
    vi.stubEnv("NVIDIA_NIM_MODEL", "");
    const status = getNvidiaPublicStatus();
    expect(status.enabled).toBe(false);
    expect(status.configured).toBe(false);
    expect(status).not.toHaveProperty("apiKey");
  });

  it("accepts the official NVIDIA HTTPS host", () => {
    configureNvidia();
    expect(getNvidiaRuntimeConfig().configured).toBe(true);
  });

  it("rejects an arbitrary HTTPS host", () => {
    configureNvidia({ NVIDIA_NIM_BASE_URL: "https://attacker.example/v1" });
    expect(getNvidiaRuntimeConfig().configured).toBe(false);
  });

  it("allows an explicitly listed private HTTPS host", () => {
    configureNvidia({
      NVIDIA_NIM_BASE_URL: "https://nim.internal.example/v1",
      NVIDIA_NIM_ALLOWED_HOSTS: "nim.internal.example"
    });
    expect(getNvidiaRuntimeConfig().configured).toBe(true);
  });

  it("rejects URL credentials, query strings and fragments", () => {
    for (const url of [
      "https://user:pass@integrate.api.nvidia.com/v1",
      "https://integrate.api.nvidia.com/v1?token=x",
      "https://integrate.api.nvidia.com/v1#fragment"
    ]) {
      configureNvidia({ NVIDIA_NIM_BASE_URL: url });
      expect(getNvidiaRuntimeConfig().configured).toBe(false);
    }
  });

  it("only allows localhost HTTP outside production", () => {
    configureNvidia({ NVIDIA_NIM_BASE_URL: "http://localhost:8000/v1" });
    expect(getNvidiaRuntimeConfig().configured).toBe(true);
    vi.stubEnv("NODE_ENV", "production");
    expect(getNvidiaRuntimeConfig().configured).toBe(false);
  });
});

describe("NVIDIA NIM client", () => {
  beforeEach(() => {
    configureNvidia();
    vi.stubGlobal("fetch", vi.fn());
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("does not call fetch when disabled", async () => {
    vi.stubEnv("NVIDIA_ENABLED", "false");
    await providerError(createNvidiaChatCompletion({ messages: validMessage }), "DISABLED");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("rejects invalid input before network access", async () => {
    await providerError(createNvidiaChatCompletion({ messages: [] }), "INVALID_INPUT");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("sends a bounded request and returns generated text", async () => {
    vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({
      choices: [{ message: { content: "Réponse de test" } }],
      model: "test-model"
    }), { status: 200 }));

    await expect(createNvidiaChatCompletion({ messages: validMessage }))
      .resolves.toEqual({ content: "Réponse de test", model: "test-model" });

    const [url, init] = vi.mocked(fetch).mock.calls[0];
    expect(url).toBe("https://integrate.api.nvidia.com/v1/chat/completions");
    expect(new Headers(init?.headers).get("authorization")).toBe("Bearer test-secret-never-real");
    expect(init?.redirect).toBe("error");
    expect(init?.cache).toBe("no-store");
  });

  it("normalizes network errors without leaking the original message", async () => {
    vi.mocked(fetch).mockRejectedValue(new Error("secret-bearing internal diagnostic"));
    await expect(createNvidiaChatCompletion({ messages: validMessage }))
      .rejects.toMatchObject({ code: "NETWORK_ERROR" });
    await expect(createNvidiaChatCompletion({ messages: validMessage }))
      .rejects.not.toThrow("secret-bearing");
  });

  it("normalizes timeouts", async () => {
    const timeout = Object.assign(new Error("timeout"), { name: "TimeoutError" });
    vi.mocked(fetch).mockRejectedValue(timeout);
    await providerError(createNvidiaChatCompletion({ messages: validMessage }), "TIMEOUT");
  });

  it("does not expose upstream response bodies", async () => {
    vi.mocked(fetch).mockResolvedValue(new Response("private provider diagnostic", { status: 500 }));
    await expect(createNvidiaChatCompletion({ messages: validMessage }))
      .rejects.toMatchObject({ code: "UPSTREAM_ERROR" });
    await expect(createNvidiaChatCompletion({ messages: validMessage }))
      .rejects.not.toThrow("private provider diagnostic");
  });

  it("rejects malformed JSON and empty content", async () => {
    vi.mocked(fetch).mockResolvedValue(new Response("not-json", { status: 200 }));
    await providerError(createNvidiaChatCompletion({ messages: validMessage }), "INVALID_RESPONSE");

    vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({ choices: [] }), { status: 200 }));
    await providerError(createNvidiaChatCompletion({ messages: validMessage }), "INVALID_RESPONSE");
  });

  it("rejects oversized aggregate input and invalid generation parameters", async () => {
    const hugeMessages = [{ role: "user" as const, content: "x".repeat(20000) },
      { role: "user" as const, content: "x".repeat(20000) },
      { role: "user" as const, content: "x".repeat(20000) },
      { role: "user" as const, content: "x".repeat(20000) },
      { role: "user" as const, content: "x".repeat(1) }];
    await providerError(createNvidiaChatCompletion({ messages: hugeMessages }), "INVALID_INPUT");
    await providerError(createNvidiaChatCompletion({ messages: validMessage, maxTokens: 99999 }), "INVALID_INPUT");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("rejects a response whose declared content length exceeds one MiB", async () => {
    vi.mocked(fetch).mockResolvedValue(new Response("{}", {
      status: 200,
      headers: { "content-length": String(1_048_577) }
    }));
    await providerError(createNvidiaChatCompletion({ messages: validMessage }), "INVALID_RESPONSE");
  });

  it("rejects an oversized streamed body even without a content-length header", async () => {
    vi.mocked(fetch).mockResolvedValue(new Response("x".repeat(1_048_577), { status: 200 }));
    await providerError(createNvidiaChatCompletion({ messages: validMessage }), "INVALID_RESPONSE");
  });
});
