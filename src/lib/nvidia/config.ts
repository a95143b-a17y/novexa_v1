/**
 * NOVEXA NVIDIA integration configuration.
 *
 * Server-side only. No NVIDIA service is contacted unless the feature is
 * explicitly enabled and the required server secrets are configured.
 */

import "server-only";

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

const DEFAULT_NVIDIA_HOSTS = ["integrate.api.nvidia.com"];

function isAllowedBaseUrl(rawBaseUrl: string): boolean {
  try {
    const parsed = new URL(rawBaseUrl);
    const hostname = parsed.hostname.toLowerCase();
    const isLocalDevelopment =
      process.env.NODE_ENV !== "production" &&
      parsed.protocol === "http:" &&
      ["localhost", "127.0.0.1"].includes(hostname);

    if (parsed.username || parsed.password || parsed.search || parsed.hash) {
      return false;
    }

    if (isLocalDevelopment) {
      return true;
    }

    if (parsed.protocol !== "https:") {
      return false;
    }

    const configuredHosts = (process.env.NVIDIA_NIM_ALLOWED_HOSTS || "")
      .split(",")
      .map((host) => host.trim().toLowerCase())
      .filter(Boolean);
    const allowedHosts = new Set([...DEFAULT_NVIDIA_HOSTS, ...configuredHosts]);

    return allowedHosts.has(hostname);
  } catch {
    return false;
  }
}

export function isNvidiaEnabled(): boolean {
  return process.env.NVIDIA_ENABLED === "true";
}

export function getNvidiaRuntimeConfig() {
  const apiKey = process.env.NVIDIA_API_KEY?.trim();
  const model = process.env.NVIDIA_NIM_MODEL?.trim();
  const embeddingModel = process.env.NVIDIA_NIM_EMBEDDING_MODEL?.trim();
  const baseUrl = (process.env.NVIDIA_NIM_BASE_URL || "https://integrate.api.nvidia.com/v1")
    .trim()
    .replace(/\/+$/, "");
  const destinationAllowed = isAllowedBaseUrl(baseUrl);

  return {
    enabled: isNvidiaEnabled(),
    credentialsConfigured: Boolean(apiKey && destinationAllowed),
    configured: Boolean(apiKey && model && destinationAllowed),
    apiKey,
    model,
    embeddingModel,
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
