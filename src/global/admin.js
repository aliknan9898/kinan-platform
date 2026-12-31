// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/** Owner settings of the global core: provider agreements and availability rules. */
const pg = require('./pg');
const providers = require('./providers');
const { APPS } = require('./apps/registry');
const { iso } = require('./countries');

const bad = (m, status = 422) => { throw Object.assign(new Error(m), { status }); };
const by = (user) => String(user?.id || 'unknown');

async function overview() {
  const [p, r, o] = await Promise.all([
    pg.q('SELECT * FROM kg_provider ORDER BY id'),
    pg.q('SELECT id, kind, product_type, country, effect, reason, source, created_by, created_at FROM kg_rule WHERE superseded_at IS NULL ORDER BY product_type, kind, country'),
    pg.q('SELECT provider, count(*) AS offers, count(DISTINCT country) AS countries FROM kg_offer WHERE active GROUP BY provider')
  ]);
  return {
    apps: APPS,
    providers: p.rows.map((x) => {
      const a = providers.get(x.id); const n = o.rows.find((y) => y.provider === x.id);
      return { ...x, offers: Number(n?.offers || 0), countries: Number(n?.countries || 0), token_set: !!a?.configured(), webhook_secret_set: !!process.env.ROAMIFY_WEBHOOK_SECRET, price_currency: a?.priceCurrency() || null, capabilities: a?.capabilities || {} };
    }),
    rules: r.rows.map((x) => ({ ...x, id: String(x.id) }))
  };
}

/** { status, contract_note } — switching on needs a note of the agreement that was accepted (never a secret). */
async function setProvider(id, body, user) {
  if (!['disabled', 'active', 'suspended'].includes(body.status)) bad('Choose a status: disabled, active or suspended');
  const note = String(body.contract_note || '').trim().slice(0, 500);
  return pg.tx(async (c) => {
    const p = (await c.query('SELECT * FROM kg_provider WHERE id = $1 FOR UPDATE', [id])).rows[0];
    if (!p) bad('Unknown provider', 404);
    if (body.status === 'active' && !p.contract_confirmed_at && note.length < 10) bad('Write which agreement was accepted, when and by whom');
    return (await c.query(`UPDATE kg_provider SET status = $2, contract_note = coalesce(nullif($3, ''), contract_note),
      contract_confirmed_at = CASE WHEN $2 = 'active' AND $3 <> '' THEN now() ELSE contract_confirmed_at END,
      version = version + 1, updated_by = $4, updated_at = now() WHERE id = $1 RETURNING *`, [id, body.status, note, by(user)])).rows[0];
  });
}

/** { kind, product_type, country: 'MT' | '*', effect, reason, source? } — closes the current rule and adds a new version. */
async function setRule(body, user) {
  const kind = String(body.kind || ''); const effect = String(body.effect || ''); const type = String(body.product_type || '');
  const country = body.country === '*' ? '*' : iso(body.country); const reason = String(body.reason || '').trim().slice(0, 1000);
  if (!['legal', 'payment', 'tax'].includes(kind)) bad('Unknown kind of rule');
  if (!['allow', 'deny', 'review'].includes(effect)) bad('Unknown effect');
  if (!APPS.some((a) => a.product_types.includes(type))) bad('Unknown product type');
  if (!country) bad('Unknown country code');
  if (reason.length < 5) bad('Write the reason for this rule');
  return pg.tx(async (c) => {
    await c.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`kg_rule|${kind}|${type}|${country}`]);
    await c.query('UPDATE kg_rule SET superseded_at = now() WHERE kind = $1 AND product_type = $2 AND country = $3 AND superseded_at IS NULL', [kind, type, country]);
    const row = (await c.query('INSERT INTO kg_rule (kind, product_type, country, effect, reason, source, created_by) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *',
      [kind, type, country, effect, reason, String(body.source || '').trim().slice(0, 500) || null, by(user)])).rows[0];
    return { ...row, id: String(row.id) };
  });
}

async function decisions(status) {
  const { rows } = await pg.q('SELECT * FROM kg_decision WHERE ($1::text IS NULL OR status = $1) ORDER BY last_at DESC LIMIT 200', [status || null]);
  return rows.map(({ fingerprint, ...x }) => ({ ...x, id: String(x.id), hits: Number(x.hits) }));
}
module.exports = { overview, setProvider, setRule, decisions };
