// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* Prepaid balance in EUR, per partner and environment. Entries are only ever added; corrections are new entries. Writers
   take a lock per wallet, so the balance cannot go below zero and an order or refund is booked exactly once. */
'use strict';
const pg = require('../pg');
const { encodeCursor, decodeCursor } = require('../../partner/catalog');
const { fail, invalid } = require('../errors');

const view = (e) => ({ transaction_id: String(e.id), type: e.type, amount_minor: Number(e.amount_minor), balance_after_minor: Number(e.balance_after_minor), currency: e.currency, reference: e.reference, description: e.description, created_at: new Date(e.created_at).toISOString() });
/** Book one entry. The same (type, reference) again returns the first entry instead of booking twice. */
async function book(c, { partner_id: pid, env, type, amount_minor: amount, reference, description = '', by = null }) {
  await c.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [`api-wallet:${pid}:${env}`]);
  const seen = (await c.query('SELECT * FROM api_wallet_entries WHERE partner_id = $1 AND env = $2 AND type = $3 AND reference = $4', [pid, env, type, reference])).rows[0];
  if (seen) return { entry: view(seen), duplicate: true };
  const last = (await c.query(`SELECT balance_after_minor AS b FROM api_wallet_entries WHERE partner_id = $1 AND env = $2 AND currency = 'EUR' ORDER BY id DESC LIMIT 1`, [pid, env])).rows[0];
  const after = Number(last?.b || 0) + amount;
  if (after < 0) throw fail(402, 'INSUFFICIENT_BALANCE', 'Not enough money in the wallet', `${-amount} cents needed, ${Number(last?.b || 0)} available.`);
  const e = (await c.query(`INSERT INTO api_wallet_entries (partner_id, env, type, amount_minor, balance_after_minor, reference, description, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`, [pid, env, type, amount, after, reference, description, by])).rows[0];
  return { entry: view(e), duplicate: false };
}
async function balance(ctx) {
  const e = await pg.one(`SELECT balance_after_minor AS b, created_at FROM api_wallet_entries WHERE partner_id = $1 AND env = $2 AND currency = 'EUR' ORDER BY id DESC LIMIT 1`, [ctx.partner.id, ctx.env]);
  return { currency: 'EUR', balance_minor: Number(e?.b || 0), updated_at: e ? new Date(e.created_at).toISOString() : null };
}
async function transactions(ctx, { type, limit = 50, cursor }) {
  const scope = { s: ctx.store.id, e: ctx.env, t: `wallet:${type || ''}` }; const v = [ctx.partner.id, ctx.env]; let w = 'partner_id = $1 AND env = $2';
  if (type) { v.push(type); w += ` AND type = $${v.length}`; }
  if (cursor) { v.push(decodeCursor(cursor, scope).i); w += ` AND id < $${v.length}`; }
  v.push(limit + 1);
  const rows = (await pg.q(`SELECT * FROM api_wallet_entries WHERE ${w} ORDER BY id DESC LIMIT $${v.length}`, v)).rows; const out = rows.slice(0, limit);
  return { data: out.map(view), next_cursor: rows.length > limit ? encodeCursor({ ...scope, i: String(out[out.length - 1].id) }) : null };
}
/** Staff: record money received (topup) or a correction (adjustment, may be negative). `reference` is the bank or invoice reference. */
async function adminEntry(partnerId, { environment, type, amount_minor: amount, reference, description }, by) {
  const env = environment === 'production' ? 'live' : 'sandbox';
  if (!['topup', 'adjustment'].includes(type)) throw invalid('type', 'topup or adjustment');
  if (!Number.isInteger(amount) || !amount || Math.abs(amount) > 1e8 || (type === 'topup' && amount < 0)) throw invalid('amount_minor', 'Whole cents, not zero, up to 100000000');
  const ref = String(reference || '').trim(); if (ref.length < 3 || ref.length > 80) throw invalid('reference', '3 to 80 characters');
  await require('./keys').contextFor(partnerId, env);
  const r = await pg.tx((c) => book(c, { partner_id: partnerId, env, type, amount_minor: amount, reference: ref, description: String(description || '').slice(0, 200), by }));
  if (r.duplicate) throw fail(409, 'ALREADY_EXISTS', 'This reference was already booked');
  return r.entry;
}
module.exports = { book, balance, transactions, adminEntry };
