import "server-only";

import { getDatabasePool } from "@/lib/database";
import type { NvidiaInstitutionQuota, NvidiaUsagePolicy } from "./usage";

export interface ResolveNvidiaUsagePoliciesInput {
  userId: string;
  /** Must come from a server-side verified subscription or an approved account entitlement. */
  planCode: string;
  institutionId?: string;
}

export interface ResolvedNvidiaUsagePolicies {
  individualPolicy: NvidiaUsagePolicy;
  institutionPolicy?: NvidiaInstitutionQuota;
  source: "user_override" | "plan";
}

export class NvidiaQuotaPolicyNotConfiguredError extends Error {
  constructor(scope: "user_or_plan" | "institution") {
    super(
      scope === "institution"
        ? "Aucune politique NVIDIA active n'est configurée pour cet établissement."
        : "Aucune politique NVIDIA active n'est configurée pour cet utilisateur ou sa formule."
    );
    this.name = "NvidiaQuotaPolicyNotConfiguredError";
  }
}

function validateKey(value: string, label: string, maxLength = 255): void {
  if (typeof value !== "string" || !value.trim() || value.length > maxLength) {
    throw new TypeError(`Le champ ${label} est invalide.`);
  }
}

function validateUuid(value: string): void {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)) {
    throw new TypeError("L'identifiant de l'établissement est invalide.");
  }
}

function parsePolicy(row: {
  max_requests_per_month: number | string;
  max_tokens_per_month: number | string;
} | undefined): NvidiaUsagePolicy | null {
  if (!row) return null;
  const maxRequestsPerMonth = Number(row.max_requests_per_month);
  const maxTokensPerMonth = Number(row.max_tokens_per_month);
  if (
    !Number.isSafeInteger(maxRequestsPerMonth) ||
    maxRequestsPerMonth <= 0 ||
    !Number.isSafeInteger(maxTokensPerMonth) ||
    maxTokensPerMonth <= 0
  ) {
    throw new Error("Une politique de quota NVIDIA enregistrée est invalide.");
  }
  return { maxRequestsPerMonth, maxTokensPerMonth };
}

async function findActivePolicy(scopeType: "user" | "plan" | "institution", scopeKey: string) {
  const result = await getDatabasePool().query<{
    max_requests_per_month: number | string;
    max_tokens_per_month: number | string;
  }>(
    `SELECT max_requests_per_month, max_tokens_per_month
     FROM nvidia_quota_policies
     WHERE scope_type = $1
       AND scope_key = $2
       AND status = 'active'
       AND (effective_from IS NULL OR effective_from <= NOW())
       AND (effective_until IS NULL OR effective_until > NOW())
     ORDER BY effective_from DESC NULLS LAST, created_at DESC
     LIMIT 1`,
    [scopeType, scopeKey]
  );
  return parsePolicy(result.rows[0]);
}

/**
 * Resolves the personal limit from a user override or the user's verified
 * plan entitlement, and optionally resolves an additional pooled institution
 * ceiling. It fails closed when any required policy is missing.
 *
 * The planCode must be derived by a trusted server caller from a verified
 * subscription/entitlement; never accept it directly from a browser request.
 */
export async function resolveNvidiaUsagePolicies(
  input: ResolveNvidiaUsagePoliciesInput
): Promise<ResolvedNvidiaUsagePolicies> {
  validateKey(input?.userId, "identifiant utilisateur");
  validateKey(input?.planCode, "code de formule", 64);
  if (input.institutionId !== undefined) validateUuid(input.institutionId);

  const userPolicy = await findActivePolicy("user", input.userId);
  const planPolicy = userPolicy ? null : await findActivePolicy("plan", input.planCode);
  const individualPolicy = userPolicy ?? planPolicy;

  if (!individualPolicy) {
    throw new NvidiaQuotaPolicyNotConfiguredError("user_or_plan");
  }

  let institutionPolicy: NvidiaInstitutionQuota | undefined;
  if (input.institutionId) {
    const policy = await findActivePolicy("institution", input.institutionId);
    if (!policy) throw new NvidiaQuotaPolicyNotConfiguredError("institution");
    institutionPolicy = { institutionId: input.institutionId, policy };
  }

  return {
    individualPolicy,
    ...(institutionPolicy ? { institutionPolicy } : {}),
    source: userPolicy ? "user_override" : "plan"
  };
}
