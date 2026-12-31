// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/** Loads the facts for one decision, runs the engine and records the result. Nothing is offered without a recorded decision. */
const crypto = require('crypto');
const pg = require('../pg');
const { decide } = require('./engine');
const { iso } = require('../countries');

/** Log the decision: one row per distinct outcome per day (UTC); repeats raise its counter. Returns the row id. */
async function record(input, d) {
  const fingerprint = crypto.createHash('sha256').update(JSON.stringify([input.app, input.productType, input.provider, d.customer_country, d.use_country, d.status, d.reason, d.steps])).digest('hex');
  const row = await pg.one(`INSERT INTO kg_decision (fingerprint, day, app, product_type, provider, customer_country, use_country, status, reason, steps)
    VALUES ($1, (now() AT TIME ZONE 'UTC')::date, $2, $3, $4, $5, $6, $7, $8, $9::jsonb)
    ON CONFLICT (fingerprint, day) DO UPDATE SET hits = kg_decision.hits + 1, last_at = now() RETURNING id`,
  [fingerprint, input.app, input.productType, input.provider, d.customer_country, d.use_country, d.status, d.reason, JSON.stringify(d.steps)]);
  return String(row.id);
}

/** input: { app, productType, provider, customerCountry, useCountry, networkCountry } */
async function evaluate(input) {
  const use = iso(input.useCountry);
  const [provider, rules, coverage] = await Promise.all([
    pg.one('SELECT * FROM kg_provider WHERE id = $1', [input.provider]),
    pg.q('SELECT id, kind, country, effect FROM kg_rule WHERE product_type = $1 AND superseded_at IS NULL', [input.productType]).then((r) => r.rows),
    use ? pg.one('SELECT offered, confirmed_at FROM kg_provider_country WHERE provider = $1 AND country = $2', [input.provider, use]) : null
  ]);
  const d = decide(input, { provider, rules, coverage });
  return { ...d, id: await record(input, d) };
}

module.exports = { evaluate };
