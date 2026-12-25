// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Admin task queue: manual tasks written by staff and operational tasks the system opens by itself.
 *   { title, notes, status: pending|in_progress|blocked|completed, priority: high|medium|low, due_at,
 *     ref: { kind: order|product|supplier|other, id }, source: manual|system|report, key (system and report) }
 * System tasks come from the exceptions queue (failed supplier orders, failed deliveries, product syncs, reviews to do).
 * `report` tasks come from the Report button of the apps (services/admin/contentReports.js).
 * One task per cause (`key`); when the cause disappears an open system task is completed with a note.
 */
const db = require('../../db');
const { httpError } = require('../../auth');

const STATUSES = ['pending', 'in_progress', 'blocked', 'completed'];
const PRIORITIES = ['high', 'medium', 'low'];
const REF_KINDS = ['order', 'product', 'supplier', 'other'];
const RANK = { high: 0, medium: 1, low: 2 };
const STATUS_RANK = { in_progress: 0, blocked: 1, pending: 2, completed: 3 };
const coll = () => db.admin_tasks;
const clip = (v, max) => String(v ?? '').trim().slice(0, max);
const DAY = 86400e3;

function dueFrom(v) {
  if (v === null || v === '' || v === undefined) return null;
  const t = typeof v === 'number' ? v : Date.parse(String(v));
  if (!Number.isFinite(t)) throw httpError(400, 'Enter a valid due date');
  return t;
}
function refFrom(r) {
  if (!r || (!r.kind && !r.id)) return null;
  const kind = String(r.kind || 'other');
  if (!REF_KINDS.includes(kind)) throw httpError(400, 'Linked item must be an order, product, supplier or other');
  const id = clip(r.id, 80);
  if (!id) throw httpError(400, 'Enter the linked reference');
  return { kind, id };
}
function check(p, { partial = false } = {}) {
  const out = {};
  if (!partial || p.title !== undefined) { out.title = clip(p.title, 160); if (!out.title) throw httpError(400, 'Enter a title'); }
  if (p.notes !== undefined) out.notes = clip(p.notes, 2000);
  if (!partial || p.status !== undefined) { out.status = p.status ?? 'pending'; if (!STATUSES.includes(out.status)) throw httpError(400, 'Unknown status'); }
  if (!partial || p.priority !== undefined) { out.priority = p.priority ?? 'medium'; if (!PRIORITIES.includes(out.priority)) throw httpError(400, 'Unknown priority'); }
  if (p.due_at !== undefined) out.due_at = dueFrom(p.due_at);
  if (p.ref !== undefined) out.ref = refFrom(p.ref);
  return out;
}

const overdue = (t, now = Date.now()) => t.status !== 'completed' && t.due_at != null && t.due_at < now;
const view = (t, now = Date.now()) => ({ id: t.id, title: t.title, notes: t.notes || '', status: t.status, priority: t.priority, due_at: t.due_at ?? null, ref: t.ref || null, source: t.source, created_at: t.created_at, updated_at: t.updated_at, completed_at: t.completed_at || null, overdue: overdue(t, now), by: t.by_name || null });

function create(p, user, now = Date.now()) {
  const doc = check(p);
  return view(coll().insert({ notes: '', due_at: null, ref: null, ...doc, source: 'manual', key: null, by: user?.id || null, by_name: user?.name || user?.email || null, completed_at: doc.status === 'completed' ? now : null, created_at: now }), now);
}

function update(id, p, user, now = Date.now()) {
  const t = coll().get(String(id || ''));
  if (!t) throw httpError(404, 'Task not found');
  const patch = check(p, { partial: true });
  if (t.source === 'system') { delete patch.title; delete patch.ref; } // what the system found stays as it was found
  if (patch.status) { patch.completed_at = patch.status === 'completed' ? (t.completed_at || now) : null; patch.auto_closed = false; }
  return view(coll().update(t.id, { ...patch, edited_by: user?.id || null }), now);
}

function remove(id) {
  const t = coll().get(String(id || ''));
  if (!t) throw httpError(404, 'Task not found');
  if (t.source === 'system') throw httpError(409, 'Tasks opened by the system close themselves when the problem is fixed');
  coll().remove(t.id);
  return { deleted: true };
}

function list({ status = '', priority = '', source = '', limit = 200 } = {}, now = Date.now()) {
  if (status && status !== 'open' && status !== 'overdue' && !STATUSES.includes(status)) throw httpError(400, 'Unknown status');
  let items = coll().peek();
  if (status === 'open') items = items.filter((t) => t.status !== 'completed');
  else if (status === 'overdue') items = items.filter((t) => overdue(t, now));
  else if (status) items = items.filter((t) => t.status === status);
  if (priority) items = items.filter((t) => t.priority === priority);
  if (source) items = items.filter((t) => t.source === source);
  items = items.sort((a, b) => STATUS_RANK[a.status] - STATUS_RANK[b.status] || Number(overdue(b, now)) - Number(overdue(a, now)) || RANK[a.priority] - RANK[b.priority] || (a.due_at ?? Infinity) - (b.due_at ?? Infinity) || b.created_at - a.created_at);
  return { total: items.length, items: items.slice(0, Math.min(500, Number(limit) || 200)).map((t) => view(t, now)), counts: counts(now) };
}

function counts(now = Date.now()) {
  const all = coll().peek();
  const by = Object.fromEntries(STATUSES.map((s) => [s, all.filter((t) => t.status === s).length]));
  return { ...by, open: all.length - by.completed, overdue: all.filter((t) => overdue(t, now)).length, high_open: all.filter((t) => t.status !== 'completed' && t.priority === 'high').length };
}

/** Tasks finished since `since`, plus the ones still to do, for the daily report. */
function daySummary(since, now = Date.now()) {
  const all = coll().peek();
  return {
    completed: all.filter((t) => t.status === 'completed' && (t.completed_at || 0) >= since).length,
    in_progress: all.filter((t) => t.status === 'in_progress').length,
    blocked: all.filter((t) => t.status === 'blocked').length,
    pending: all.filter((t) => t.status === 'pending').length,
    urgent: all.filter((t) => t.status !== 'completed' && (overdue(t, now) || t.priority === 'high')).sort((a, b) => Number(overdue(b, now)) - Number(overdue(a, now)) || (a.due_at ?? Infinity) - (b.due_at ?? Infinity)).map((t) => view(t, now))
  };
}

// ---------------- system tasks from the exceptions queue ----------------
// Which exceptions become work for someone: things a person has to act on (not every low-severity line)
function taskFor(x) {
  const ref = x.order_id ? { kind: 'order', id: x.order_ref || x.order_id } : x.provider ? { kind: 'supplier', id: x.provider } : null;
  if (x.area === 'supplier' && x.result === 'failed') return { priority: 'high', ref, due: DAY };
  if (x.area === 'carrier') return { priority: 'high', ref, due: DAY };
  if (x.area === 'order' && x.result === 'stuck') return { priority: 'high', ref, due: DAY };
  if (x.area === 'warehouse' && x.severity === 'high') return { priority: 'high', ref, due: DAY };
  if (x.area === 'catalog' && x.result === 'failed') return { priority: x.severity === 'medium' ? 'medium' : 'low', ref, due: 3 * DAY };
  if (x.area === 'finance' && x.result !== 'failed') return { priority: 'medium', ref: null, due: 2 * DAY };
  return null;
}

function syncFromExceptions(items = require('../orders/exceptions').collect(), now = Date.now()) {
  const seen = new Set();
  let opened = 0; let closed = 0;
  for (const x of items) {
    const rule = taskFor(x);
    if (!rule) continue;
    const key = `exc:${x.key}`;
    seen.add(key);
    const cur = coll().find((t) => t.key === key && t.status !== 'completed');
    if (cur) continue;
    // A person closed it while the cause is still there: their decision stands (no new task every 5 minutes).
    // Only a task the system closed itself (the cause went away) is opened again when the cause comes back.
    if (coll().find((t) => t.key === key && t.status === 'completed' && !t.auto_closed)) continue;
    coll().insert({ title: clip(x.title, 160), notes: clip(x.detail, 2000), status: 'pending', priority: rule.priority, due_at: now + rule.due, ref: rule.ref, source: 'system', key, completed_at: null, created_at: now });
    opened++;
  }
  for (const t of coll().all((d) => d.source === 'system' && d.status !== 'completed' && !seen.has(d.key))) {
    coll().update(t.id, { status: 'completed', completed_at: now, auto_closed: true, notes: `${t.notes ? `${t.notes}\n` : ''}Closed automatically: the problem is no longer open.` });
    closed++;
  }
  return { opened, closed };
}

module.exports = { create, update, remove, list, counts, daySummary, syncFromExceptions, STATUSES, PRIORITIES, REF_KINDS };
