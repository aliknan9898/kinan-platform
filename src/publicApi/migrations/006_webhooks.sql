-- Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
-- Proprietary and confidential. See LICENSE.
-- The public API uses the partner webhook engine (one outbox, one dispatcher). These views give it the API names,
-- without the signing secret.
CREATE VIEW api_webhooks AS
  SELECT e.id, p.id AS partner_id, e.env, e.url, e.events, e.state, e.consecutive_failures, e.disabled_reason, e.verified_at, e.created_at, e.updated_at
    FROM partner_webhook_endpoint e JOIN api_partners p ON p.store_id = e.store_id;
CREATE VIEW api_webhook_deliveries AS
  SELECT d.id, p.id AS partner_id, d.env, d.endpoint_id AS webhook_id, d.event_id, o.type AS event_type, d.state, d.attempts, d.next_attempt_at, d.last_status, d.last_error, d.delivered_at, d.created_at
    FROM partner_webhook_delivery d JOIN partner_outbox o ON o.id = d.outbox_id JOIN api_partners p ON p.store_id = d.store_id;
