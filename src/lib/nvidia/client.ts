/**
 * Minimal OpenAI-compatible NVIDIA NIM client.
 *
 * This adapter is intentionally isolated from NOVEXA's lesson, assessment,
 * billing and account logic. It is inactive until NVIDIA_ENABLED=true and
 * server-side credentials/model configuration are supplied.
 */

import "server-only";

import { getNvidiaRuntimeConfig } from "./config";

export interface NvidiaChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface NvidiaChatOptions {
  messages: NvidiaChatMessage[];
  temperature?: number;
  maxTokens?: number;
}

export interface NvidiaTokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

interface NvidiaChatCompletionResponse {
  choices?: Array<{
    message?: { content?: string | null };
  }>;
  model?: string;
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
  };
}

const MAX_PROVIDER_RESPONSE_BYTES = 1_048_576;

export class NvidiaProviderError extends Error {
  constructor(
    message: string,
    public readonly code:
      | "DISABLED"
      | "NOT_CONFIGURED"
      | "INVALID_INPUT"
      | "UPSTREAM_ERROR"
      | "NETWORK_ERROR"
      | "TIMEOUT"
      | "INVALID_RESPONSE"
      | "QUOTA_EXCEEDED"
      | "USAGE_RECONCILIATION_FAILED"
  ) {
    super(message);
    this.name = "NvidiaProviderError";
  }
}

/**
 * Read provider output with a hard byte limit. Content-Length is only an
 * early rejection hint; the stream is still counted because that header
 * may be absent or incorrect.
 */
async function readBoundedProviderJson(response: Response): Promise<unknown> {
  const declaredLength = response.headers.get("content-length");
  if (declaredLength && /^\d+$/.test(declaredLength) &&
      Number(declaredLength) > MAX_PROVIDER_RESPONSE_BYTES) {
    throw new Error("Provider response exceeds the configured size limit.");
  }

  if (!response.body) {
    throw new Error("Provider response body is empty.");
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > MAX_PROVIDER_RESPONSE_BYTES) {
        await reader.cancel();
        throw new Error("Provider response exceeds the configured size limit.");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return JSON.parse(new TextDecoder().decode(bytes)) as unknown;
}

export async function createNvidiaChatCompletion(
  options: NvidiaChatOptions
): Promise<{ content: string; model: string; usage?: NvidiaTokenUsage }> {
  const config = getNvidiaRuntimeConfig();

  if (!config.enabled) {
    throw new NvidiaProviderError("Le fournisseur NVIDIA est désactivé.", "DISABLED");
  }

  if (!config.configured || !config.apiKey || !config.model) {
    throw new NvidiaProviderError(
      "Le fournisseur NVIDIA n'est pas entièrement configuré côté serveur.",
      "NOT_CONFIGURED"
    );
  }

  if (
    !options ||
    typeof options !== "object" ||
    !Array.isArray(options.messages) ||
    options.messages.length === 0 ||
    options.messages.length > 40 ||
    options.messages.some((message) =>
      !message ||
      !["system", "user", "assistant"].includes(message.role) ||
      typeof message.content !== "string" ||
      message.content.length > 20000
    ) ||
    options.messages.reduce((total, message) => total + message.content.length, 0) > 80000
  ) {
    throw new NvidiaProviderError("Le contenu transmis au fournisseur est invalide.", "INVALID_INPUT");
  }

  const temperature = options.temperature ?? 0.2;
  const maxTokens = options.maxTokens ?? 1200;

  if (
    !Number.isFinite(temperature) ||
    temperature < 0 ||
    temperature > 2 ||
    !Number.isInteger(maxTokens) ||
    maxTokens < 1 ||
    maxTokens > 4096
  ) {
    throw new NvidiaProviderError("Les paramètres de génération sont invalides.", "INVALID_INPUT");
  }

  let response: Response;
  try {
    response = await fetch(config.baseUrl + "/chat/completions", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + config.apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: config.model,
        messages: options.messages,
        temperature,
        max_tokens: maxTokens,
        stream: false,
      }),
      signal: AbortSignal.timeout(30000),
      cache: "no-store",
      redirect: "error",
    });
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "TimeoutError";
    throw new NvidiaProviderError(
      timedOut
        ? "Le service NVIDIA a dépassé le délai autorisé."
        : "Le service NVIDIA est temporairement inaccessible.",
      timedOut ? "TIMEOUT" : "NETWORK_ERROR"
    );
  }

  if (!response.ok) {
    throw new NvidiaProviderError(
      "Le service NVIDIA a refusé ou échoué la requête (HTTP " + response.status + ").",
      "UPSTREAM_ERROR"
    );
  }

  let data: NvidiaChatCompletionResponse;
  try {
    const parsed = await readBoundedProviderJson(response);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("Provider response is not a JSON object.");
    }
    data = parsed as NvidiaChatCompletionResponse;
  } catch {
    throw new NvidiaProviderError(
      "Le service NVIDIA a renvoyé une réponse illisible ou trop volumineuse.",
      "INVALID_RESPONSE"
    );
  }

  const content = data.choices?.[0]?.message?.content;
  if (typeof content !== "string" || !content.trim() || content.length > 100000) {
    throw new NvidiaProviderError("La réponse NVIDIA ne contient aucun texte exploitable.", "INVALID_RESPONSE");
  }

  const promptTokens = data.usage?.prompt_tokens;
  const completionTokens = data.usage?.completion_tokens;
  const totalTokens = data.usage?.total_tokens;
  const usage =
    Number.isSafeInteger(promptTokens) && promptTokens! >= 0 &&
    Number.isSafeInteger(completionTokens) && completionTokens! >= 0 &&
    Number.isSafeInteger(totalTokens) && totalTokens! >= 0 &&
    totalTokens === promptTokens! + completionTokens!
      ? { promptTokens: promptTokens!, completionTokens: completionTokens!, totalTokens: totalTokens! }
      : undefined;

  return {
    content,
    model: typeof data.model === "string" && data.model.length <= 256
      ? data.model
      : config.model,
    ...(usage ? { usage } : {}),
  };
}
