import "server-only";

import {
  createNvidiaChatCompletion,
  NvidiaProviderError,
  type NvidiaChatOptions
} from "./client";
import {
  releaseNvidiaUsageReservation,
  reserveNvidiaUsage,
  settleNvidiaUsage,
  type NvidiaUsagePolicy
} from "./usage";

export interface QuotaGuardedNvidiaChatInput {
  userId: string;
  options: NvidiaChatOptions;
  /** Conservative estimate from the selected model's tokenizer plus output allowance. */
  reservedTokens: number;
  policy: NvidiaUsagePolicy;
}

/**
 * Reserves quota before provider access, releases it on provider failure,
 * and settles it using actual provider usage when supplied. If the provider
 * omits usage metadata, the full reservation is charged conservatively.
 */
export async function createNvidiaChatCompletionWithQuota(
  input: QuotaGuardedNvidiaChatInput
) {
  const reservation = await reserveNvidiaUsage({
    userId: input.userId,
    reservedTokens: input.reservedTokens,
    policy: input.policy
  });

  if (!reservation.allowed) {
    throw new NvidiaProviderError(
      "Le quota mensuel NVIDIA est atteint.",
      "QUOTA_EXCEEDED"
    );
  }

  let completion;
  try {
    completion = await createNvidiaChatCompletion(input.options);
  } catch (error) {
    // Fail closed: if release fails, the reservation remains held rather
    // than silently restoring capacity after an uncertain provider outcome.
    await releaseNvidiaUsageReservation(reservation.reservationId).catch(() => false);
    throw error;
  }

  const actualTokens = completion.usage?.totalTokens ?? input.reservedTokens;
  const settled = await settleNvidiaUsage(reservation.reservationId, actualTokens);
  if (!settled) {
    throw new NvidiaProviderError(
      "La consommation NVIDIA n'a pas pu être rapprochée du quota réservé.",
      "USAGE_RECONCILIATION_FAILED"
    );
  }

  return completion;
}
