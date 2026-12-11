// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* Double-entry postings to ledger_entries (base currency GBP).
   - A posting is one transaction_group_id with 2+ lines whose GBP debits equal GBP credits. This is checked here
     first (clear error) and again by the database at COMMIT (ledger_entries_balanced).
   - Idempotent: the group id is derived from a caller key (e.g. 'stripe:pi_123:sale'). Posting the same key twice,
     even from two processes at once, writes it once; the second call returns { duplicate: true }.
   - Entries are append-only. To correct one, post a reversal (reverse()) and then the right posting. */
'use strict';
const crypto = require('crypto');
const { toGbpPence, fixed, scaled } = require('./calc');

/** Stable UUID for an idempotency key (SHA-256 based, version nibble 5, RFC 4122 variant). */
function groupIdFor(key) {
  if (!key || typeof key !== 'string' || key.length > 200) throw new RangeError('posting key must be a string of 1–200 characters');
  const h = crypto.createHash('sha256').update(`kinan-ledger:${key}`).digest();
  h[6] = (h[6] & 0x0f) | 0x50; h[8] = (h[8] & 0x3f) | 0x80;
  const x = h.subarray(0, 16).toString('hex');
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20)}`;
}

/** Turn caller lines into rows; computes amount_gbp, or keeps an explicit one (it must still be positive). */
function prepare(lines, defaults) {
  if (!Array.isArray(lines) || lines.length < 2) throw new RangeError('a posting needs at least two lines');
  return lines.map((l, i) => {
    if (!['DEBIT', 'CREDIT'].includes(l.entry_type)) throw new RangeError(`line ${i + 1}: entry_type must be DEBIT or CREDIT`);
    const currency = String(l.original_currency || '').toUpperCase();
    const rate = currency === 'GBP' ? '1' : l.fx_rate_to_gbp;
    if (currency !== 'GBP' && !(scaled(rate ?? '', 8, `line ${i + 1} fx rate`) > 0n)) throw new RangeError(`line ${i + 1}: fx_rate_to_gbp is required`);
    const pence = l.amount_gbp !== undefined ? scaled(l.amount_gbp, 2, `line ${i + 1} amount_gbp`) : toGbpPence(l.original_amount, rate);
    if (pence <= 0n) throw new RangeError(`line ${i + 1}: amount is zero after conversion to GBP`);
    return {
      order_id: l.order_id ?? defaults.order_id ?? null,
      consolidation_group_id: l.consolidation_group_id ?? defaults.consolidation_group_id ?? null,
      account_code: l.account_code,
      entry_type: l.entry_type,
      original_currency: currency,
      original_amount: fixed(scaled(l.original_amount, 4, `line ${i + 1} amount`), 4),
      fx_rate_to_gbp: fixed(scaled(rate, 8), 8),
      pence,
      description: l.description || defaults.description
    };
  });
}

/**
 * Post a balanced transaction. `client` must be inside a transaction (pg.tx). Options:
 *   key                     idempotency key (required)
 *   lines                   [{ account_code, entry_type, original_currency, original_amount, fx_rate_to_gbp?, amount_gbp?, description?, order_id?, consolidation_group_id? }]
 *   rounding_account        optional: absorb a GBP imbalance of at most 1p per line (FX rounding) on this account
 *   description, order_id, consolidation_group_id: defaults for every line
 */
async function post(client, { key, lines, rounding_account: roundingAccount, ...defaults }) {
  const groupId = groupIdFor(key);
  const rows = prepare(lines, defaults);
  const sum = (t) => rows.filter((r) => r.entry_type === t).reduce((a, r) => a + r.pence, 0n);
  const diff = sum('DEBIT') - sum('CREDIT');
  if (diff !== 0n) {
    const abs = diff < 0n ? -diff : diff;
    if (!roundingAccount || abs > BigInt(rows.length)) throw Object.assign(new RangeError(`unbalanced posting: debits − credits = ${fixed(diff, 2)} GBP`), { code: 'LEDGER_UNBALANCED' });
    rows.push({ ...rows[0], account_code: roundingAccount, entry_type: diff > 0n ? 'CREDIT' : 'DEBIT', original_currency: 'GBP', original_amount: fixed(abs * 100n, 4),fx_rate_to_gbp: '1.00000000', pence: abs, description: `FX rounding — ${defaults.description || rows[0].description}` });
  }
  // Serialise concurrent posts of the same key, then check whether it already exists.
  await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [groupId]);
  const seen = await client.query('SELECT 1 FROM ledger_entries WHERE transaction_group_id = $1 LIMIT 1', [groupId]);
  if (seen.rowCount) return { transaction_group_id: groupId, duplicate: true };

  const cols = ['transaction_group_id', 'order_id', 'consolidation_group_id', 'account_code', 'entry_type', 'original_currency', 'original_amount', 'fx_rate_to_gbp', 'amount_gbp', 'description'];
  const values = []; const tuples = rows.map((r, i) => {
    values.push(groupId, r.order_id, r.consolidation_group_id, r.account_code, r.entry_type, r.original_currency, r.original_amount, r.fx_rate_to_gbp, fixed(r.pence, 2), r.description);
    return `(${cols.map((_, j) => `$${i * cols.length + j + 1}`).join(', ')})`;
  });
  await client.query(`INSERT INTO ledger_entries (${cols.join(', ')}) VALUES ${tuples.join(', ')}`, values);
  return { transaction_group_id: groupId, duplicate: false, lines: rows.length };
}

/** Post the exact mirror of an earlier posting (DEBIT↔CREDIT, same amounts), under its own idempotency key. */
async function reverse(client, { key, original_key: originalKey, description }) {
  const { rows } = await client.query('SELECT * FROM ledger_entries WHERE transaction_group_id = $1 ORDER BY id', [groupIdFor(originalKey)]);
  if (!rows.length) throw Object.assign(new Error('nothing to reverse'), { code: 'LEDGER_NOT_FOUND' });
  return post(client, {
    key,
    description: description || `Reversal of ${originalKey}`,
    lines: rows.map((r) => ({ ...r, entry_type: r.entry_type === 'DEBIT' ? 'CREDIT' : 'DEBIT', description: description || `Reversal: ${r.description}`.slice(0, 500) }))
  });
}

/** Balance of each account in GBP (debits − credits), optionally for one order. */
async function balances(client, { order_id: orderId } = {}) {
  const { rows } = await client.query(
    `SELECT account_code, SUM(CASE WHEN entry_type = 'DEBIT' THEN amount_gbp ELSE -amount_gbp END)::text AS balance_gbp
       FROM ledger_entries WHERE ($1::text IS NULL OR order_id = $1) GROUP BY account_code ORDER BY account_code`, [orderId ?? null]);
  return rows;
}

module.exports = { groupIdFor, post, reverse, balances };
