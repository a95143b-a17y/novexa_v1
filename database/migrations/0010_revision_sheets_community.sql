-- NOVEXA — fiches de révision automatisées et NOVEXA COMMUNITY.
-- Migration additive : ne modifie ni ne supprime les tables existantes.
-- À appliquer uniquement sur une branche Preview après sauvegarde et revue.
-- Aucune migration Production n'est autorisée par ce fichier.

CREATE TABLE IF NOT EXISTS revision_sheet_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  learner_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  course_unit_id UUID NOT NULL REFERENCES course_units(id) ON DELETE CASCADE,
  assessment_attempt_id UUID REFERENCES assessment_attempts(id) ON DELETE SET NULL,
  idempotency_key VARCHAR(180) NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued','processing','needs_retry','completed','failed')),
  source_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  style_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  selected_provider VARCHAR(80),
  selected_model VARCHAR(120),
  attempt_count INTEGER NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  last_error TEXT,
  queued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (learner_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS idx_revision_jobs_queue
  ON revision_sheet_jobs(status, queued_at)
  WHERE status IN ('queued','needs_retry');

CREATE INDEX IF NOT EXISTS idx_revision_jobs_learner
  ON revision_sheet_jobs(learner_id, created_at DESC);

CREATE TABLE IF NOT EXISTS revision_sheets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID NOT NULL UNIQUE REFERENCES revision_sheet_jobs(id) ON DELETE CASCADE,
  owner_user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  course_unit_id UUID NOT NULL REFERENCES course_units(id) ON DELETE CASCADE,
  assessment_attempt_id UUID REFERENCES assessment_attempts(id) ON DELETE SET NULL,
  title VARCHAR(240) NOT NULL,
  subject_label VARCHAR(160),
  education_level VARCHAR(120),
  education_system VARCHAR(120),
  notion_label VARCHAR(240) NOT NULL,
  style_id VARCHAR(100),
  format VARCHAR(24) NOT NULL DEFAULT 'a4_portrait'
    CHECK (format IN ('a4_portrait','a4_landscape')),
  content_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  content_markdown TEXT NOT NULL DEFAULT '',
  provenance VARCHAR(24) NOT NULL DEFAULT 'ai_assisted'
    CHECK (provenance IN ('ai_assisted','human_created','human_edited')),
  fact_check_status VARCHAR(24) NOT NULL DEFAULT 'needs_review'
    CHECK (fact_check_status IN ('needs_review','verified','flagged')),
  status VARCHAR(24) NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft','ready','archived')),
  pdf_blob_path TEXT,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_revision_sheets_owner
  ON revision_sheets(owner_user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_revision_sheets_course_unit
  ON revision_sheets(course_unit_id, owner_user_id);

CREATE TABLE IF NOT EXISTS community_posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  revision_sheet_id UUID NOT NULL UNIQUE REFERENCES revision_sheets(id) ON DELETE CASCADE,
  author_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  author_display_name VARCHAR(80),
  visibility VARCHAR(16) NOT NULL DEFAULT 'private'
    CHECK (visibility IN ('private','restricted','public')),
  status VARCHAR(24) NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft','pending_review','published','rejected','removed')),
  caption VARCHAR(600),
  moderation_status VARCHAR(24) NOT NULL DEFAULT 'pending'
    CHECK (moderation_status IN ('pending','approved','rejected','needs_human_review')),
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_community_posts_feed
  ON community_posts(published_at DESC)
  WHERE status = 'published' AND visibility = 'public';

CREATE INDEX IF NOT EXISTS idx_community_posts_author
  ON community_posts(author_id, created_at DESC);

CREATE TABLE IF NOT EXISTS community_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL REFERENCES community_posts(id) ON DELETE CASCADE,
  author_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  parent_comment_id UUID REFERENCES community_comments(id) ON DELETE CASCADE,
  body VARCHAR(2000) NOT NULL CHECK (length(trim(body)) BETWEEN 1 AND 2000),
  status VARCHAR(24) NOT NULL DEFAULT 'pending_review'
    CHECK (status IN ('pending_review','published','hidden','removed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_community_comments_post
  ON community_comments(post_id, created_at)
  WHERE status = 'published';

CREATE TABLE IF NOT EXISTS community_reactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL REFERENCES community_posts(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  reaction VARCHAR(24) NOT NULL DEFAULT 'useful'
    CHECK (reaction IN ('useful','clear','inspiring')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (post_id, user_id, reaction)
);

CREATE TABLE IF NOT EXISTS community_favorites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  revision_sheet_id UUID NOT NULL REFERENCES revision_sheets(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (revision_sheet_id, user_id)
);

CREATE TABLE IF NOT EXISTS community_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL REFERENCES community_posts(id) ON DELETE CASCADE,
  reporter_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  reason VARCHAR(40) NOT NULL
    CHECK (reason IN ('copyright','personal_data','bullying','misinformation','spam','other')),
  details VARCHAR(1200),
  status VARCHAR(24) NOT NULL DEFAULT 'open'
    CHECK (status IN ('open','reviewing','actioned','dismissed')),
  reviewed_by TEXT REFERENCES profiles(id),
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (post_id, reporter_id)
);

CREATE INDEX IF NOT EXISTS idx_community_reports_open
  ON community_reports(status, created_at)
  WHERE status IN ('open','reviewing');

CREATE TABLE IF NOT EXISTS community_follows (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  follower_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  followed_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (follower_id <> followed_id),
  UNIQUE (follower_id, followed_id)
);

-- Important : les tables communautaires ne sont pas publiquement accessibles
-- par le seul fait de leur présence dans PostgreSQL.
-- Chaque route doit vérifier la session, l'appartenance, la visibilité et le statut.
-- Les publications/commentaires restent en attente de modération par défaut.
-- Ne jamais exposer l'identité civile d'un mineur : utiliser un pseudonyme choisi.
-- Les fichiers PDF doivent rester dans un stockage privé et être servis via une route autorisée.
-- La génération IA doit être idempotente et ne démarrer qu'après validation des prérequis pédagogiques.
