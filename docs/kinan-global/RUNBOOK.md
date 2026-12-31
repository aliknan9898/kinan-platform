# Runbook

Each step needs the owner's approval. Do them in this order, first on a staging copy with its own database.

## Before opening

1. Roamify account approved, and its answers to the open questions in [ESIM-ROAMIFY](ESIM-ROAMIFY.md).
2. Legal advice on promoting eSIMs: which home and destination countries, and the commission notice.
3. Privacy policy mentions that visitors are sent to Roamify.
4. A fresh database backup.

## Environment (Render, set by the owner; never in chat or in the repository)

| Name | Value |
|---|---|
| `KINAN_GLOBAL_ENABLED` | `1` opens the module and applies its migration on first use |
| `ROAMIFY_AFFILIATE_TOKEN` | secret |
| `ROAMIFY_WEBHOOK_SECRET` | secret; without it every webhook call gets 401 |
| `ROAMIFY_ENV` | `live`; anything else uses Roamify's development host |
| `ROAMIFY_PRICE_CURRENCY` | e.g. `USD`, only after Roamify confirms it |

## Opening

1. Set the environment. The page opens but offers nothing: the provider is disabled and there are no rules.
2. Owner: `POST /api/admin/global/providers/roamify` with `status: "active"` and a note of the agreement (what, when, by whom).
3. Owner: `POST /api/admin/global/providers/roamify/refresh`, and look at `skipped` in the answer.
4. Owner: add legal rules, first for a few checked countries. `*` opens every country without a rule of its own.
5. Register `https://kinan.shop/webhooks/roamify` at Roamify, then compare one real order with the report.

## Watching

- `/api/admin/global/overview`: `last_refresh_ok_at`, `consecutive_failures`, `last_error`.
- `/api/admin/global/commission`: `events_to_check`.
- The list refreshes when someone visits and it is over 12 hours old. After 7 days without a refresh nothing is offered until one succeeds.
- A new list under half the old size is refused. If the drop is real, refresh with `force: true`.

## Stopping and removing

- One provider: `status: "suspended"`. Offers and buy buttons stop on the next request; order events are still counted.
- Everything: remove `KINAN_GLOBAL_ENABLED`. The webhook then answers 404 and orders made earlier are no longer reported.
- Tables: `src/global/migrations/001_core.down.sql` deletes them with the commission history. Back up first.
