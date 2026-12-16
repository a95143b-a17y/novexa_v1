import { NextRequest, NextResponse } from "next/server";
import { getSessionFromHeaders } from "@/lib/auth-guards";
import { getDatabasePool, isDatabaseConfigured } from "@/lib/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const POSTGRES_INTEGER_MAX = 2_147_483_647;
const SUPPORTED_PLANS = new Set(["level_2", "level_3"]);
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type ScopeType = "user" | "institution" | "plan";

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function hasSameOrigin(request: NextRequest): boolean {
  return request.headers.get("origin") === request.nextUrl.origin;
}

function validatePolicyInput(body: unknown):
  | { valid: true; scopeType: ScopeType; scopeKey: string; maxRequests: number; maxTokens: number }
  | { valid: false; error: string } {
  if (!isRecord(body)) return { valid: false, error: "Corps de requête invalide." };

  const scopeType = body.scopeType;
  const scopeKey = body.scopeKey;
  const maxRequests = body.maxRequestsPerMonth;
  const maxTokens = body.maxTokensPerMonth;

  if (scopeType !== "user" && scopeType !== "institution" && scopeType !== "plan") {
    return { valid: false, error: "Type de périmètre invalide." };
  }
  if (typeof scopeKey !== "string" || !scopeKey.trim() || scopeKey.length > 255) {
    return { valid: false, error: "Clé de périmètre invalide." };
  }
  if (scopeType === "institution" && !UUID_PATTERN.test(scopeKey)) {
    return { valid: false, error: "L'identifiant de l'établissement doit être un UUID." };
  }
  if (scopeType === "plan" && !SUPPORTED_PLANS.has(scopeKey)) {
    return { valid: false, error: "Formule NOVEXA non prise en charge." };
  }
  if (!Number.isSafeInteger(maxRequests) || Number(maxRequests) < 1 || Number(maxRequests) > POSTGRES_INTEGER_MAX) {
    return { valid: false, error: "Le plafond de requêtes doit être un entier positif valide." };
  }
  if (!Number.isSafeInteger(maxTokens) || Number(maxTokens) < 1) {
    return { valid: false, error: "Le plafond de tokens doit être un entier positif valide." };
  }

  return {
    valid: true,
    scopeType,
    scopeKey: scopeKey.trim(),
    maxRequests: Number(maxRequests),
    maxTokens: Number(maxTokens)
  };
}

async function getPlatformAdmin(request: NextRequest):
  Promise<{ ok: true; userId: string } | { ok: false; response: NextResponse }> {
  const session = await getSessionFromHeaders(request.headers);
  if (!session) {
    return { ok: false, response: NextResponse.json({ error: "Connexion requise." }, { status: 401 }) };
  }
  if (session.user.role !== "platform_admin") {
    return {
      ok: false,
      response: NextResponse.json({ error: "Accès réservé à l'administration de la plateforme." }, { status: 403 })
    };
  }
  return { ok: true, userId: session.user.id };
}

export async function GET(request: NextRequest) {
  const admin = await getPlatformAdmin(request);
  if (!admin.ok) return admin.response;
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Base de données non configurée." }, { status: 503 });
  }

  try {
    const result = await getDatabasePool().query(
      `SELECT id, scope_type, scope_key, max_requests_per_month,
              max_tokens_per_month, status, effective_from, effective_until,
              created_by, created_at, updated_at
       FROM nvidia_quota_policies
       ORDER BY created_at DESC
       LIMIT 200`
    );
    return NextResponse.json({ policies: result.rows });
  } catch {
    return NextResponse.json({ error: "Impossible de lire les politiques NVIDIA. Vérifie la migration 0011." }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  const admin = await getPlatformAdmin(request);
  if (!admin.ok) return admin.response;
  if (!hasSameOrigin(request)) {
    return NextResponse.json({ error: "Origine de requête non autorisée." }, { status: 403 });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Base de données non configurée." }, { status: 503 });
  }

  const body = await request.json().catch(() => null);
  const validated = validatePolicyInput(body);
  if (!validated.valid) return NextResponse.json({ error: validated.error }, { status: 400 });

  const client = await getDatabasePool().connect();
  try {
    await client.query("BEGIN");
    const inserted = await client.query(
      `INSERT INTO nvidia_quota_policies
         (scope_type, scope_key, max_requests_per_month, max_tokens_per_month, status, created_by)
       VALUES ($1, $2, $3, $4, 'draft', $5)
       RETURNING id, scope_type, scope_key, max_requests_per_month,
                 max_tokens_per_month, status, created_by, created_at`,
      [validated.scopeType, validated.scopeKey, validated.maxRequests, validated.maxTokens, admin.userId]
    );
    const policy = inserted.rows[0];
    await client.query(
      `INSERT INTO audit_events
         (actor_user_id, action, target_type, target_id, status,
          requires_human_approval, event_data)
       VALUES ($1, 'nvidia.quota_policy.created', 'nvidia_quota_policy', $2,
               'proposed', TRUE, $3::jsonb)`,
      [admin.userId, policy.id, JSON.stringify({
        scopeType: validated.scopeType,
        scopeKey: validated.scopeKey,
        maxRequestsPerMonth: validated.maxRequests,
        maxTokensPerMonth: validated.maxTokens
      })]
    );
    await client.query("COMMIT");
    return NextResponse.json({ policy }, { status: 201 });
  } catch {
    await client.query("ROLLBACK").catch(() => undefined);
    return NextResponse.json({ error: "Impossible de créer la politique de quota." }, { status: 503 });
  } finally {
    client.release();
  }
}

export async function PATCH(request: NextRequest) {
  const admin = await getPlatformAdmin(request);
  if (!admin.ok) return admin.response;
  if (!hasSameOrigin(request)) {
    return NextResponse.json({ error: "Origine de requête non autorisée." }, { status: 403 });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Base de données non configurée." }, { status: 503 });
  }

  const body = await request.json().catch(() => null);
  if (!isRecord(body) || typeof body.policyId !== "string" || !UUID_PATTERN.test(body.policyId)) {
    return NextResponse.json({ error: "Identifiant de politique invalide." }, { status: 400 });
  }

  const client = await getDatabasePool().connect();
  try {
    await client.query("BEGIN");
    const selected = await client.query<{
      id: string;
      scope_type: ScopeType;
      scope_key: string;
      created_by: string | null;
      status: string;
      effective_from: Date | null;
      effective_until: Date | null;
    }>(
      `SELECT id, scope_type, scope_key, created_by, status, effective_from, effective_until
       FROM nvidia_quota_policies
       WHERE id = $1
       FOR UPDATE`,
      [body.policyId]
    );
    const policy = selected.rows[0];

    if (!policy) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Politique introuvable." }, { status: 404 });
    }
    if (policy.status !== "draft") {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Seules les politiques en brouillon peuvent être activées." }, { status: 409 });
    }
    if (policy.created_by === admin.userId) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Une deuxième personne administratrice doit approuver cette politique." }, { status: 403 });
    }

    const now = new Date();
    if (
      (policy.effective_from && policy.effective_from.getTime() > now.getTime()) ||
      (policy.effective_until && policy.effective_until.getTime() <= now.getTime())
    ) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "La période d'effet de cette politique n'est pas valide pour une activation immédiate." }, { status: 409 });
    }

    await client.query(
      `UPDATE nvidia_quota_policies
       SET status = 'archived', updated_at = NOW()
       WHERE scope_type = $1 AND scope_key = $2 AND status = 'active'`,
      [policy.scope_type, policy.scope_key]
    );
    const activated = await client.query(
      `UPDATE nvidia_quota_policies
       SET status = 'active', updated_at = NOW()
       WHERE id = $1 AND status = 'draft'
       RETURNING id, scope_type, scope_key, max_requests_per_month,
                 max_tokens_per_month, status, created_by, updated_at`,
      [policy.id]
    );
    await client.query(
      `INSERT INTO audit_events
         (actor_user_id, action, target_type, target_id, status,
          requires_human_approval, approved_by, approved_at, event_data)
       VALUES ($1, 'nvidia.quota_policy.activated', 'nvidia_quota_policy', $2,
               'executed', TRUE, $1, NOW(), $3::jsonb)`,
      [admin.userId, policy.id, JSON.stringify({
        previousActivePolicyArchived: true,
        creator: policy.created_by
      })]
    );
    await client.query("COMMIT");
    return NextResponse.json({ policy: activated.rows[0] });
  } catch {
    await client.query("ROLLBACK").catch(() => undefined);
    return NextResponse.json({ error: "Impossible d'activer la politique NVIDIA." }, { status: 503 });
  } finally {
    client.release();
  }
}
