-- NOVEXA EXAM GUARD — privacy-preserving integrity event log
-- Additive only. This migration is NOT applied automatically.
-- Applies only to supervised mock_exam assessments; ordinary quizzes remain untouched.

CREATE TABLE IF NOT EXISTS assessment_integrity_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id UUID NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,
  learner_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  status VARCHAR(20) NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'finished', 'interrupted')),
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ,
  client_capabilities JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_exam_guard_sessions_learner
  ON assessment_integrity_sessions(learner_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_exam_guard_sessions_assessment
  ON assessment_integrity_sessions(assessment_id, started_at DESC);

CREATE TABLE IF NOT EXISTS assessment_integrity_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES assessment_integrity_sessions(id) ON DELETE CASCADE,
  event_type VARCHAR(32) NOT NULL CHECK (
    event_type IN (
      'visibility_hidden',
      'window_blur',
      'fullscreen_exit',
      'pagehide',
      'fullscreen_unavailable'
    )
  ),
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  details JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_exam_guard_events_session
  ON assessment_integrity_events(session_id, occurred_at);

COMMENT ON TABLE assessment_integrity_sessions IS
  'Session metadata for supervised mock exams only. No webcam, microphone, keystroke or screen recordings are stored.';
COMMENT ON TABLE assessment_integrity_events IS
  'Minimal integrity events. Events are review signals only and must never trigger automatic sanctions.';
