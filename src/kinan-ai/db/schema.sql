BEGIN;

CREATE TABLE ai_processing_batches (
    id uuid PRIMARY KEY,
    paused boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE ai_rules_config (
    version bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    active boolean NOT NULL DEFAULT false,
    blocked_terms jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(blocked_terms) = 'array'),
    approval_threshold smallint NOT NULL DEFAULT 85 CHECK (approval_threshold BETWEEN 0 AND 100),
    prompt_instructions text NOT NULL DEFAULT '' CHECK (length(prompt_instructions) <= 4000),
    auto_approve boolean NOT NULL DEFAULT true,
    publish_enabled boolean NOT NULL DEFAULT false,
    updated_by text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX ai_rules_one_active ON ai_rules_config (active) WHERE active;
INSERT INTO ai_rules_config (active, updated_by) VALUES (true, 'initial-migration');

CREATE TABLE ai_processing_jobs (
    id uuid PRIMARY KEY,
    batch_id uuid NOT NULL REFERENCES ai_processing_batches(id),
    product_id text NOT NULL,
    source_fingerprint text NOT NULL,
    rules_version bigint NOT NULL REFERENCES ai_rules_config(version),
    status text NOT NULL DEFAULT 'pending_ai'
        CHECK (status IN ('pending_ai','processing','approved','needs_review','failed','published')),
    raw_payload jsonb NOT NULL CHECK (jsonb_typeof(raw_payload) = 'object'),
    processed_payload jsonb CHECK (jsonb_typeof(processed_payload) = 'object'),
    quality_score smallint CHECK (quality_score BETWEEN 0 AND 100),
    flags jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(flags) = 'array'),
    provider_used text CHECK (provider_used IN ('gemini','groq','local')),
    duration_ms integer CHECK (duration_ms >= 0),
    attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
    error_message text,
    next_run_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    lease_token uuid,
    lease_expires_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (batch_id, product_id, source_fingerprint, rules_version),
    CHECK ((status = 'processing') = (lease_token IS NOT NULL)),
    CHECK ((status = 'processing') = (lease_expires_at IS NOT NULL)),
    CHECK (status NOT IN ('approved','published') OR
        (processed_payload IS NOT NULL AND quality_score IS NOT NULL))
);
CREATE INDEX ai_jobs_claim ON ai_processing_jobs (next_run_at, id) WHERE status = 'pending_ai';
CREATE INDEX ai_jobs_expired ON ai_processing_jobs (lease_expires_at) WHERE status = 'processing';
CREATE INDEX ai_jobs_batch_status ON ai_processing_jobs (batch_id, status);
CREATE INDEX ai_jobs_product ON ai_processing_jobs (product_id, created_at DESC);
CREATE INDEX ai_jobs_review ON ai_processing_jobs (status, updated_at DESC);

CREATE TABLE ai_job_events (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    job_id uuid NOT NULL REFERENCES ai_processing_jobs(id),
    kind text NOT NULL,
    actor text NOT NULL,
    details jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(details) = 'object'),
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX ai_events_job ON ai_job_events (job_id, created_at DESC);
CREATE INDEX ai_events_kind ON ai_job_events (kind, created_at DESC);

-- Quota is shared at the registered project/organization level.
CREATE TABLE ai_quota_scopes (
    provider text NOT NULL CHECK (provider IN ('gemini','groq')),
    scope_id text NOT NULL,
    model text NOT NULL,
    free_only_verified boolean NOT NULL DEFAULT false,
    enabled boolean NOT NULL DEFAULT false,
    requests_per_minute integer NOT NULL CHECK (requests_per_minute > 0),
    requests_per_day integer NOT NULL CHECK (requests_per_day > 0),
    tokens_per_minute integer NOT NULL CHECK (tokens_per_minute > 0),
    tokens_per_day integer NOT NULL CHECK (tokens_per_day > 0),
    cooldown_until timestamptz,
    rate_failures integer NOT NULL DEFAULT 0 CHECK (rate_failures BETWEEN 0 AND 16),
    PRIMARY KEY (provider, scope_id),
    CHECK (NOT enabled OR free_only_verified)
);

-- Secrets live in environment variables or a secret manager.
CREATE TABLE ai_provider_keys (
    provider text NOT NULL,
    scope_id text NOT NULL,
    key_id text NOT NULL,
    secret_ref text NOT NULL,
    enabled boolean NOT NULL DEFAULT true,
    cooldown_until timestamptz,
    consecutive_failures integer NOT NULL DEFAULT 0 CHECK (consecutive_failures >= 0),
    PRIMARY KEY (provider, scope_id, key_id),
    FOREIGN KEY (provider, scope_id) REFERENCES ai_quota_scopes(provider, scope_id),
    UNIQUE (secret_ref)
);

CREATE TABLE ai_provider_attempts (
    id uuid PRIMARY KEY,
    provider text NOT NULL,
    scope_id text NOT NULL,
    key_id text NOT NULL,
    reserved_tokens integer NOT NULL CHECK (reserved_tokens > 0),
    outcome text NOT NULL DEFAULT 'reserved'
        CHECK (outcome IN ('reserved','success','rate_limit','transient','invalid_output','unavailable','rejected')),
    duration_ms integer CHECK (duration_ms >= 0),
    started_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (provider, scope_id, key_id) REFERENCES ai_provider_keys(provider, scope_id, key_id)
);
CREATE INDEX ai_attempts_quota ON ai_provider_attempts (provider, scope_id, started_at);

CREATE TABLE ai_provider_metrics (
    day date NOT NULL,
    provider text NOT NULL,
    scope_id text NOT NULL,
    key_id text NOT NULL,
    requests bigint NOT NULL DEFAULT 0,
    succeeded bigint NOT NULL DEFAULT 0,
    rate_limited bigint NOT NULL DEFAULT 0,
    failed bigint NOT NULL DEFAULT 0,
    completed bigint NOT NULL DEFAULT 0,
    total_duration_ms bigint NOT NULL DEFAULT 0,
    PRIMARY KEY (day, provider, scope_id, key_id),
    FOREIGN KEY (provider, scope_id, key_id) REFERENCES ai_provider_keys(provider, scope_id, key_id),
    CHECK (requests >= completed AND completed = succeeded + rate_limited + failed),
    CHECK (succeeded >= 0 AND rate_limited >= 0 AND failed >= 0 AND total_duration_ms >= 0)
);

COMMIT;
