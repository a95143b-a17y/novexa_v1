-- NVIDIA model registry and versioned provider cost accounting.
-- No model or price is seeded. Approval requires a verified provider source.

CREATE TABLE IF NOT EXISTS nvidia_models (
  model_key VARCHAR(120) PRIMARY KEY,
  provider_model_id TEXT NOT NULL UNIQUE,
  capability VARCHAR(24) NOT NULL
    CHECK (capability IN ('chat','embeddings','vision','ocr','video','speech','reranking')),
  deployment_mode VARCHAR(20) NOT NULL DEFAULT 'hosted_api'
    CHECK (deployment_mode IN ('hosted_api','self_hosted_nim')),
  tokenizer_strategy VARCHAR(24) NOT NULL DEFAULT 'provider_usage'
    CHECK (tokenizer_strategy IN ('provider_usage','nim_tokenize','model_library','unsupported')),
  tokenizer_id VARCHAR(160),
  context_window_tokens INTEGER CHECK (context_window_tokens IS NULL OR context_window_tokens > 0),
  max_output_tokens INTEGER CHECK (max_output_tokens IS NULL OR max_output_tokens > 0),
  input_modalities JSONB NOT NULL DEFAULT '["text"]'::jsonb,
  output_modalities JSONB NOT NULL DEFAULT '["text"]'::jsonb,
  provider_docs_url TEXT NOT NULL,
  status VARCHAR(16) NOT NULL DEFAULT 'candidate'
    CHECK (status IN ('candidate','approved','disabled')),
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS nvidia_model_price_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  model_key VARCHAR(120) NOT NULL REFERENCES nvidia_models(model_key) ON DELETE CASCADE,
  currency CHAR(3) NOT NULL DEFAULT 'USD' CHECK (currency = 'USD'),
  input_microusd_per_million BIGINT NOT NULL CHECK (input_microusd_per_million >= 0),
  output_microusd_per_million BIGINT NOT NULL CHECK (output_microusd_per_million >= 0),
  source_url TEXT NOT NULL,
  verified_at TIMESTAMPTZ NOT NULL,
  effective_from TIMESTAMPTZ NOT NULL,
  effective_until TIMESTAMPTZ,
  status VARCHAR(16) NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft','active','archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (effective_until IS NULL OR effective_until > effective_from)
);

CREATE UNIQUE INDEX IF NOT EXISTS nvidia_model_price_one_active
  ON nvidia_model_price_versions (model_key, currency)
  WHERE status = 'active';

ALTER TABLE nvidia_usage_reservations
  ADD COLUMN IF NOT EXISTS model_key VARCHAR(120)
    REFERENCES nvidia_models(model_key),
  ADD COLUMN IF NOT EXISTS price_version_id UUID
    REFERENCES nvidia_model_price_versions(id),
  ADD COLUMN IF NOT EXISTS input_tokens INTEGER CHECK (input_tokens IS NULL OR input_tokens >= 0),
  ADD COLUMN IF NOT EXISTS output_tokens INTEGER CHECK (output_tokens IS NULL OR output_tokens >= 0),
  ADD COLUMN IF NOT EXISTS estimated_cost_microusd BIGINT
    CHECK (estimated_cost_microusd IS NULL OR estimated_cost_microusd >= 0),
  ADD COLUMN IF NOT EXISTS actual_cost_microusd BIGINT
    CHECK (actual_cost_microusd IS NULL OR actual_cost_microusd >= 0);

CREATE INDEX IF NOT EXISTS nvidia_usage_reservations_model_created_idx
  ON nvidia_usage_reservations (model_key, created_at DESC)
  WHERE model_key IS NOT NULL;
