// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* The live carriers of Kinan Ship (src/ship) and SFC, for prices only. They answer when their account is configured. */
'use strict';
const { toEurMinor } = require('../../../ship/ddp');
const { config } = require('../../../config');
const wrap = (file) => { const p = () => require(`../../../ship/${file}`); return { id: p().id, name: p().name, live: true, ready: () => p().configured(), quote: (s, o) => p().quote(s, o) }; };
const sfc = {
  id: 'sfc', name: 'SFC', live: true, ready: () => process.env.SFC_RATES_ENABLED === 'true' && !require('../../../services/carriers/sfcRates').missingSettings().length,
  async quote(s) {
    if (s.from.country !== 'CN' || s.parcels.length !== 1) return []; // SFC rates one parcel, from China
    const [p] = s.parcels; const item = { listing_id: 'x', mp_sku_id: 'x', qty: 1 };
    const r = await require('../../../services/carriers/sfcRates').rateWarehouse([item], { postal_code: s.to.postal_code, state: s.to.region }, { country_code: s.to.country, mode: 'weight', fee: 1, days: '' },
      { env: process.env, cnyRate: config.cnyRate, lookup: () => ({ status: 'active', skus: [{ mp_sku_id: 'x', ...p }] }) });
    const d = String(r.days || '').match(/(\d+)(?:\D+(\d+))?/); if (r.carrier !== 'SFC' || !d) return [];
    return [{ code: 'standard', carrier: 'SFC', service: 'Standard', cost_minor: toEurMinor(r.fee, config.currency), currency: 'EUR', days_min: Number(d[1]), days_max: Number(d[2] || d[1]), ddp: false }];
  }
};
module.exports = [...['easypostProvider', 'dhlProvider', 'aramexProvider', 'eurosenderProvider', 'easyshipProvider', 'sendcloudProvider'].map(wrap), sfc];
