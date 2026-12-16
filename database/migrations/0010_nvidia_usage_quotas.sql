-- NVIDIA NIM usage reservations and per-user monthly quota buckets.
-- Numbered 0010 to avoid collisions with the curriculum/billing integration
-- migrations 0004 through 0009 on the separate integration branch.
-- Review and apply only through the approved database migration process.
-- This migration is not executed by the application.

CREATE TABLE IF NOT EXISTS nvidia_usage_buckets (
  user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  period_start DATE NOT NULL,
  request_count INTEGER NOT NULL DEFAULT 0 CHECK (request_count >= 0),
  reserved_tokens BIGINT NOT NULL DEFAULT 0 CHECK (reserved_tokens >= 0),
  consumed_tokens BIGINT NOT NULL DEFAULT 0 CHECK (consumed_tokens >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, period_start)
);

CREATE TABLE IF NOT EXISTS nvidia_usage_reservations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  period_start DATE NOT NULL,
  reserved_tokens INTEGER NOT NULL CHECK (reserved_tokens > 0),
  actual_tokens INTEGER CHECK (actual_tokens IS NULL OR actual_tokens >= 0),
  status VARCHAR(16) NOT NULL DEFAULT 'reserved'
    CHECK (status IN ('reserved', 'settled', 'released')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  settled_at TIMESTAMPTZ,
  CONSTRAINT nvidia_usage_reservation_bucket_fk
    FOREIGN KEY (user_id, period_start)
    REFERENCES nvidia_usage_buckets(user_id, period_start)
    ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS nvidia_usage_reservations_user_period_idx
  ON nvidia_usage_reservations (user_id, period_start, created_at DESC);
