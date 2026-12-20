// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* KINAN Reels on the main page: live, in-stock products from the same feed as /reels.
   The section stays hidden when Reels is paused or empty, so the page never shows a blank shelf. */
(function () {
  'use strict';
  var band = document.getElementById('reels');
  var rail = document.getElementById('reels-rail');
  if (!band || !rail || !window.fetch) return;
  var ar = (document.documentElement.lang || '').slice(0, 2) === 'ar';
  var price = function (n, cur) {
    try {
      return Number(n || 0).toLocaleString(ar ? 'ar-u-nu-latn' : 'en-GB', { style: 'currency', currency: String(cur || 'USD').toUpperCase() }).replace(/[\u200e\u200f\u061c]/g, '');
    } catch (e) { return Number(n || 0).toFixed(2) + ' ' + String(cur || 'USD').toUpperCase(); }
  };
  var el = function (tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  var PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M8 5.5v13l11-6.5z"/></svg>';
  fetch('/api/reels/feed?limit=12', { credentials: 'same-origin', headers: { Accept: 'application/json' } })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (d) {
      var items = d && d.enabled !== false && Array.isArray(d.items) ? d.items : [];
      if (!items.length) return;
      items.forEach(function (it) {
        var p = it.product || {}; var img = (p.images || [])[0]; var name = (ar && p.title_ar) || p.title || '';
        var a = el('a', 'reel-card'); a.href = '/reels?r=' + encodeURIComponent(p.id); a.setAttribute('aria-label', name);
        if (img) { var i = new Image(); i.src = img; i.alt = ''; i.loading = 'lazy'; i.decoding = 'async'; a.appendChild(i); }
        var play = el('span', 'reel-play'); play.innerHTML = PLAY; a.appendChild(play);
        if (p.deal && p.deal.pct) a.appendChild(el('span', 'reel-deal', '−' + p.deal.pct + '%'));
        var info = el('span', 'reel-info');
        var t = el('span', 'reel-title', name); t.dir = 'auto'; info.appendChild(t);
        var pr = el('bdi', 'reel-price', price(p.min_price, p.currency)); pr.dir = 'ltr'; info.appendChild(pr);
        a.appendChild(info); rail.appendChild(a);
      });
      band.hidden = false;
    })
    .catch(function () { /* optional section: the page works without it */ });
})();
