// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * The English phrases of the Kinan pages, in groups (one dictionary per group and language, see ./uilang):
 *   shop    public/assets/i18n.js: the shop and everything the other pages share
 *   seller, ship, staff, admin    what only those pages use (their own i18n-*.js)
 *   pages   the pages that do not load i18n.js: introduction, partners, carriers, Reels, delete account, ERP
 * They are read from the files that already hold them: the Arabic dictionaries, the English / Arabic pairs written in the
 * page scripts, and the text of the English pages. Team guides and legal texts are left out: they are not translated here.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const PUBLIC = path.join(__dirname, '../../public');
const read = (f) => fs.readFileSync(path.join(PUBLIC, f), 'utf8');
const assets = (re) => fs.readdirSync(path.join(PUBLIC, 'assets')).filter((f) => re.test(f)).sort().map((f) => `assets/${f}`);

const ARABIC = /[\u0600-\u06FF]/;
const usable = (k) => Boolean(k) && /[A-Za-z]/.test(k) && !ARABIC.test(k) && k.length <= 600;

/** The phrases of i18n.js with the dictionaries of `files` added to it. */
function dictionary(...files) {
  const noop = () => {};
  const el = { setAttribute: noop, getAttribute: () => null };
  const sandbox = { navigator: { language: 'en', languages: ['en'] }, localStorage: { getItem: () => 'en', setItem: noop, removeItem: noop }, document: { documentElement: el, readyState: 'loading', addEventListener: noop, body: null, title: '' }, location: { reload: noop }, confirm: () => false, fetch: () => Promise.reject(new Error('no')), console };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  for (const f of ['i18n.js', ...files]) vm.runInContext(read(`assets/${f}`), sandbox, { timeout: 2000 });
  const src = sandbox.window.KinanLang._source();
  return [...src.keys, ...src.templates];
}

const STRING = /'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"/y;
const unescape = (s) => s.replace(/\\u([0-9a-fA-F]{4})/g, (m, h) => String.fromCharCode(parseInt(h, 16))).replace(/\\n/g, '\n').replace(/\\(.)/g, '$1');
/**
 * English beside its Arabic in a script: L('Settings', 'الإعدادات'), { Settings: … } dictionaries with quoted keys, and
 * ar ? 'الإعدادات' : 'Settings'. Texts with markup are left out.
 */
function pairs(code) {
  const out = [];
  const at = (i) => { STRING.lastIndex = i; const m = STRING.exec(code); return m && { text: unescape(m[1] ?? m[2]), end: STRING.lastIndex }; };
  for (const m of code.matchAll(/['"]/g)) {
    const a = at(m.index); if (!a) continue;
    const sep = /^\s*([,:])\s*(?=['"])/.exec(code.slice(a.end, a.end + 40)); if (!sep) continue;
    const b = at(a.end + sep[0].length); if (!b) continue;
    if (usable(a.text) && ARABIC.test(b.text)) out.push(a.text);
    else if (sep[1] === ':' && ARABIC.test(a.text) && usable(b.text)) out.push(b.text);
  }
  for (const m of code.matchAll(/[{,\s]([A-Z][a-z]+): '([^'\n]*)'/g)) if (ARABIC.test(m[2])) out.push(m[1]); // Language: 'اللغة'
  return out.map((k) => k.trim()).filter((k) => k.length > 1 && !/[<>]|^[a-z]+(-[a-z]+)+$/.test(k));
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: '\u00a0', copy: '©', middot: '·', rarr: '→', mdash: '—', ndash: '–', hellip: '…', rsquo: '’' };
const decode = (s) => s.replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(Number(n))).replace(/&([a-z]+);/g, (m, n) => ENTITIES[n] ?? m);
/** The texts a reader sees on an English page: text between tags, and what is written in title, placeholder and aria-label. */
function pageText(html) {
  const body = html.replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style|svg|code|pre|noscript)\b[\s\S]*?<\/\1>/gi, '<x>');
  const out = body.split(/<[^>]*>/);
  for (const m of body.matchAll(/\s(?:title|placeholder|aria-label|data-t)="([^"]*)"/g)) out.push(m[1]);
  return out.map((t) => decode(t).trim()).filter((t) => t.length > 1 && /[A-Za-z]{2}/.test(t) && !/^\S*[_/@]\S*$/.test(t));
}
/** The values of `const EN = { … }` and `en: { … }` tables. */
function tables(html) {
  const out = [];
  for (const m of html.matchAll(/(?:const EN = |\ben: )\{([\s\S]*?)\n/g)) {
    const block = m[0].includes('const EN') ? html.slice(m.index, html.indexOf('\n  };', m.index) > 0 ? Math.min(...['\n  };', '\n};'].map((e) => html.indexOf(e, m.index)).filter((i) => i > 0)) : html.indexOf('\n};', m.index)) : m[0];
    for (const v of block.matchAll(/\w+: ('(?:[^'\\\n]|\\.)*')/g)) out.push(unescape(v[1].slice(1, -1)));
  }
  return out;
}

const PAGES = ['about-en.html', 'about-seller-en.html', 'about-ship-en.html', 'about-reels-en.html', 'delete-account.html', 'reels.html', 'partner-guide.html', 'partners.html', 'carriers.html', 'admin/erp-dashboard.html'];

const BUILD = {
  shop() {
    const extra = [];
    try {
      for (const d of Object.values(require('./sourcing').DEPARTMENTS)) { extra.push(d.en, ...Object.values(d.groups).map((g) => g.en)); }
      extra.push(...require('./shipping').CATEGORIES.map(([, en]) => en), 'Shop by department', 'See all', 'Phone language', 'Automatic');
    } catch { /* optional */ }
    const scripts = [...assets(/^(route-.*|core|common|ui|notifications)\.js$/), 'catalogue.html', 'reset.html', 'download.html'];
    return [...dictionary(), ...extra, ...scripts.flatMap((f) => pairs(read(f)))];
  },
  pages: () => [
    ...PAGES.flatMap((f) => { const html = read(f); return [...pageText(html), ...pairs(html), ...tables(html)]; }),
    ...['reels', 'about-reels', 'main-home', 'about-kinan-account', 'delete-account', 'partner-guide', 'notifications'].flatMap((f) => pairs(read(`assets/${f}.js`)))
  ],
  seller: () => [...dictionary('i18n-seller.js'), ...pairs(read('seller.html'))],
  ship: () => [...dictionary('i18n-ship.js'), ...assets(/^(ship.*|about-kinan-account)\.js$/).flatMap((f) => pairs(read(f)))],
  staff: () => [...dictionary('i18n-staff.js'), ...pairs(read('warehouse.html')), ...pairs(read('warehouse-libya.html'))],
  admin: () => [...dictionary('i18n-staff.js', 'i18n-admin.js'), ...['admin.html', ...assets(/^admin-.*\.js$/)].flatMap((f) => pairs(read(f)))]
};
/** What a page of this group has already loaded; not repeated in its own dictionary. */
const LOADED = { seller: ['shop'], ship: ['shop'], staff: ['shop'], admin: ['shop', 'staff'] };

const cache = new Map();
function of(scope) {
  if (!cache.has(scope)) {
    const have = new Set((LOADED[scope] || []).flatMap(of));
    cache.set(scope, [...new Set(BUILD[scope]())].filter((k) => usable(k) && !have.has(k)));
  }
  return cache.get(scope);
}

module.exports = { SCOPES: Object.keys(BUILD), of, pairs, pageText };
