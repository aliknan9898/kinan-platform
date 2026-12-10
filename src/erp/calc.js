// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* ERP logistics arithmetic. Pure functions, no I/O.
   All money and weight maths is exact integer arithmetic (BigInt), never floating point:
     weights  → grams                      (kg with 3 decimals)
     USD      → units of 0.0001 USD        (matches numeric(12,4))
     FX rates → units of 0.00000001        (matches numeric(18,8))
     GBP      → pennies                    (matches numeric(14,2))
   Inputs may be numbers or the decimal strings node-postgres returns for NUMERIC columns. */
'use strict';

/** Parse a non-negative decimal into a BigInt scaled by 10^scale. Extra digits are rounded half-up. */
function scaled(value, scale, name = 'value') {
  let s = typeof value === 'bigint' ? value.toString() : typeof value === 'number' ? (Number.isFinite(value) ? value.toFixed(Math.min(20, scale + 4)) : '') : String(value ?? '').trim();
  const m = /^(\d+)(?:\.(\d*))?$/.exec(s);
  if (!m) throw new RangeError(`${name} must be a non-negative decimal (got ${JSON.stringify(value)})`);
  const frac = (m[2] || '').padEnd(scale + 1, '0');
  let n = BigInt(m[1] + frac.slice(0, scale));
  if (Number(frac[scale]) >= 5) n += 1n;
  return n;
}
/** Format a scaled BigInt back to a fixed-point decimal string (what PostgreSQL NUMERIC accepts). */
function fixed(n, scale) {
  const neg = n < 0n; const s = (neg ? -n : n).toString().padStart(scale + 1, '0');
  return `${neg ? '-' : ''}${scale ? `${s.slice(0, -scale)}.${s.slice(-scale)}` : s}`;
}
const divRoundHalfUp = (a, b) => (a * 2n + b) / (2n * b); // a, b ≥ 0
const divCeil = (a, b) => (a + b - 1n) / b;               // a ≥ 0, b > 0

const grams = (kg, name) => scaled(kg, 3, name);

/** Volumetric weight in grams, rounded UP to the gram: L×W×H (cm) / divisor → kg. */
function volumetricGrams(l, w, h, divisor) {
  const d = BigInt(divisor);
  if (d <= 0n) throw new RangeError('volumetric divisor must be positive');
  const cm3x1e6 = scaled(l, 2, 'length') * scaled(w, 2, 'width') * scaled(h, 2, 'height'); // cm³ × 10^6
  return divCeil(cm3x1e6 * 1000n, d * 1000000n);
}

/** Chargeable weight in grams: the greater of actual and volumetric, rounded UP to the carrier's weight step. */
function chargeableGrams(actualG, volumetricG, stepKg) {
  const step = grams(stepKg, 'weight step');
  if (step <= 0n) throw new RangeError('weight step must be positive');
  const w = actualG > volumetricG ? actualG : volumetricG;
  if (w <= 0n) throw new RangeError('package weight must be positive');
  return divCeil(w, step) * step;
}

/**
 * Price one outbound package against a rate card row.
 *   shipping   = base_fee + per_kg_rate × chargeable kg
 *   repack     = repack_fee_per_parcel × inbound parcels
 *   box fee    = consolidation_box_fee, only when 2+ parcels are merged
 *   total GBP  = (shipping + repack + box fee + packaging) × fx_usd_to_gbp, rounded half-up to the penny
 * Returns NUMERIC-ready strings for every outbound_packages cost column.
 */
function quotePackage({ card, dims, actualWeightKg, parcelCount, packagingCostUsd = 0, fxUsdToGbp }) {
  if (!card) throw new RangeError('no rate card');
  const parcels = BigInt(parcelCount);
  if (parcels < 1n) throw new RangeError('a package holds at least one parcel');
  const divisor = Number(card.volumetric_divisor);
  const actualG = grams(actualWeightKg, 'actual weight');
  const volG = volumetricGrams(dims.l, dims.w, dims.h, divisor);
  const chargeG = chargeableGrams(actualG, volG, card.weight_step_kg);

  const shipping = scaled(card.base_fee_usd, 4) + divRoundHalfUp(scaled(card.per_kg_rate_usd, 4) * chargeG, 1000n);
  const repack = scaled(card.repack_fee_per_parcel_usd, 4) * parcels;
  const box = parcels > 1n ? scaled(card.consolidation_box_fee_usd, 4) : 0n;
  const packaging = scaled(packagingCostUsd, 4, 'packaging cost');
  const fx = scaled(fxUsdToGbp, 8, 'fx_usd_to_gbp');
  if (fx <= 0n) throw new RangeError('fx_usd_to_gbp must be positive');
  const totalUsd = shipping + repack + box + packaging;
  const totalPence = divRoundHalfUp(totalUsd * fx, 10n ** 10n); // (1e-4 USD × 1e-8) → 1e-2 GBP

  return {
    volumetric_divisor: divisor,
    actual_weight_kg: fixed(actualG, 3),
    volumetric_weight_kg: fixed(volG, 3),
    chargeable_weight_kg: fixed(chargeG, 3),
    shipping_cost_usd: fixed(shipping, 4),
    repack_total_fee_usd: fixed(repack + box, 4),   // repack fees plus the consolidation box fee
    packaging_cost_usd: fixed(packaging, 4),
    fx_usd_to_gbp: fixed(fx, 8),
    total_usd: fixed(totalUsd, 4),
    total_logistics_cost_gbp: fixed(totalPence, 2)
  };
}

/**
 * Split a GBP amount across orders in proportion to a basis (e.g. grams each order contributed), with the
 * largest-remainder method: the parts are whole pennies and always add up to the exact total.
 * Ties go to the earlier entry. If every basis is 0, the amount is split evenly.
 */
function allocatePence(totalGbp, entries) {
  if (!entries.length) throw new RangeError('nothing to allocate to');
  const total = scaled(totalGbp, 2, 'amount');
  let bases = entries.map((e) => scaled(e.basis, 3, 'basis'));
  let sum = bases.reduce((a, b) => a + b, 0n);
  if (sum === 0n) { bases = bases.map(() => 1n); sum = BigInt(bases.length); }
  const parts = bases.map((b, i) => ({ i, floor: (total * b) / sum, rem: (total * b) % sum }));
  let left = total - parts.reduce((a, p) => a + p.floor, 0n);
  for (const p of [...parts].sort((a, b) => (b.rem > a.rem ? 1 : b.rem < a.rem ? -1 : a.i - b.i))) {
    if (left === 0n) break;
    p.floor += 1n; left -= 1n;
  }
  return entries.map((e, i) => ({ ...e, amount_gbp: fixed(parts[i].floor, 2) }));
}

/** Convert an amount to pennies of GBP at a given rate (half-up). */
function toGbpPence(amount, fxRateToGbp) {
  return divRoundHalfUp(scaled(amount, 4, 'amount') * scaled(fxRateToGbp, 8, 'fx rate'), 10n ** 10n);
}

module.exports = { scaled, fixed, volumetricGrams, chargeableGrams, quotePackage, allocatePence, toGbpPence };
