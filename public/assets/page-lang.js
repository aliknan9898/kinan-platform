// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* French, German, Italian and Spanish for the pages that do not load i18n.js: introduction, partners, carriers, Reels,
   account deletion and ERP. Those pages are written in English and Arabic; a reader of one of these four languages gets
   the English page, and this script replaces its texts with the translations of /i18n/<lang>-pages.json as they appear.
   The language is the one chosen in Settings (localStorage "kinan_lang"), else the first of the phone's languages that
   Kinan has, else English. A text without a translation stays in English. Load it in <head>. */
'use strict';
(function () {
  var LANGS = ['en', 'ar', 'fr', 'de', 'it', 'es'];
  function chosen() {
    try { var v = localStorage.getItem('kinan_lang'); if (LANGS.indexOf(v) >= 0) return v; } catch (e) { /* private mode */ }
    var list = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ''];
    for (var i = 0; i < list.length; i++) { var c = String(list[i] || '').slice(0, 2).toLowerCase(); if (LANGS.indexOf(c) >= 0) return c; }
    return 'en';
  }
  var lang = chosen(); var root = document.documentElement;
  var DICT = {}; var NUMBERED = [];
  var WS = /^(\s*)([\s\S]*?)(\s*)$/;
  function use(dict) {
    DICT = dict; NUMBERED = [];
    // "Show all {0} carriers": the blank stands for a number only, so names and titles are never touched
    for (var k in dict) if (k.indexOf('{0}') >= 0) NUMBERED.push([new RegExp('^' + k.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{\d+\}/g, '([\\d.,]+)') + '$'), dict[k]]);
  }
  function t(text) {
    var m = WS.exec(String(text)); var core = m[2]; if (!core || !/[A-Za-z]/.test(core)) return text;
    var out = Object.prototype.hasOwnProperty.call(DICT, core) ? DICT[core] : undefined;
    for (var i = 0; out === undefined && i < NUMBERED.length; i++) {
      var n = NUMBERED[i][0].exec(core);
      if (n) out = NUMBERED[i][1].replace(/\{(\d+)\}/g, function (x, k) { return n[Number(k) + 1] || ''; });
    }
    return out === undefined ? text : m[1] + out + m[3];
  }
  window.KinanPageLang = { language: lang, t: t };
  if (lang === 'en' || lang === 'ar') return;

  var SKIP = { SCRIPT: 1, STYLE: 1, CODE: 1, PRE: 1, svg: 1 };
  var ATTRS = ['placeholder', 'aria-label', 'title'];
  function walk(node) {
    if (node.nodeType === 3) { var v = t(node.nodeValue); if (v !== node.nodeValue) node.nodeValue = v; return; }
    if (node.nodeType !== 1 || SKIP[node.nodeName] || node.closest('[data-no-tr]')) return;
    for (var a = 0; a < ATTRS.length; a++) { var old = node.getAttribute(ATTRS[a]); if (old) { var now = t(old); if (now !== old) node.setAttribute(ATTRS[a], now); } }
    if (node.nodeName === 'TEXTAREA') return;
    for (var c = node.firstChild; c; c = c.nextSibling) walk(c);
  }
  function all() { if (document.body && root.lang !== 'ar') { root.lang = lang; document.title = t(document.title); walk(document.body); } }
  var KEY = 'kinan_i18n_' + lang + '-pages'; var version = null;
  try { var kept = JSON.parse(localStorage.getItem(KEY) || 'null'); if (kept && kept.dict) { use(kept.dict); version = kept.v; } } catch (e) { /* ignore */ }
  fetch('/i18n/' + lang + '-pages.json', { credentials: 'omit' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
    if (!d || !d.dict || d.v === version) return;
    use(d.dict); all();
    try { localStorage.setItem(KEY, JSON.stringify({ v: d.v, dict: d.dict })); } catch (e) { /* full */ }
  }).catch(function () { /* the page stays in English */ });
  function start() {
    all();
    // these pages set lang="en" again when they redraw their English texts
    new MutationObserver(function () { if (root.lang === 'en') root.lang = lang; }).observe(root, { attributes: true, attributeFilter: ['lang'] });
    new MutationObserver(function (list) {
      list.forEach(function (m) {
        if (m.type === 'characterData') { if (!(m.target.parentElement && m.target.parentElement.closest('[data-no-tr], script, style, code, pre'))) walk(m.target); } else m.addedNodes.forEach(function (n) { if (n.nodeType === 1 || !(m.target.closest && m.target.closest('[data-no-tr], script, style, code, pre'))) walk(n); });
      });
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
