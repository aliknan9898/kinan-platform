// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/** Amounts as whole millionths of a currency unit. Providers send JSON decimals; nothing is ever added up as a decimal. */
const MICROS = 1e6; const MAX = 1e9;

/** 1.9 → 1900000. Null for anything that is not a plain, non-negative amount. */
function toMicros(v) {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > MAX) return null;
  return Math.round(v * MICROS);
}
/** 1900000 → "1.90"; keeps extra digits only when they are not zero ("1.999"). */
function format(micros) {
  const n = BigInt(micros); const abs = n < 0n ? -n : n;
  const frac = String(abs % 1000000n).padStart(6, '0').replace(/0{1,4}$/, '');
  return `${n < 0n ? '-' : ''}${abs / 1000000n}.${frac}`;
}
module.exports = { toMicros, format };
