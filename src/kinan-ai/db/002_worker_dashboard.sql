BEGIN;

ALTER TABLE ai_processing_jobs ADD COLUMN revision bigint NOT NULL DEFAULT 0;
ALTER TABLE ai_processing_jobs ADD COLUMN review_payload jsonb
    CHECK (jsonb_typeof(review_payload) = 'object');

CREATE TABLE ai_job_images (
    job_id uuid NOT NULL REFERENCES ai_processing_jobs(id) ON DELETE CASCADE,
    image_id text NOT NULL,
    webp bytea NOT NULL CHECK (octet_length(webp) BETWEEN 1 AND 786432),
    PRIMARY KEY (job_id, image_id)
);

CREATE TABLE ai_provider_secrets (
    secret_ref text PRIMARY KEY REFERENCES ai_provider_keys(secret_ref),
    iv bytea NOT NULL CHECK (octet_length(iv) = 12),
    tag bytea NOT NULL CHECK (octet_length(tag) = 16),
    ciphertext bytea NOT NULL,
    updated_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE ai_dashboard_events (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    actor text NOT NULL,
    kind text NOT NULL,
    details jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(details) = 'object'),
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX ai_dashboard_events_time ON ai_dashboard_events (created_at DESC, id DESC);

COMMIT;
