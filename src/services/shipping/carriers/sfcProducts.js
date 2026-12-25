// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Kinan products and orders in the form the SFC warehouse needs (sfcWarehouse.js), and the SKU labels SFC requires on
 * goods it receives. Pure: nothing here calls SFC or changes data. `problems` lists what a person must complete first.
 */
const crypto = require('crypto');
const nss = require('../nss');
const { servicesFor } = require('./sfcRates');

/** 12 characters: SFC allows 16 for a SKU and 18 for the barcode, which starts with the customer code. */
const skuOf = (line) => `KN${crypto.createHash('sha1').update(JSON.stringify([String(line.listing_id), String(line.mp_sku_id)])).digest('hex').slice(0, 10).toUpperCase()}`;
const barcodeOf = (sku, env = process.env) => `${String(env.SFC_WMS_CUSTOMER_ID || env.SFC_CUSTOMER_CODE || '').trim()}${sku}`;
const cut = (s, max) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, max).trim();
const MATERIAL_CN = { polyester: '涤纶', cotton: '棉', synthetic: '合成材料', plastic: '塑料', metal: '金属', mixed: '混合材料' };

function productOf(line, listing, env = process.env) {
  const problems = [];
  const l = listing || {}; const option = (l.skus || []).find((s) => String(s.mp_sku_id) === String(line.mp_sku_id)) || {};
  const [weight_kg, length_cm, width_cm, height_cm] = ['weight_kg', 'length_cm', 'width_cm', 'height_cm'].map((k) => {
    const v = Number(option[k] ?? l[k]);
    if (Number.isFinite(v) && v > 0) return v;
    problems.push(`missing ${k}`); return null;
  });
  const [hs, zh, material] = nss.CUSTOMS[l.category] || nss.CUSTOMS.other;
  const title = cut(line.title || l.title, 200); const latin = cut(title.replace(/[^\x20-\x7E]/g, ' '), 200);
  if (!/[A-Za-z]{3}/.test(latin)) problems.push('missing English name');
  const declared_value = Number(line.price ?? option.price);
  if (!(declared_value > 0)) problems.push('missing price');
  const kind = nss.attributeOf(title);
  if (kind === 'BATTERY_ONLY') problems.push('a battery on its own cannot be shipped by SFC');
  const sku = skuOf(line); const barcode = barcodeOf(sku, env);
  if (barcode === sku) problems.push('missing SFC customer code'); else if (barcode.length > 18) problems.push('SFC customer code is too long for the barcode');
  const props = cut(line.props ?? option.props, 60); const image = line.image || (Array.isArray(l.images) ? l.images[0] : null);
  return { problems, product: {
    sku, barcode, name: latin + (props ? ` (${props})` : ''), name_cn: /[一-鿿]/.test(title) ? title : zh, description: latin, weight_kg, length_cm, width_cm, height_cm,
    declared_value, hs_code: hs.replace(/\D/g, ''), battery: kind !== 'GENERAL_CARGO' && kind !== 'MAGNETIC', material, material_cn: MATERIAL_CN[material] || '混合材料', usage: 'personal use',
    ...(typeof image === 'string' && /^https:\/\//.test(image) && image.length <= 256 ? { image } : {})
  } };
}

/** getListing(id) → listing. Only warehouse lines count; goods a supplier ships directly are not SFC's. */
function orderOf(order, getListing, env = process.env) {
  const lines = (order.lines || []).filter((l) => !l.direct); const problems = [];
  if (!lines.length) problems.push('no warehouse items');
  const items = new Map(); let battery = false;
  for (const line of lines) {
    const { product, problems: p } = productOf(line, getListing(line.listing_id), env);
    for (const x of p) problems.push(`${product.sku}: ${x}`);
    battery = battery || product.battery;
    items.set(product.sku, (items.get(product.sku) || 0) + Number(line.qty));
  }
  const a = order.shipping_address || {}; const to = nss.recipientOf(order); const zip = String(a.postal_code || '').trim();
  for (const [k, v, max] of [['name', a.name, 64], ['address', a.line1, 128], ['city', a.city, 64], ['postcode', zip, 16], ['phone', a.phone, 16]]) {
    if (!String(v || '').trim()) problems.push(`missing ${k}`); else if (String(v).trim().length > max) problems.push(`${k} is longer than ${max} characters`);
  }
  if (to.first_name.length > 32 || to.last_name.length > 32) problems.push('first or last name is longer than 32 characters');
  if (String(to.address2 || '').length > 128) problems.push('address line 2 is longer than 128 characters');
  const service = servicesFor(to.country_code, env)[0] || null;
  if (!service) problems.push('no SFC service is set (SFC_RATE_SERVICE)');
  else if (battery && /PH$/.test(service)) problems.push(`${service} does not take batteries`); // PH = general goods only
  return { problems, order: {
    reference: order.id, service, items: [...items].map(([sku, qty]) => ({ sku, qty })),
    recipient: { first_name: to.first_name, last_name: to.last_name, country: to.country_code, zip, city: to.city, state: String(a.state || '').trim(), address1: to.address1, address2: to.address2, phone: to.phone, email: to.email }
  } };
}

// ---------------- labels ----------------
// Code 128 bar/space widths for values 0-106 (106 = stop)
const C128 = ('212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 '
  + '212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 '
  + '314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 '
  + '214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112').split(' ');
/** Bar widths of a text in Code 128 set B. */
function code128(value) {
  if (!/^[\x20-\x7E]+$/.test(value)) throw new Error('Barcode: plain characters only');
  const v = [...value].map((c) => c.charCodeAt(0) - 32);
  const sum = v.reduce((a, x, i) => a + x * (i + 1), 104) % 103;
  return [104, ...v, sum, 106].map((x) => C128[x]).join('');
}
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
function barcodeSvg(value) {
  let x = 10; let bars = '';
  [...code128(value)].forEach((w, i) => { if (i % 2 === 0) bars += `<rect x="${x}" width="${w}" height="50"/>`; x += Number(w); });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${x + 10} 50" preserveAspectRatio="none" role="img" aria-label="${esc(value)}">${bars}</svg>`;
}
/** Printable page of 60 × 40 mm labels. rows: [{ product, qty }] (qty = labels to print). */
function labels(rows) {
  const one = ({ product: p }) => `<section>${barcodeSvg(p.barcode)}<b>${esc(p.barcode)}</b><strong>SKU ${esc(p.sku)}</strong><span>${esc(p.name.slice(0, 80))}</span></section>`;
  const total = rows.reduce((a, r) => a + r.qty, 0);
  if (!rows.every((r) => Number.isSafeInteger(r.qty) && r.qty > 0) || total < 1 || total > 2000) throw new Error('Labels: 1 to 2000 at a time');
  return `<!doctype html><html lang="en"><meta charset="utf-8"><title>SKU labels</title><style>@page{size:60mm 40mm;margin:0}body{margin:0;font:9pt Arial,sans-serif;color:#000}section{box-sizing:border-box;width:60mm;height:40mm;padding:2.5mm;overflow:hidden;break-after:page;display:flex;flex-direction:column;align-items:center;text-align:center}svg{width:55mm;height:15mm;flex:none}strong{font-size:12pt}span{font-size:7pt;line-height:1.2}</style>${rows.map((r) => one(r).repeat(r.qty)).join('')}</html>`;
}

module.exports = { skuOf, barcodeOf, productOf, orderOf, code128, labels };
