// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/** Offers copied from a provider's list, and the country facts that come with it. */
const pg = require('../pg');
const providers = require('../providers');
const { format } = require('../money');
const { isRestricted } = require('../countries');

const CLAIM_MINUTES = 10; const STALE_HOURS = 12;

/**
 * Copy the provider's list. One refresh at a time (claimed in the database, so it also holds across instances). The list
 * replaces the old one whole or not at all; an empty list, or one under half the size, is refused unless forced.
 */
async function refresh(id, { force = false, fetchFn } = {}) {
  const adapter = providers.get(id);
  if (!adapter) throw Object.assign(new Error('Unknown provider'), { status: 404 });
  if (!adapter.configured()) throw Object.assign(new Error('This provider has no token yet'), { status: 409 });
  const claim = await pg.one(`UPDATE kg_provider SET last_refresh_started_at = now()
    WHERE id = $1 AND (last_refresh_started_at IS NULL OR last_refresh_started_at < now() - make_interval(mins => $2)) RETURNING last_refresh_started_at`, [id, force ? 0 : CLAIM_MINUTES]);
  if (!claim) return { refreshed: false, reason: 'already_running_or_recent' };
  try {
    const { offers, skipped } = await adapter.fetchOffers(fetchFn ? { fetchFn } : {});
    return await pg.tx(async (c) => {
      await c.query('SELECT 1 FROM kg_provider WHERE id = $1 FOR UPDATE', [id]);
      const before = Number((await c.query('SELECT count(*) AS n FROM kg_offer WHERE provider = $1 AND active', [id])).rows[0].n);
      if (!offers.length || (!force && offers.length * 2 < before)) throw Object.assign(new Error(`The list shrank from ${before} to ${offers.length} offers; kept the old one`), { status: 409, code: 'list_shrank' });
      const at = (await c.query('SELECT now() AS at')).rows[0].at;
      await c.query(`INSERT INTO kg_offer (id, provider, provider_ref, product_type, country, name, price_micros, validity_days, details, link, refreshed_at)
        SELECT x.id, $1, x.provider_ref, $2, x.country, x.name, x.price_micros, x.validity_days, x.details, x.link, $4
        FROM jsonb_to_recordset($3::jsonb) AS x (id text, provider_ref text, country text, name text, price_micros bigint, validity_days integer, details jsonb, link text)
        ON CONFLICT (id) DO UPDATE SET name = excluded.name, price_micros = excluded.price_micros, validity_days = excluded.validity_days,
          details = excluded.details, link = excluded.link, refreshed_at = excluded.refreshed_at, active = true`, [id, adapter.product_type, JSON.stringify(offers), at]);
      await c.query('UPDATE kg_offer SET active = false WHERE provider = $1 AND active AND refreshed_at < $2', [id, at]);
      const countries = [...new Set(offers.map((o) => o.country))];
      await c.query(`INSERT INTO kg_provider_country (provider, country, offered, source, confirmed_at)
        SELECT $1, x, true, 'provider package list', $3 FROM unnest($2::text[]) AS x
        ON CONFLICT (provider, country) DO UPDATE SET offered = true, source = excluded.source, confirmed_at = excluded.confirmed_at`, [id, countries, at]);
      await c.query(`UPDATE kg_provider_country SET offered = false, confirmed_at = $3 WHERE provider = $1 AND NOT (country = ANY($2::text[]))`, [id, countries, at]);
      await c.query('UPDATE kg_provider SET last_refresh_ok_at = $2, consecutive_failures = 0, last_error = NULL WHERE id = $1', [id, at]);
      // Decisions stay 90 days; one that a click points to stays as long as the click
      await c.query("DELETE FROM kg_decision d WHERE d.last_at < now() - interval '90 days' AND NOT EXISTS (SELECT 1 FROM kg_click k WHERE k.decision_id = d.id)");
      return { refreshed: true, offers: offers.length, countries: countries.length, skipped };
    });
  } catch (e) {
    await pg.q('UPDATE kg_provider SET consecutive_failures = consecutive_failures + 1, last_error = $2 WHERE id = $1', [id, String(e.message).slice(0, 300)]);
    throw e;
  }
}

/** Start a refresh in the background when an active provider's list is old. A visitor never waits for the provider. */
async function refreshIfStale(id) {
  if (!providers.get(id)?.configured()) return;
  const due = await pg.one(`SELECT 1 FROM kg_provider WHERE id = $1 AND status = 'active' AND (last_refresh_ok_at IS NULL OR last_refresh_ok_at < now() - make_interval(hours => $2))
    AND (last_refresh_started_at IS NULL OR last_refresh_started_at < now() - make_interval(mins => $3))`, [id, STALE_HOURS, CLAIM_MINUTES]);
  if (due) refresh(id).catch((e) => console.warn(`[global] ${id} refresh failed:`, e.message));
}

/** Destinations with at least one offer, without restricted places. */
async function destinations(providerId, productType) {
  const { rows } = await pg.q(`SELECT DISTINCT o.country FROM kg_offer o JOIN kg_provider p ON p.id = o.provider
    WHERE o.provider = $1 AND o.product_type = $2 AND o.active AND p.status = 'active' ORDER BY o.country`, [providerId, productType]);
  return rows.map((r) => r.country).filter((c) => !isRestricted(c));
}

/** What a visitor sees. The price is left out while its currency is not confirmed; the link stays on the server. */
function view(row) {
  const currency = providers.get(row.provider)?.priceCurrency() || null;
  return { id: row.id, name: row.name, validity_days: row.validity_days, price: currency ? { amount: format(row.price_micros), currency } : null, ...row.details };
}
async function list(providerId, productType, country) {
  const { rows } = await pg.q('SELECT * FROM kg_offer WHERE provider = $1 AND product_type = $2 AND country = $3 AND active ORDER BY price_micros, validity_days, id LIMIT 200', [providerId, productType, country]);
  return rows.map(view);
}
const find = (id) => pg.one('SELECT * FROM kg_offer WHERE id = $1 AND active', [id]);

module.exports = { refresh, refreshIfStale, destinations, list, find };
