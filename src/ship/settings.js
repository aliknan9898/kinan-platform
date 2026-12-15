// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Kinan Ship settings, changed in Admin → Kinan Ship and kept in db.settings:
 *  - preview: signed-in staff may open /ship (customers still get 404)
 *  - margin_pct and min_profit_minor (EUR cents): Kinan's profit per offer, whichever of the two is higher
 *  - disabled: offers that are switched off, as "<provider>:<code>"
 *  - ddp_fee_minor (EUR cents): Kinan's customs clearance fee per shipment that crosses a customs border (DDP)
 */
const db = require('../db');
const { httpError } = require('../auth');

const ID = 'kinan_ship';
const DEFAULTS = { preview: false, margin_pct: 0, min_profit_minor: 0, ddp_fee_minor: 0, disabled: [] };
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
  if (p.ddp_fee_minor !== undefined) {
    if (!Number.isInteger(p.ddp_fee_minor) || p.ddp_fee_minor < 0 || p.ddp_fee_minor > MAX_MIN_PROFIT) throw httpError(400, 'Customs clearance fee must be between €0 and €100');
    next.ddp_fee_minor = p.ddp_fee_minor;
  }
  if (p.disabled !== undefined) {
    if (!Array.isArray(p.disabled) || p.disabled.some((x) => !known.includes(x))) throw httpError(400, 'Unknown carrier service');
    next.disabled = [...new Set(p.disabled)];
  }
  if (!Object.keys(next).length) throw httpError(400, 'Nothing to save');
  const doc = { ...get(), ...next, updated_by: by?.email || by?.id || null, updated_at: Date.now() };
  delete doc.id;
  if (db.settings.get(ID)) db.settings.update(ID, doc); else db.settings.insert({ id: ID, ...doc });
  if (typeof db.flush === 'function') db.flush().catch(() => {}); // a restart right after must not lose the change
  return get();
}

module.exports = { get, set, DEFAULTS };
