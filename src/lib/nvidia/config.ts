/**
 * NOVEXA NVIDIA integration configuration.
 *
 * Server-side only. No NVIDIA service is contacted unless the feature is
 * explicitly enabled and the required server secrets are configured.
 */

export type NvidiaCapability =
  | "chat-inference"
  | "vision"
  | "video"
  | "embeddings"
  | "speech"
  | "tao"
  | "triton"
  | "nim"
  | "omniverse"
  | "doca";

export function isNvidiaEnabled(): boolean {
  return process.env.NVIDIA_ENABLED === "true";
}

export function getNvidiaRuntimeConfig() {
  const apiKey = process.env.NVIDIA_API_KEY?.trim();
  const model = process.env.NVIDIA_NIM_MODEL?.trim();
  const baseUrl = (process.env.NVIDIA_NIM_BASE_URL || "https://integrate.api.nvidia.com/v1")
    .trim()
    .replace(/\/+$/, "");

  let validBaseUrl = false;
  try {
    const parsed = new URL(baseUrl);
    validBaseUrl = parsed.protocol === "https:" ||
      (parsed.protocol === "http:" && ["localhost", "127.0.0.1"].includes(parsed.hostname));
  } catch {
    validBaseUrl = false;
  }

  return {
    enabled: isNvidiaEnabled(),
    configured: Boolean(apiKey && model && validBaseUrl),
    apiKey,
    model,
    baseUrl,
    capabilities: ["chat-inference"] as NvidiaCapability[],
  };
}

export function getNvidiaPublicStatus() {
  const config = getNvidiaRuntimeConfig();
  return {
    enabled: config.enabled,
    configured: config.configured,
    capabilities: config.capabilities,
    provider: "nvidia-nim" as const,
  };
}
