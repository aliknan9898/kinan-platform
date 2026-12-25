// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * "Report" in the apps (App Store 1.2 and Google Play user-generated / AI-generated content): anyone, signed in or not,
 * can report a review, a product, a reel or an answer of the AI assistant. Each report becomes work for the team in
 * Admin → Tasks (high priority, due in 24 hours). Reports about the same thing join its open task, so repeating a report
 * cannot flood the list. Nothing is hidden automatically and nothing about the reporter is kept.
 */
const db = require('../../db');
const { httpError } = require('../../auth');

const KINDS = ['review', 'product', 'reel', 'assistant'];
const REASONS = { offensive: 'Offensive or hateful', sexual: 'Sexual content', illegal: 'Illegal or dangerous', misleading: 'False or misleading', spam: 'Spam', other: 'Something else' };
const LABEL = { review: 'review', product: 'product', reel: 'reel', assistant: 'assistant answer' };
const DUE = 24 * 3600e3;
const MAX_NOTES = 2000; // like the notes of any task
const MAX_ASSISTANT = 50; // answers have no id to group by: from here on they are counted on the newest task
const line = (v, max) => (typeof v === 'string' ? v : '').replace(/\s+/g, ' ').trim().slice(0, max);

/** What is reported: the key that groups reports, a title and the text the team needs to find it. */
function target(kind, id, text) {
  if (kind === 'assistant') {
    const answer = line(text, 600);
    if (!answer) throw httpError(400, 'Nothing to report');
    return { key: 'report:assistant', name: answer, about: `Answer: ${answer}`, ref: null };
  }
  if (kind === 'review') {
    const r = db.reviews.get(id);
    if (!r || (r.status || 'published') !== 'published') throw httpError(404, 'Not found');
    return { key: `report:review:${r.id}`, name: line(r.text, 90) || line(r.name, 40), about: `Review ${r.id} by ${line(r.name, 40)}: ${line(r.text, 600)}`, ref: r.listing_id ? { kind: 'product', id: r.listing_id } : null };
  }
  const l = db.listings.get(id);
  if (!l) throw httpError(404, 'Not found');
  return { key: `report:${kind}:${l.id}`, name: line(l.title, 90), about: `${kind === 'reel' ? 'Reel of product' : 'Product'} ${l.id}: ${line(l.title, 200)}`, ref: { kind: 'product', id: l.id } };
}

function add(b = {}, now = Date.now()) {
  const kind = String(b?.kind || '');
  if (!KINDS.includes(kind)) throw httpError(400, 'Unknown kind of report');
  const reason = String(b.reason || '');
  if (!Object.hasOwn(REASONS, reason)) throw httpError(400, 'Choose a reason');
  const x = target(kind, String(b.id || '').slice(0, 80), b.text);
  const note = line(b.note, 300);
  const entry = `${new Date(now).toISOString().slice(0, 16).replace('T', ' ')} — ${REASONS[reason]}${note ? `: ${note}` : ''}`;
  const titled = (n) => `Reported ${LABEL[kind]}${n > 1 ? ` (${n} reports)` : ''}: ${x.name}`.slice(0, 160);

  const open = db.admin_tasks.all((t) => t.key === x.key && t.status !== 'completed').sort((p, q) => q.created_at - p.created_at);
  const cur = kind === 'assistant' && open.length < MAX_ASSISTANT ? null : open[0];
  if (cur) {
    const n = (cur.reports || 1) + 1;
    const notes = `${cur.notes || ''}\n${entry}`;
    // A full note keeps what the team wrote in it; the count still goes up
    db.admin_tasks.update(cur.id, { reports: n, ...(kind === 'assistant' ? {} : { title: titled(n) }), ...(notes.length <= MAX_NOTES ? { notes } : {}) });
  } else {
    db.admin_tasks.insert({ title: titled(1), notes: `${x.about}\n${entry}`.slice(0, MAX_NOTES), status: 'pending', priority: 'high', due_at: now + DUE, ref: x.ref, source: 'report', key: x.key, reports: 1, completed_at: null, created_at: now });
  }
  return { ok: true };
}

module.exports = { add, KINDS, REASONS };
