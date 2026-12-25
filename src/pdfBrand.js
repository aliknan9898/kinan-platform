// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * One letterhead for every PDF Kinan makes, in the colours of the platform that issues it: the header band is the
 * background colour of that platform's logo, the gold sweep is the one at the foot of the logo, and the bag sits on
 * a tile of its own background. Shop green, Seller purple, Ship navy, Warehouse blue, Admin graphite, Reels sky blue.
 */
const fs = require('fs');
const path = require('path');

const GOLD = '#ffbd00';
const APPS = {
  shop: { name: 'Kinan Shop', color: '#016744', soft: '#e8f3ec', tint: '#cfe6da', tile: '#ffffff', site: 'kinan.shop' },
  seller: { name: 'Kinan Seller', color: '#48278c', soft: '#f1ecfa', tint: '#ddd2f2', tile: '#ffffff', site: 'kinan.shop/seller' },
  ship: { name: 'Kinan Ship', color: '#10264d', soft: '#e9eff7', tint: '#ccd8ea', tile: '#ffffff', site: 'kinan.shop/ship' },
  warehouse: { name: 'Kinan Warehouse', color: '#1d4ed8', soft: '#e8eefd', tint: '#d3defb', tile: '#e8eefd', site: 'kinan.shop/warehouse' },
  admin: { name: 'Kinan Admin', color: '#172923', soft: '#eaefeb', tint: '#cdd8d2', tile: '#ffffff', site: 'kinan.shop' },
  reels: { name: 'KINAN Reels', color: '#0279b7', soft: '#e0f2fe', tint: '#cbe6f6', tile: '#ffffff', site: 'kinan.shop/reels' }
};
/** Height of the band; page content starts below it. */
const BAND = 82;

const LOGOS = {};
const logo = (app) => (LOGOS[app] ||= fs.readFileSync(path.join(__dirname, '..', 'assets', 'document-logos', `${app}.jpg`)));
const brandOf = (app) => APPS[app] || APPS.shop;

/**
 * Draw the letterhead at the top of the current page.
 * @param opts.title  document title (INVOICE, ACCOUNT STATEMENT…), opposite the logo
 * @param opts.sub    small line under the title (number or period)
 * @param opts.tagline small line under the platform's name
 * @param opts.name   replaces the platform's name (Partner API documents)
 * @param opts.rtl    mirrors the header for an Arabic document
 * @param opts.top    offset from the top edge (documents with a notice strip above)
 */
function letterhead(doc, app, { title = '', sub = '', tagline = '', name = '', rtl = false, margin = 48, top = 0 } = {}) {
  const b = brandOf(app); const W = doc.w;
  const start = rtl ? 'right' : 'left'; const end = rtl ? 'left' : 'right';
  const X = (x) => (rtl ? W - x : x);
  doc.rect(0, top, W, BAND, { fill: b.color });
  doc.sweep(rtl ? 0 : W, top + BAND, rtl ? 1 : -1, W * 0.62, 26, { fill: GOLD });
  const size = 52; const ly = top + 11;
  doc.rect(rtl ? W - margin - size : margin, ly, size, size, { fill: b.tile, radius: 12 });
  doc.image(logo(app in APPS ? app : 'shop'), rtl ? W - margin - size + 3 : margin + 3, ly + 3, size - 6, size - 6);
  const tx = X(margin + size + 12);
  doc.text(name || b.name, tx, top + (tagline ? 37 : 43), { size: 19, bold: true, color: '#ffffff', align: start });
  if (tagline) doc.text(tagline, tx, top + 52, { size: 8, color: b.tint, align: start });
  if (title) {
    const room = W - 2 * margin - size - 30 - doc.width(name || b.name, 19, true);
    const ts = Math.min(17, 17 * room / (doc.width(title, 17, true) || 1));
    doc.text(title, X(W - margin), top + (sub ? 34 : 40), { size: ts, bold: true, color: '#ffffff', align: end });
  }
  if (sub) doc.text(sub, X(W - margin), top + 49, { size: 8.5, color: b.tint, align: end });
  footband(doc, app);
  return top + BAND;
}

/** The thin strip in the platform's colour and gold along the bottom edge. */
function footband(doc, app) {
  const h = 7; const cut = Math.round(doc.w * 0.72);
  doc.rect(0, doc.h - h, cut, h, { fill: brandOf(app).color });
  doc.rect(cut, doc.h - h, doc.w - cut, h, { fill: GOLD });
}

module.exports = { APPS, BAND, GOLD, brandOf, letterhead, footband, logo };
