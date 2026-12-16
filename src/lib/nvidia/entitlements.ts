import "server-only";

import { getDatabasePool } from "@/lib/database";

const SUPPORTED_NVIDIA_PLANS = new Set(["level_2", "level_3"]);

export interface ResolveVerifiedNvidiaEntitlementsInput {
  userId: string;
  institutionId?: string;
}

export interface VerifiedNvidiaEntitlements {
  planCode: "level_2" | "level_3";
  personalSubscription: boolean;
  institutionSubscription: boolean;
  institutionId?: string;
}

export class NvidiaEntitlementRequiredError extends Error {
  constructor(message = "Un abonnement NOVEXA actif donnant accès à NVIDIA est requis.") {
    super(message);
    this.name = "NvidiaEntitlementRequiredError";
  }
}

function validateInput(input: ResolveVerifiedNvidiaEntitlementsInput): void {
  if (
    typeof input?.userId !== "string" ||
    !input.userId.trim() ||
    input.userId.length > 255
  ) {
    throw new TypeError("L'identifiant utilisateur est invalide.");
  }
  if (
    input.institutionId !== undefined &&
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(input.institutionId)
  ) {
    throw new TypeError("L'identifiant de l'établissement est invalide.");
  }
}

async function findActiveSubscription(where: "user" | "institution", id: string) {
  const predicate = where === "user" ? "user_id = $1" : "institution_id = $1 AND user_id IS NULL";
  const result = await getDatabasePool().query<{ plan_code: string }>(
    `SELECT plan_code
     FROM subscriptions
     WHERE provider = 'stripe'
       AND ${predicate}
       AND status IN ('active', 'trialing')
       AND current_period_start IS NOT NULL
       AND current_period_start <= NOW()
       AND current_period_end IS NOT NULL
       AND current_period_end > NOW()
     ORDER BY created_at DESC
     LIMIT 1`,
    [id]
  );
  return result.rows[0]?.plan_code ?? null;
}

/**
 * Reads only webhook-synchronized subscription rows. Personal subscription
 * takes precedence for the individual plan; when absent, an active institution
 * subscription can provide the member's plan entitlement. If institutionId is
 * supplied, active membership and an active institution subscription are
 * both mandatory.
 */
export async function resolveVerifiedNvidiaEntitlements(
  input: ResolveVerifiedNvidiaEntitlementsInput
): Promise<VerifiedNvidiaEntitlements> {
  validateInput(input);

  const personalPlanCode = await findActiveSubscription("user", input.userId);
  let institutionPlanCode: string | null = null;

  if (input.institutionId) {
    const membership = await getDatabasePool().query(
      `SELECT 1
       FROM institution_memberships
       WHERE institution_id = $1
         AND user_id = $2
         AND status = 'active'
       LIMIT 1`,
      [input.institutionId, input.userId]
    );
    if (membership.rowCount !== 1) {
      throw new NvidiaEntitlementRequiredError("Une appartenance active à cet établissement est requise.");
    }
    institutionPlanCode = await findActiveSubscription("institution", input.institutionId);
    if (!institutionPlanCode || !SUPPORTED_NVIDIA_PLANS.has(institutionPlanCode)) {
      throw new NvidiaEntitlementRequiredError("L'établissement ne possède pas de formule active compatible NVIDIA.");
    }
  }

  const effectivePlanCode = personalPlanCode ?? institutionPlanCode;
  if (!effectivePlanCode || !SUPPORTED_NVIDIA_PLANS.has(effectivePlanCode)) {
    throw new NvidiaEntitlementRequiredError();
  }

  return {
    planCode: effectivePlanCode as "level_2" | "level_3",
    personalSubscription: Boolean(personalPlanCode),
    institutionSubscription: Boolean(institutionPlanCode),
    ...(input.institutionId ? { institutionId: input.institutionId } : {})
  };
}
