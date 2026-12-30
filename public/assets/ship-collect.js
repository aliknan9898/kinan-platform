// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* Kinan Ship: collect parcels in a KINAN warehouse and send them in one box (src/services/collect.js). Prices, states and dates come
   from the server. Text is English, shown in Arabic through i18n.js + i18n-ship.js. */
'use strict';
(function () {
  const box = document.querySelector('#collect'); const body = document.querySelector('#collectBody');
  if (!box || new URLSearchParams(location.search).get('booking')) return; // the page shows one booking
  const t = (s) => KinanLang.t(s); const ar = () => KinanLang.lang === 'ar'; const URL_ = '/api/ship/collect';
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const raw = (v) => `<bdi data-no-tr>${esc(v)}</bdi>`;
  const money = (minor) => new Intl.NumberFormat(ar() ? 'ar-u-nu-latn' : 'en-GB', { style: 'currency', currency: 'EUR' }).format(minor / 100);
  const date = (v, tz) => new Date(v).toLocaleDateString(ar() ? 'ar-EG-u-nu-latn' : 'en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: tz });
  const WHY = { complete: 'Everything you were waiting for has arrived.', waited: 'The longest wait you chose is over.', storage: 'Your free storage is ending or has ended.', full: 'The box is full.' };
  const country = (d, code) => { const c = d.countries.find(([x]) => x === code); return c ? (ar() ? c[2] : c[1]) : code; };
  async function api(path, data) {
    const r = await fetch(path, data ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) } : undefined);
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Something went wrong. Try again.'); return j;
  }
  const say = (m) => { const e = body.querySelector('[data-err]'); if (e) e.textContent = t(m === 'Failed to fetch' ? 'No connection. Check the internet and try again.' : m); };

  function card(d, p) {
    const a = p.advice; const steps = ['collecting', 'combining', 'boxed', 'shipped', 'delivered']; const at = steps.indexOf({ ready: 'combining', booked: 'shipped' }[p.status] || p.status);
    return `<li class="carejob" data-plan="${esc(p.id)}"><div class="offertop"><div><b>${raw(p.warehouse)}</b> → ${raw(country(d, p.to_country))}</div><span class="pill${p.status === 'ready' || p.status === 'boxed' ? ' warn' : p.status === 'delivered' ? ' ok' : ''}">${p.status_label}</span></div>
      <progress max="4" value="${Math.max(0, at)}" aria-label="${esc(t('Progress'))}" style="width:100%"></progress>
      <p class="small"><span>Parcels here:</span> ${raw(p.expected && p.status === 'collecting' ? `${p.arrived} / ${p.expected}` : p.arrived)}${p.coming ? ` · <span>On the way:</span> ${raw(p.coming)}` : ''}${p.weight_g ? ` · ${raw(`${(p.weight_g / 1000).toFixed(2)} kg`)}` : ''}</p>
      ${p.status === 'ready' && WHY[p.reason] ? `<p class="small">${WHY[p.reason]}</p>` : ''}
      ${p.free_until > Date.now() ? `<p class="muted small"><span>Free storage until:</span> ${raw(date(p.free_until))}</p>` : ''}
      ${a ? `<div class="nextstep small"><p><span>Best line now:</span> ${raw(`${a.carrier} · ${a.service}`)} · ${raw(money(a.together_minor))}</p>${a.saving_minor ? `<p><b>In one box you save about</b> ${raw(money(a.saving_minor))}</p>` : ''}<p class="muted"><span>Leaves:</span> ${raw(date(`${a.departs_on}T12:00:00Z`, 'UTC'))} · <span>Estimate for shipping only. You see the exact price before you pay.</span></p></div>` : ''}
      <div class="row">${p.status === 'ready' && p.combine_minor !== null ? `<button class="btn" type="button" data-confirm="${p.combine_minor}"><span>Pack them in one box</span> · ${raw(p.combine_minor ? money(p.combine_minor) : t('Free'))}</button>` : ''}
        ${p.status === 'boxed' && p.box_id ? `<a class="btn" href="/ship?parcel=${encodeURIComponent(p.box_id)}">Choose a shipping line</a>` : ''}
        ${['collecting', 'ready'].includes(p.status) ? '<button class="btn ghost" type="button" data-stop>Stop collecting</button>' : ''}</div></li>`;
  }
  function draw(d) {
    const used = new Set(d.plans.filter((p) => ['collecting', 'ready'].includes(p.status)).map((p) => p.warehouse)); const free = d.warehouses.filter((w) => !used.has(w.name));
    box.hidden = !d.plans.length && !free.length; if (box.hidden) return;
    body.innerHTML = `<p class="small">Buy from several shops in China and send everything to one warehouse. We wait for your parcels, put them in one box and show you the best line.</p>
      ${d.plans.length ? `<ul class="carelist">${d.plans.map((p) => card(d, p)).join('')}</ul>` : ''}
      ${free.length ? `<form><div class="two"><label class="field">Warehouse<select name="warehouse_key">${free.map((w) => `<option value="${esc(w.key)}" data-no-tr>${esc(w.name)}</option>`).join('')}</select></label>
        <label class="field">Deliver to<select name="to_country" required><option value="">Choose a country</option>${d.countries.map(([c]) => `<option value="${esc(c)}" data-no-tr>${esc(country(d, c))}</option>`).join('')}</select></label>
        <label class="field">How many parcels? (optional)<input name="expected" type="number" inputmode="numeric" min="2" max="${d.max_parcels}"></label>
        <label class="field">Longest wait in days<input name="wait_days" type="number" inputmode="numeric" min="1" max="${Math.min(90, d.free_days)}" value="${d.wait_days}" required></label></div><button class="btn" type="submit">Start collecting</button></form>` : ''}
      <p class="error" role="alert" data-err></p>`;
  }
  const load = async () => draw(await api(URL_));
  /** Runs one action, shows the stored state again, then any error. */
  async function act(el, fn) { el.disabled = true; let failed = null; try { await fn(); } catch (e) { failed = e; } try { await load(); } catch (e) { failed = failed || e; el.disabled = false; } if (failed) say(failed.message); }
  body.addEventListener('submit', (e) => { e.preventDefault(); const f = e.target; act(f.querySelector('button'), () => api(URL_, Object.fromEntries(new FormData(f)))); });
  body.addEventListener('click', (e) => {
    const b = e.target.closest('button'); const id = b?.closest('[data-plan]')?.dataset.plan; if (!id) return;
    if (b.dataset.confirm !== undefined) act(b, async () => { const r = await api(`${URL_}/${id}/confirm`, { price_minor: Number(b.dataset.confirm) }); if (r.pay_url) location.href = r.pay_url; else if (r.demo_payment) location.reload(); });
    else if (b.dataset.stop !== undefined && confirm(t('Stop collecting? Your parcels stay in the warehouse.'))) act(b, () => api(`${URL_}/${id}/stop`, {}));
  });
  load().catch(() => {}); // signed out, or Kinan Ship is closed: the section stays hidden
})();
