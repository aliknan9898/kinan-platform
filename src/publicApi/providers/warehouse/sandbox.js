// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* Test warehouse: services finish at once with invented results. */
'use strict';
const { config } = require('../../../config');
const { address } = require('./manual');
const photo = (n) => `${config.publicBaseUrl}/api/docs/sample/qc-${n}.svg`;
function service(parcel, type) {
  if (type === 'repack') {
    const s = (v) => Math.max(10, Math.round(v * 0.85));
    return { state: 'done', result: { passed: true, note: 'Repacked in a smaller box (test)' }, measured: { weight_grams: Math.max(1, Math.round(parcel.weight_grams * 0.95)), length_mm: s(parcel.length_mm), width_mm: s(parcel.width_mm), height_mm: s(parcel.height_mm) }, media: [{ kind: 'repack', url: photo(3), note: 'After repacking (test)' }] };
  }
  return { state: 'done', result: { passed: true, note: `${type} finished (test)` }, media: type === 'measure' ? [] : [{ kind: 'qc', url: photo(1), note: 'Front (test)' }, { kind: 'qc', url: photo(2), note: 'Label (test)' }] };
}
/** One box: widest length and width, heights added up. */
const consolidate = (parcels) => ({ weight_grams: parcels.reduce((a, p) => a + p.weight_grams, 0) + 150, length_mm: Math.max(...parcels.map((p) => p.length_mm)), width_mm: Math.max(...parcels.map((p) => p.width_mm)), height_mm: parcels.reduce((a, p) => a + p.height_mm, 0) });
/** Weight and size "measured" on arrival when the caller gives none. */
const arrival = (parcel) => ({ weight_grams: parcel.declared_grams || 800, length_mm: 300, width_mm: 220, height_mm: 120 });
module.exports = { id: 'sandbox', name: 'Test warehouse', live: false, address, service, consolidate, arrival, photo };
