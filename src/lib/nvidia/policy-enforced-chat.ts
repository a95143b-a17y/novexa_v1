import "server-only";

import {
  createNvidiaChatCompletion,
  NvidiaProviderError,
  type NvidiaChatOptions
} from "./client";
import { resolveNvidiaUsagePolicies } from "./policy";
import { resolveVerifiedNvidiaEntitlements } from "./entitlements";
import {
  releaseNvidiaUsageReservation,
  reserveNvidiaUsage,
  settleNvidiaUsage
} from "./usage";

export interface PolicyEnforcedNvidiaChatInput {
  /** Authenticated user ID taken from the server session. */
  userId: string;
  /** Optional active institution selected and authorized by the server. */
  institutionId?: string;
  options: NvidiaChatOptions;
  /** Conservative tokenizer-based estimate plus the maximum output allowance. */
  reservedTokens: number;
}

/**
 * Complete server-side quota lifecycle:
 * resolve active policy -> reserve personal and optional institution budgets
 * -> call NVIDIA -> settle actual usage. Fails closed on missing policy or
 * failed settlement. This function is not an HTTP endpoint and performs no
 * session lookup; only authenticated server handlers may call it.
 */
export async function createNvidiaChatCompletionWithPolicy(
  input: PolicyEnforcedNvidiaChatInput
) {
  const entitlements = await resolveVerifiedNvidiaEntitlements({
    userId: input.userId,
    institutionId: input.institutionId
  });

  const policies = await resolveNvidiaUsagePolicies({
    userId: input.userId,
    planCode: entitlements.planCode,
    institutionId: entitlements.institutionId
  });

  const reservation = await reserveNvidiaUsage({
    userId: input.userId,
    reservedTokens: input.reservedTokens,
    policy: policies.individualPolicy,
    institution: policies.institutionPolicy
  });

  if (!reservation.allowed) {
    throw new NvidiaProviderError(
      reservation.reason === "QUOTA_EXCEEDED"
        ? "Le quota mensuel NVIDIA est atteint."
        : "L'utilisateur n'est pas membre actif de cet établissement.",
      reservation.reason === "QUOTA_EXCEEDED"
        ? "QUOTA_EXCEEDED"
        : "INVALID_INPUT"
    );
  }

  let completion;
  try {
    completion = await createNvidiaChatCompletion(input.options);
  } catch (error) {
    // If release fails, capacity remains reserved. Never restore quota based
    // on an uncertain provider outcome.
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
