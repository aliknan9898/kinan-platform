// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Legal pages (Terms, Seller Terms, Privacy, Legal notice) rendered from public/legal/*.html
 * with the operator's details from config, so they stay correct when the company is registered.
 */
const fs = require('fs');
const path = require('path');
const { config } = require('./config');

const DIR = path.join(__dirname, '..', 'public', 'legal');
const UPDATED = '1 December 2026';
const PAGES = {
  '/terms': ['terms.html', 'Terms and Conditions'],
  '/seller-terms': ['seller-terms.html', 'Seller Terms'],
  '/privacy': ['privacy.html', 'Privacy Policy'],
  '/refunds': ['refunds.html', 'Refunds, returns and disputes'],
  '/shipping': ['shipping.html', 'Shipping and delivery'],
  '/contact': ['contact.html', 'Contact us'],
  '/legal': ['notice.html', 'Legal notice']
};
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function companyLine(o = config.operator, year = new Date().getFullYear()) {
  const registration = o.companyNumber ? ` Registered in ${o.jurisdiction} (Company No: ${o.companyNumber}).` : '';
  const office = o.address ? ` Registered Office: ${o.address.replace(/[.]+$/, '')}.` : '';
  return `© ${year} ${o.name}.${registration}${office}`;
}

function footerLinks() {
  return `<nav aria-label="Legal">${Object.entries(PAGES).map(([href, [, title]]) => `<a href="${href}">${title}</a>`).join(' ')} <a href="/shop?cookies=1">Cookie settings</a></nav>`;
}

function footer() {
  return `<footer class="sitefoot"><div class="wrap">${footerLinks()}<p>${esc(companyLine())}</p></div></footer>`;
}

function decoratePage(html, file) {
  if (['shop.html', 'seller.html', 'download.html'].includes(file)) {
    return html.replace('</head>', () => `<meta name="kinan-company-line" content="${esc(companyLine())}"></head>`);
  }
  const details = `<div style="text-align:center;padding:12px;overflow-wrap:anywhere">${footerLinks()}<p>${esc(companyLine())}</p></div>`;
  if (/<\/footer>/i.test(html)) {
    return html.replace(/© 2026 Ali Almadhoun Mohammed Kinan\. All rights reserved\. · /g, '')
      .replace(/<\/footer>/i, () => `${details}</footer>`);
  }
  return html.replace('</body>', () => `<footer>${details}</footer></body>`);
}

function render(pathname) {
  const page = PAGES[pathname];
  if (!page) return null;
  const o = config.operator;
  const email = o.email ? `<a href="mailto:${esc(o.email)}">${esc(o.email)}</a>` : '<em>To be confirmed</em>';
  const vars = {
    TITLE: page[1], UPDATED, YEAR: new Date().getFullYear(),
    OPERATOR: esc(o.name), TRADING: esc(o.tradingName), COUNTRY: esc(o.country),
    ADDRESS: esc(o.address || 'To be confirmed'), COMPANY: esc(o.companyNumber || 'To be confirmed'),
    JURISDICTION: esc(o.jurisdiction), PHONE: esc(o.phone || 'To be confirmed'), VAT: esc(o.vatNumber || 'Not yet registered'),
    COMPANY_SENTENCE: o.companyNumber ? `Kinan is a trading name of ${esc(o.name)}, registered in ${esc(o.jurisdiction)} under number ${esc(o.companyNumber)}.` : '',
    EMAIL: email, CURRENCY: esc(config.currency.toUpperCase()), COMMISSION: esc(config.defaultCommissionPct), PROFIT_COMMISSION: esc(config.profitCommissionPct),
    NAV: Object.entries(PAGES).map(([href, [, t]]) => `<a href="${href}"${href === pathname ? ' aria-current="page"' : ''}>${t}</a>`).join(''),
    FOOTER: footer()
  };
  const fill = (s) => s.replace(/\{\{(\w+)\}\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
  vars.BODY = fill(fs.readFileSync(path.join(DIR, page[0]), 'utf8'));
  return fill(fs.readFileSync(path.join(DIR, '_shell.html'), 'utf8'));
}

module.exports = { render, footer, companyLine, decoratePage, PAGES, UPDATED };
