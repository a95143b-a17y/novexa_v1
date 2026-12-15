/**
 * NVIDIA NIM text-embedding adapter.
 *
 * The model is selected explicitly through NVIDIA_NIM_EMBEDDING_MODEL because
 * supported model IDs and input constraints vary across NIM deployments.
 * This module does not persist vectors or send learner content automatically.
 */

import "server-only";

import { getNvidiaRuntimeConfig } from "./config";
import { NvidiaProviderError } from "./client";

export interface NvidiaEmbeddingOptions {
  input: string | string[];
  /** Some NIM embedding models require "query" or "passage". */
  inputType?: "query" | "passage";
}

interface NvidiaEmbeddingResponse {
  data?: Array<{
    embedding?: unknown;
    index?: number;
    object?: string;
  }>;
  model?: string;
}

const MAX_INPUTS = 16;
const MAX_INPUT_CHARS = 20_000;
const MAX_TOTAL_INPUT_CHARS = 80_000;
const MAX_RESPONSE_BYTES = 1_048_576;

async function readBoundedJson(response: Response): Promise<unknown> {
  const declaredLength = response.headers.get("content-length");
  if (declaredLength && /^\d+$/.test(declaredLength) &&
      Number(declaredLength) > MAX_RESPONSE_BYTES) {
    throw new Error("Embedding response exceeds the configured size limit.");
  }
  if (!response.body) throw new Error("Embedding response body is empty.");

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_RESPONSE_BYTES) {
        await reader.cancel();
        throw new Error("Embedding response exceeds the configured size limit.");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return JSON.parse(new TextDecoder().decode(bytes)) as unknown;
}

export async function createNvidiaEmbeddings(
  options: NvidiaEmbeddingOptions
): Promise<{ embeddings: number[][]; model: string }> {
  const config = getNvidiaRuntimeConfig();

  if (!config.enabled) {
    throw new NvidiaProviderError("Le fournisseur NVIDIA est désactivé.", "DISABLED");
  }
  if (!config.credentialsConfigured || !config.apiKey || !config.embeddingModel) {
    throw new NvidiaProviderError(
      "Le modèle d'embeddings NVIDIA n'est pas configuré côté serveur.",
      "NOT_CONFIGURED"
    );
  }

  const inputs = typeof options?.input === "string" ? [options.input] : options?.input;
  if (
    !Array.isArray(inputs) ||
    inputs.length === 0 ||
    inputs.length > MAX_INPUTS ||
    inputs.some((item) => typeof item !== "string" || !item.trim() || item.length > MAX_INPUT_CHARS) ||
    inputs.reduce((total, item) => total + item.length, 0) > MAX_TOTAL_INPUT_CHARS ||
    (options.inputType !== undefined && !["query", "passage"].includes(options.inputType))
  ) {
    throw new NvidiaProviderError("Les données d'embedding sont invalides ou trop volumineuses.", "INVALID_INPUT");
  }

  let response: Response;
  try {
    response = await fetch(config.baseUrl + "/embeddings", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + config.apiKey,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        model: config.embeddingModel,
        input: typeof options.input === "string" ? options.input : inputs,
        encoding_format: "float",
        truncate: "NONE",
        ...(options.inputType ? { input_type: options.inputType } : {}),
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

  let data: NvidiaEmbeddingResponse;
  try {
    const parsed = await readBoundedJson(response);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("Invalid embedding response.");
    }
    data = parsed as NvidiaEmbeddingResponse;
  } catch {
    throw new NvidiaProviderError(
      "Le service NVIDIA a renvoyé une réponse d'embedding illisible ou trop volumineuse.",
      "INVALID_RESPONSE"
    );
  }

  if (!Array.isArray(data.data) || data.data.length !== inputs.length) {
    throw new NvidiaProviderError("La réponse NVIDIA ne contient pas le nombre attendu de vecteurs.", "INVALID_RESPONSE");
  }

  const ordered = [...data.data].sort((a, b) => (a.index ?? -1) - (b.index ?? -1));
  const embeddings: number[][] = [];
  let dimension = 0;

  for (let index = 0; index < ordered.length; index += 1) {
    const row = ordered[index];
    if (
      row.index !== index ||
      !Array.isArray(row.embedding) ||
      row.embedding.length === 0 ||
      row.embedding.length > 8192 ||
      !row.embedding.every((value) => typeof value === "number" && Number.isFinite(value))
    ) {
      throw new NvidiaProviderError("La réponse NVIDIA contient un vecteur invalide.", "INVALID_RESPONSE");
    }
    if (dimension && row.embedding.length !== dimension) {
      throw new NvidiaProviderError("Les dimensions des vecteurs NVIDIA sont incohérentes.", "INVALID_RESPONSE");
    }
    dimension = row.embedding.length;
    embeddings.push(row.embedding as number[]);
  }

  return {
    embeddings,
    model: typeof data.model === "string" && data.model.length <= 256
      ? data.model
      : config.embeddingModel,
  };
}
