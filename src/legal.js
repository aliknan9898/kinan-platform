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
const PRIVACY_UPDATED = { en: '24 December 2026', ar: '24 ديسمبر 2026' };
const PAGES = {
  '/terms': ['terms.html', 'Terms of Service'],
  '/seller-terms': ['seller-terms.html', 'Seller Terms'],
  '/privacy': ['privacy.html', 'Privacy Policy'],
  '/contact': ['contact.html', 'Contact us'],
  '/shipping': ['shipping.html', 'Shipping and delivery'],
  '/refunds': ['refunds.html', 'Returns and refunds'],
  '/legal': ['notice.html', 'Legal notice']
};
// The Arabic text of a page, linked from the English one (not in the menu); keep both in step
const ARABIC = { '/privacy/ar': { file: 'privacy-ar.html', title: 'سياسة الخصوصية', en: '/privacy' } };
const has = (p) => Object.hasOwn(PAGES, p) || Object.hasOwn(ARABIC, p);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** The Seller Terms belong to Kinan Seller and wear its colours; every other text belongs to the shop. */
const SHOP = { THEME: '#016744', ICON: 'favicon-48.png', LOGO: 'logo-main.png', HOME: '/', HOME_LABEL: 'Kinan home', BRAND: 'KINAN<span class="brand-tld">.shop</span>' };
const SELLER = { THEME: '#48278c', ICON: 'icon-seller-192.png', LOGO: 'logo-seller.png', HOME: '/seller', HOME_LABEL: 'Kinan Seller', BRAND: 'KINAN Seller' };

function footer() {
  const o = config.operator;
  return `<footer class="sitefoot"><div class="wrap">
    <nav aria-label="Legal"><a href="/terms">Terms</a><a href="/seller-terms">Seller Terms</a><a href="/privacy">Privacy</a><a href="/legal">Legal notice</a><a href="/contact">Contact us</a><a href="/shipping">Shipping and delivery</a><a href="/refunds">Returns and refunds</a>${require('./seo').analytics() ? '<a href="/shop?cookie-settings=1">Cookie settings</a>' : ''}<a href="/seller">Sell on Kinan</a></nav>
    <p>${esc(o.name)}${o.companyNumber ? `, registered in ${esc(o.registeredIn.replace(' and ', ' & '))} no. ${esc(o.companyNumber)}. Registered office: ${esc(o.address.replace(', Covent Garden', '').replace(/, United Kingdom$/, ''))}` : ''}.</p></div></footer>`;
}

/** Long texts get a contents list made from their own headings. The wording is not touched: headings only gain an id. */
function contents(html, arabic) {
  const found = [];
  const body = html.replace(/<h2>([\s\S]*?)<\/h2>/g, (m, title) => {
    found.push(title.replace(/<[^>]*>/g, ''));
    return `<h2 id="section-${found.length}">${title}</h2>`;
  });
  if (found.length < 4) return { body, toc: '' };
  return { body, toc: `<details class="toc"><summary>${arabic ? 'المحتويات' : 'Contents'}</summary><ol>${found.map((t, i) => `<li><a href="#section-${i + 1}">${t}</a></li>`).join('')}</ol></details>` };
}

function render(pathname) {
  if (!has(pathname)) return null;
  const ar = ARABIC[pathname];
  const page = ar ? [ar.file, ar.title] : PAGES[pathname];
  const menu = ar ? ar.en : pathname;
  const o = config.operator;
  const email = o.email ? `<a href="mailto:${esc(o.email)}">${esc(o.email)}</a>` : '<em>our support email (published before launch)</em>';
  const vars = {
    TITLE: page[1], ...(menu === '/seller-terms' ? SELLER : SHOP),
    HTML_LANG: ar ? 'lang="ar" dir="rtl"' : menu === '/seller-terms' ? 'lang="en" data-app="seller"' : 'lang="en"',
    UPDATED: menu === '/privacy' ? PRIVACY_UPDATED.en : UPDATED, UPDATED_AR: PRIVACY_UPDATED.ar, YEAR: new Date().getFullYear(),
    OPERATOR: esc(o.name), TRADING: esc(o.tradingName), COUNTRY: esc(o.country),
    ADDRESS: esc(o.address || o.country), COMPANY: esc(o.companyNumber || 'Registration in progress'), VAT: esc(o.vatNumber || 'Not yet registered'),
    COMPANY_SENTENCE: o.companyNumber ? `Kinan is a trading name of ${esc(o.name)}, a company registered in ${esc(o.registeredIn)} under number ${esc(o.companyNumber)}${o.address ? `, registered office: ${esc(o.address)}` : ''}.` : '',
    LAW: esc(o.registeredIn || o.country), REGISTERED_IN: esc(o.registeredIn || o.country),
    EMAIL: email, CURRENCY: esc(config.currency.toUpperCase()), COMMISSION: esc(config.defaultCommissionPct), PROFIT_COMMISSION: esc(config.profitCommissionPct),
    NAV: Object.entries(PAGES).map(([href, [, t]]) => `<a class="sitelink" href="${href}"${href === menu ? ' aria-current="page"' : ''}>${t}</a>`).join(''),
    FOOTER: footer()
  };
  const fill = (s) => s.replace(/\{\{(\w+)\}\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
  const text = contents(fill(fs.readFileSync(path.join(DIR, page[0]), 'utf8')), Boolean(ar));
  vars.BODY = text.body; vars.TOC = text.toc;
  return fill(fs.readFileSync(path.join(DIR, '_shell.html'), 'utf8'));
}

module.exports = { render, has, footer, PAGES, UPDATED };
