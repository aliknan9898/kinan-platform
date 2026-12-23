// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* Newest-first pages with signed cursors. The cursor holds the full-precision timestamp and id of the last row. */
'use strict';
const pg = require('../pg');
const { encodeCursor, decodeCursor } = require('../../partner/catalog');
/** where: [sql with $n placeholders], values: its parameters. Returns { rows, next_cursor }. */
async function page(ctx, table, { type, where = [], values = [], limit = 50, cursor }) {
  const scope = { s: ctx.store.id, e: ctx.env, t: type };
  const v = [ctx.partner.id, ctx.env, ...values]; const w = ['partner_id = $1', 'env = $2', ...where];
  if (cursor) { const c = decodeCursor(cursor, scope); v.push(c.c, c.i); w.push(`(created_at, id) < ($${v.length - 1}::timestamptz, $${v.length})`); }
  v.push(limit + 1);
  const rows = (await pg.q(`SELECT *, created_at::text AS cursor_at FROM ${table} WHERE ${w.join(' AND ')} ORDER BY created_at DESC, id DESC LIMIT $${v.length}`, v)).rows;
  const out = rows.slice(0, limit); const last = out[out.length - 1];
  return { rows: out, next_cursor: rows.length > limit ? encodeCursor({ ...scope, c: last.cursor_at, i: last.id }) : null };
}
module.exports = page;
