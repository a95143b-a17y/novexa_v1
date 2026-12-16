-- NOVEXA NVIDIA NIM — institution-level pooled usage and policy registry.
-- This migration is additive. It must be reviewed and applied manually only
-- after the database migration branches have been reconciled and backed up.

CREATE TABLE IF NOT EXISTS nvidia_quota_policies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scope_type VARCHAR(16) NOT NULL
    CHECK (scope_type IN ('plan', 'institution', 'user')),
  scope_key TEXT NOT NULL,
  max_requests_per_month INTEGER NOT NULL
    CHECK (max_requests_per_month > 0),
  max_tokens_per_month BIGINT NOT NULL
    CHECK (max_tokens_per_month > 0),
  status VARCHAR(16) NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'active', 'archived')),
  effective_from TIMESTAMPTZ,
  effective_until TIMESTAMPTZ,
  created_by TEXT REFERENCES profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (effective_until IS NULL OR effective_from IS NULL OR effective_until > effective_from)
);

CREATE UNIQUE INDEX IF NOT EXISTS nvidia_quota_policies_one_active_scope
  ON nvidia_quota_policies (scope_type, scope_key)
  WHERE status = 'active';

CREATE TABLE IF NOT EXISTS nvidia_institution_usage_buckets (
  institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
  period_start DATE NOT NULL,
  request_count INTEGER NOT NULL DEFAULT 0 CHECK (request_count >= 0),
  reserved_tokens BIGINT NOT NULL DEFAULT 0 CHECK (reserved_tokens >= 0),
  consumed_tokens BIGINT NOT NULL DEFAULT 0 CHECK (consumed_tokens >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (institution_id, period_start)
);

ALTER TABLE nvidia_usage_reservations
  ADD COLUMN IF NOT EXISTS institution_id UUID
    REFERENCES institutions(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS nvidia_institution_usage_reservations_idx
  ON nvidia_usage_reservations (institution_id, period_start, created_at DESC)
  WHERE institution_id IS NOT NULL;
