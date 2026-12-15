// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Kinan Ship settings, changed in Admin → Kinan Ship and kept in db.settings:
 *  - preview: signed-in staff may open /ship (customers still get 404)
 *  - margin_pct and min_profit_minor (EUR cents): Kinan's profit per offer, whichever of the two is higher
 *  - disabled: offers that are switched off, as "<provider>:<code>"
 */
const db = require('../db');
const { httpError } = require('../auth');

const ID = 'kinan_ship';
const DEFAULTS = { preview: false, margin_pct: 0, min_profit_minor: 0, disabled: [] };
const MAX_MIN_PROFIT = 10000;

function get() { return { ...DEFAULTS, ...(db.settings.get(ID) || {}) }; }

/** `known` is the list of offer ids that exist; anything else is refused. Nothing is saved when one value is wrong. */
function set(patch, by, known) {
  const p = patch && typeof patch === 'object' && !Array.isArray(patch) ? patch : {};
  const next = {};
  if (p.preview !== undefined) { if (typeof p.preview !== 'boolean') throw httpError(400, 'Preview must be on or off'); next.preview = p.preview; }
  if (p.margin_pct !== undefined) {
    if (typeof p.margin_pct !== 'number' || !Number.isFinite(p.margin_pct) || p.margin_pct < 0 || p.margin_pct > 100) throw httpError(400, 'Profit must be between 0 and 100%');
    next.margin_pct = Math.round(p.margin_pct * 100) / 100;
  }
  if (p.min_profit_minor !== undefined) {
    if (!Number.isInteger(p.min_profit_minor) || p.min_profit_minor < 0 || p.min_profit_minor > MAX_MIN_PROFIT) throw httpError(400, 'Minimum profit must be between €0 and €100');
    next.min_profit_minor = p.min_profit_minor;
  }
  if (p.disabled !== undefined) {
    if (!Array.isArray(p.disabled) || p.disabled.some((x) => !known.includes(x))) throw httpError(400, 'Unknown carrier service');
    next.disabled = [...new Set(p.disabled)];
  }
  if (!Object.keys(next).length) throw httpError(400, 'Nothing to save');
  const current = get();
  if (Object.hasOwn(p, 'updated_at') && p.updated_at !== (current.updated_at ?? null)) {
    throw httpError(409, 'Settings changed. Reload before saving again.');
  }
  const doc = { ...current, ...next, updated_by: by?.email || by?.id || null, updated_at: Math.max(Date.now(), (current.updated_at ?? 0) + 1) };
  delete doc.id;
  if (db.settings.get(ID)) db.settings.update(ID, doc); else db.settings.insert({ id: ID, ...doc });
  if (typeof db.flush === 'function') db.flush().catch(() => {}); // a restart right after must not lose the change
  return get();
}

module.exports = { get, set, DEFAULTS };
