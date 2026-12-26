import { NextRequest, NextResponse } from "next/server";
import { getSessionFromHeaders } from "@/lib/auth-guards";
import { getDatabasePool, isDatabaseConfigured } from "@/lib/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const session = await getSessionFromHeaders(request.headers);
  if (!session || session.user.role !== "platform_admin") {
    return NextResponse.json({ error: "Accès Administrateur suprême central requis." }, { status: 401 });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Base de données non configurée." }, { status: 503 });
  }

  const db = getDatabasePool();
  try {
    const [users, institutions, subscriptions, audit] = await Promise.all([
      db.query('SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE "emailVerified" = true)::int AS verified FROM "user"'),
      db.query("SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE status = 'active')::int AS active FROM institutions"),
      db.query("SELECT status, COUNT(*)::int AS total FROM subscriptions GROUP BY status ORDER BY status"),
      db.query("SELECT COUNT(*)::int AS total FROM audit_events WHERE created_at >= NOW() - INTERVAL '24 hours'")
    ]);

    await db.query(
      "INSERT INTO audit_events (actor_user_id, action, target_type, target_id, status, requires_human_approval, event_data) VALUES ($1, 'admin.command_center.overview.read', 'platform', 'overview', 'executed', false, '{}'::jsonb)",
      [session.user.id]
    );

    return NextResponse.json({
      generatedAt: new Date().toISOString(),
      users: users.rows[0],
      institutions: institutions.rows[0],
      subscriptions: subscriptions.rows,
      auditEventsLast24Hours: audit.rows[0].total
    }, { headers: { "Cache-Control": "no-store, private" } });
  } catch {
    return NextResponse.json({
      error: "Impossible de charger les indicateurs. Vérifie que les migrations NOVEXA et Better Auth sont appliquées."
    }, { status: 503 });
  }
}
