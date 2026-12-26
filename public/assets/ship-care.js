// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* Kinan Ship: the signed-in customer's parcels in our storage, and the paid services on them (photo inspection, combining).
   Prices, weights and states come from the server. Text is English, shown in Arabic through i18n.js + i18n-ship.js. */
'use strict';
(function () {
  const box = document.querySelector('#storage'); const body = document.querySelector('#storageBody');
  if (new URLSearchParams(location.search).get('booking')) return; // the page shows one booking
  const t = (s) => KinanLang.t(s);
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (minor) => new Intl.NumberFormat(KinanLang.lang === 'ar' ? 'ar-u-nu-latn' : 'en-GB', { style: 'currency', currency: 'EUR' }).format(minor / 100);
  const URL_ = '/api/ship/services';
  const WAITING = { booked: 'Booked with Kinan Ship', service: 'A service is in progress', warehouse: 'Write to support', measure: 'The warehouse has to measure it first', repack: 'The warehouse is repacking it' };
  const TONE = { review: 'warn', problem: 'bad', attention: 'bad', done: 'ok', refunded: 'ok' };
  let parcels = []; let care = null; const picked = new Set();

  async function api(path, data) {
    const r = await fetch(path, data ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) } : undefined);
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(j.error || 'Something went wrong. Try again.'), { status: r.status });
    return j;
  }
  const say = (m) => { const e = body.querySelector('[data-err]'); if (e) e.textContent = t(m === 'Failed to fetch' ? 'No connection. Check the internet and try again.' : m); };
  const free = (p) => p.waiting !== 'booked' && p.waiting !== 'service' && p.waiting !== 'warehouse';
  const priceText = (minor) => (minor === 0 ? t('Free') : money(minor));

  function jobCard(j) {
    const id = esc(j.id);
    return `<li class="carejob" data-job="${id}"><div class="offertop"><div><b>${esc(j.service_label)}</b> <span class="muted small" dir="ltr" data-no-tr>${esc(j.ref)}</span><p class="muted small" dir="ltr" data-no-tr>${esc(j.parcels.join(', '))}</p></div><span class="pill ${TONE[j.status] || ''}">${esc(j.status_label)}</span></div>
      ${j.photos ? `<div class="carephotos">${Array.from({ length: j.photos }, (_, n) => { const src = `${URL_}/${id}/photos/${n}?r=${j.revision}`; return `<a href="${src}" target="_blank" rel="noopener"><img src="${src}" alt="${esc(t('Inspection photo'))} ${n + 1}" loading="lazy"></a>`; }).join('')}</div>` : ''}
      ${j.status === 'review' ? `<form data-decide="${id}" data-revision="${j.revision}"><div class="row"><button class="btn" type="submit" value="ok">It looks right</button><button class="btn ghost" type="button" data-wrong>Something is wrong</button></div>
        <div data-why hidden><label class="field">What is wrong?<textarea name="note" maxlength="500" rows="3"></textarea></label><button class="btn" type="submit" value="problem">Send to our team</button></div></form>` : ''}
      ${j.problem ? `<p class="small" dir="auto" data-no-tr>${esc(j.problem)}</p>` : ''}
      ${j.cancel_requested ? '<p class="nextstep small">You asked to cancel. Our team cancels it and refunds you.</p>' : ''}
      <div class="row">${j.pay_url ? `<a class="btn" href="${esc(j.pay_url)}"><span>Pay now</span> <span dir="ltr" data-no-tr>${esc(money(j.price_minor))}</span></a>` : ''}${j.demo_payment ? `<button class="btn" type="button" data-demo="${id}">Pay (test, no money)</button>` : ''}${j.can_cancel ? `<button class="btn ghost sm" type="button" data-cancel="${id}">Cancel this service</button>` : ''}</div></li>`;
  }

  function draw() {
    const { prices } = care; const chosen = parcels.filter((p) => picked.has(p.id));
    const services = [['inspection', 'Photo inspection', 'We open one parcel, check it and send you photos.'], ['combine', 'Combine into one box', 'We put 2 or more parcels in one box, so you pay shipping once.']].filter(([k]) => prices[k] !== null);
    body.innerHTML = `${care.repacked ? '<p class="nextstep small">We repack every parcel in KINAN packaging before it leaves.</p>' : ''}
      <ul class="carelist">${parcels.map((p) => `<li><label class="check"><input type="checkbox" data-parcel="${esc(p.id)}"${picked.has(p.id) ? ' checked' : ''}${services.length && free(p) ? '' : ' disabled'}><span><b dir="ltr" data-no-tr>${esc(p.tracking)}</b> <span class="muted small" data-no-tr>${esc([p.warehouse, p.weight_g && `${p.weight_g / 1000} kg`].filter(Boolean).join(' · '))}</span><br><span class="small">${p.can_ship ? 'Ready to send' : esc(WAITING[p.waiting] || '')}</span></span></label></li>`).join('')}</ul>
      ${services.length && parcels.length ? `<div class="careservices">${services.map(([k, name, what]) => {
        const fits = k === 'inspection' ? chosen.length === 1 : chosen.length > 1; const n = k === 'inspection' ? 1 : chosen.length;
        return `<div class="offer"><div><h3>${name}</h3><p class="small">${what}</p><p class="muted small"><span dir="ltr" data-no-tr>${esc(priceText(prices[k]))}</span> <span>per parcel</span></p></div>
          <button class="btn" type="button" data-ask="${k}" data-price="${fits ? prices[k] * n : ''}"${fits ? '' : ' disabled'}>${fits ? `<span>Continue</span> · <span dir="ltr" data-no-tr>${esc(priceText(prices[k] * n))}</span>` : k === 'inspection' ? 'Choose one parcel' : 'Choose 2 or more parcels'}</button></div>`; }).join('')}
        <label class="field">Note for the warehouse (optional)<input data-note maxlength="300" autocomplete="off"></label></div>` : ''}
      <p class="error" role="alert" data-err></p>
      ${care.jobs.length ? `<h3>Your services</h3><ul class="carelist">${care.jobs.map(jobCard).join('')}</ul>` : ''}`;
  }
  async function load() {
    const [p, c] = await Promise.all([api('/api/ship/parcels'), api(URL_)]);
    parcels = p.parcels; care = c;
    for (const id of picked) if (!parcels.some((x) => x.id === id && free(x))) picked.delete(id);
    box.hidden = !parcels.length && !care.jobs.length; if (!box.hidden) draw();
  }
  /** Runs one action, shows the stored state again, then any error. */
  async function act(el, fn) {
    if (el) el.disabled = true; let failed = null;
    try { await fn(); } catch (e) { failed = e; }
    try { await load(); } catch (e) { failed = failed || e; if (el) el.disabled = false; }
    if (failed) say(failed.message);
  }
  body.addEventListener('change', (e) => { const id = e.target.dataset.parcel; if (!id) return; const note = body.querySelector('[data-note]')?.value; if (e.target.checked) picked.add(id); else picked.delete(id); draw(); const n = body.querySelector('[data-note]'); if (n && note) n.value = note; [...body.querySelectorAll('[data-parcel]')].find((x) => x.dataset.parcel === id)?.focus(); });
  body.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.ask) act(b, async () => {
      const j = await api(URL_, { service: b.dataset.ask, parcel_ids: [...picked], price_minor: Number(b.dataset.price), note: body.querySelector('[data-note]').value });
      picked.clear(); if (j.pay_url) location.href = j.pay_url;
    });
    else if (b.dataset.demo) act(b, () => api(`${URL_}/${b.dataset.demo}/demo-pay`, {}));
    else if (b.dataset.cancel) { if (confirm(t('Cancel this service?'))) act(b, () => api(`${URL_}/${b.dataset.cancel}/cancel`, {})); }
    else if (b.dataset.wrong !== undefined) { const why = b.closest('form').querySelector('[data-why]'); why.hidden = false; why.querySelector('textarea').focus(); }
  });
  body.addEventListener('submit', (e) => {
    e.preventDefault(); const f = e.target; const ok = e.submitter?.value !== 'problem';
    act(e.submitter, () => api(`${URL_}/${f.dataset.decide}/decision`, { ok, revision: Number(f.dataset.revision), note: f.elements.note.value }));
  });

  (async () => {
    const back = new URLSearchParams(location.search).get('service');
    if (back && /^pjb_[\w-]+$/.test(back)) { history.replaceState(null, '', '/ship#storage'); await api(`${URL_}/${back}`).catch(() => {}); } // asks Stripe whether it was paid
    await load();
    if (back && !box.hidden) box.scrollIntoView({ block: 'start' });
  })().catch(() => {}); // signed out, or Kinan Ship is closed: the section stays hidden
})();
