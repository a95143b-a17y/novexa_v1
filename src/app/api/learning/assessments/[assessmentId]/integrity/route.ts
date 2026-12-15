import { NextRequest, NextResponse } from "next/server";
import { getSessionFromHeaders } from "@/lib/auth-guards";
import { getDatabasePool, isDatabaseConfigured } from "@/lib/database";

export const runtime = "nodejs";

const allowedEvents = new Set([
  "visibility_hidden",
  "window_blur",
  "fullscreen_exit",
  "pagehide",
  "fullscreen_unavailable"
]);

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ assessmentId: string }> }
) {
  const session = await getSessionFromHeaders(request.headers);
  if (!session) return NextResponse.json({ error: "Connexion requise." }, { status: 401 });
  if (session.user.role !== "learner") return NextResponse.json({ error: "Espace apprenant réservé." }, { status: 403 });
  if (!isDatabaseConfigured()) return NextResponse.json({ error: "Base de données non configurée." }, { status: 503 });

  const { assessmentId } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(assessmentId)) {
    return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  }

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("invalid");
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide." }, { status: 400 });
  }

  const pool = getDatabasePool();
  const action = body.action;

  if (action === "start") {
    const assessment = await pool.query(
      "SELECT id, assessment_type FROM assessments WHERE id = $1 AND status = 'active' AND published_at IS NOT NULL",
      [assessmentId]
    );
    if (assessment.rowCount !== 1) return NextResponse.json({ error: "Évaluation introuvable." }, { status: 404 });
    // Deliberately limited to mock exams. Ordinary quizzes and practice activities are not monitored.
    if (assessment.rows[0].assessment_type !== "mock_exam") {
      return NextResponse.json({ error: "La surveillance renforcée ne concerne que les évaluations supervisées." }, { status: 409 });
    }
    const created = await pool.query(
      `INSERT INTO assessment_integrity_sessions
        (assessment_id, learner_id, client_capabilities)
       VALUES ($1, $2, $3::jsonb)
       RETURNING id, started_at`,
      [
        assessmentId,
        session.user.id,
        JSON.stringify({
          fullscreenSupported: body.fullscreenSupported === true,
          visibilityApiSupported: body.visibilityApiSupported === true
        })
      ]
    );
    return NextResponse.json({ session: created.rows[0] }, { status: 201 });
  }

  const sessionId = typeof body.sessionId === "string" ? body.sessionId : "";
  if (!/^[0-9a-f-]{36}$/i.test(sessionId)) {
    return NextResponse.json({ error: "Session invalide." }, { status: 400 });
  }

  const owned = await pool.query(
    `SELECT s.id FROM assessment_integrity_sessions s
     JOIN assessments a ON a.id = s.assessment_id
     WHERE s.id = $1 AND s.assessment_id = $2 AND s.learner_id = $3
       AND a.assessment_type = 'mock_exam'`,
    [sessionId, assessmentId, session.user.id]
  );
  if (owned.rowCount !== 1) return NextResponse.json({ error: "Session introuvable." }, { status: 404 });

  if (action === "event") {
    const eventType = typeof body.eventType === "string" ? body.eventType : "";
    if (!allowedEvents.has(eventType)) return NextResponse.json({ error: "Événement non autorisé." }, { status: 400 });
    const details = eventType === "fullscreen_unavailable"
      ? { supported: false }
      : {};
    await pool.query(
      `INSERT INTO assessment_integrity_events (session_id, event_type, details)
       SELECT $1, $2, $3::jsonb
       WHERE EXISTS (
         SELECT 1 FROM assessment_integrity_sessions
         WHERE id = $1 AND status = 'active'
       )`,
      [sessionId, eventType, JSON.stringify(details)]
    );
    if (eventType === "pagehide") {
      await pool.query(
        `UPDATE assessment_integrity_sessions
         SET status = 'interrupted', ended_at = NOW()
         WHERE id = $1 AND learner_id = $2 AND status = 'active'`,
        [sessionId, session.user.id]
      );
    }
    return NextResponse.json({ recorded: true });
  }

  if (action === "finish") {
    await pool.query(
      `UPDATE assessment_integrity_sessions
       SET status = 'finished', ended_at = NOW()
       WHERE id = $1 AND learner_id = $2 AND status = 'active'`,
      [sessionId, session.user.id]
    );
    return NextResponse.json({ finished: true });
  }

  return NextResponse.json({ error: "Action inconnue." }, { status: 400 });
}
