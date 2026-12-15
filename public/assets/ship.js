// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* Kinan Ship: shipment form → POST /api/ship/quotes → offers sorted by price or speed.
   Text is written in English and shown in Arabic through i18n.js + i18n-ship.js. */
'use strict';
(function () {
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const form = $('#form');
  const ar = KinanLang.lang === 'ar';
  let result = null; let sort = 'price'; let chosen = null; let maxParcels = 10; let run = 0;

  $('#tools').innerHTML = KinanLang.button('btn ghost sm') + KinanTheme.button('btn ghost sm');

  async function api(path, body) {
    const r = await fetch(path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : undefined);
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(j.error || 'Something went wrong. Try again.'), { details: j.details });
    return j;
  }

  // ---------- parcels ----------
  const FIELDS = [['weight_kg', 'Weight (kg)', 70], ['length_cm', 'Length (cm)', 270], ['width_cm', 'Width (cm)', 270], ['height_cm', 'Height (cm)', 270]];
  const dimensions = el => [...el.querySelectorAll('[data-f]')].slice(1);
  function refreshSizes(el) {
    const select = $('.sizes', el);
    select.replaceChildren(new Option('Choose dimensions', ''));
    $('.forgetSize', el).disabled = true;
    try {
      for (const size of readSizes(localStorage)) select.add(new Option(size.join(' × ') + ' cm', JSON.stringify(size)));
    } catch { $('.sizeMessage', el).textContent = 'Device storage unavailable'; }
  }
  function setupSizes(el) {
    refreshSizes(el);
    const select = $('.sizes', el);
    const msg = $('.sizeMessage', el);
    const remove = $('.forgetSize', el);
    select.onchange = () => {
      remove.disabled = !select.value;
      msg.textContent = '';
      if (!select.value) return;
      const size = JSON.parse(select.value);
      dimensions(el).forEach((input, i) => { input.value = size[i]; clearError(input); });
      reset();
    };
    for (const input of dimensions(el)) input.addEventListener('input', () => {
      select.value = ''; remove.disabled = true; msg.textContent = '';
    });
    function update(deleting) {
      const size = dimensions(el).map(input => input.valueAsNumber);
      if (!deleting && !validSize(size)) { msg.textContent = 'Check all three dimensions'; return; }
      try {
        const key = deleting ? select.value : JSON.stringify(size);
        const rows = readSizes(localStorage).filter(row => JSON.stringify(row) !== key);
        if (!deleting) {
          if (rows.length >= 10) { msg.textContent = 'Delete a size before saving more'; return; }
          rows.unshift(size);
        }
        localStorage.setItem('kinan_ship_sizes', JSON.stringify(rows));
        document.querySelectorAll('.parcel').forEach(refreshSizes);
        if (!deleting) { select.value = key; remove.disabled = false; }
        msg.textContent = deleting ? 'Size deleted' : 'Size saved';
      } catch { msg.textContent = 'Device storage unavailable'; }
    }
    $('.saveSize', el).onclick = () => update(false);
    remove.onclick = () => update(true);
  }
  function addParcel() {
    const el = document.createElement('fieldset');
    el.className = 'parcel';
    el.innerHTML = `<legend class="title"></legend><div class="two">${FIELDS.map(([name, label, max]) => `<label class="field">${label}<input data-f="${name}" type="number" inputmode="decimal" min="0.1" max="${max}" step="any"></label>`).join('')}</div><button type="button" class="btn ghost sm remove">Remove this parcel</button>`;
    el.insertAdjacentHTML('beforeend', `<label class="field">Saved sizes on this device<select class="sizes"></select></label>
      <div class="row"><button type="button" class="btn ghost sm saveSize">Save dimensions</button>
      <button type="button" class="btn ghost sm forgetSize" disabled>Delete saved size</button></div>
      <span class="sizeMessage small" role="status"></span>`);
    $('#parcels').append(el);
    setupSizes(el);
    number();
    return el;
  }
  function number() {
    const all = [...$('#parcels').children];
    all.forEach((el, i) => {
      $('.title', el).textContent = `Parcel ${i + 1}`;
      $('.remove', el).hidden = all.length === 1;
      el.querySelectorAll('[data-f]').forEach((x) => { x.name = `parcels.${i}.${x.dataset.f}`; });
    });
    $('#add').hidden = all.length >= maxParcels;
  }

  // ---------- errors ----------
  function clearError(input) {
    input.removeAttribute('aria-invalid'); input.removeAttribute('aria-describedby');
    input.closest('label')?.querySelector('.msg')?.remove();
  }
  function showErrors(details) {
    form.querySelectorAll('[name]').forEach(clearError);
    let first = null;
    for (const input of form.querySelectorAll('[name]')) {
      const message = details[input.name];
      if (!message) continue;
      const m = document.createElement('span');
      m.className = 'msg'; m.id = `err-${input.name.replace(/\./g, '-')}`; m.textContent = message;
      input.closest('label').append(m);
      input.setAttribute('aria-invalid', 'true'); input.setAttribute('aria-describedby', m.id);
      first = first || input;
    }
    $('#formError').textContent = details.parcels || (first ? '' : 'Check the shipment details');
    if (first) first.focus();
  }

  // ---------- results ----------
  /** Old offers must not stay on screen next to changed shipment details. */
  let expiryTimer;
  function reset(message = 'Fill in the shipment to see prices and delivery times.') {
    clearTimeout(expiryTimer);
    $('#filters').hidden = $('#matches').hidden = true;
    $('#expiry').hidden = true;
    run += 1; result = null; chosen = null;
    $('#status').textContent = message;
    $('#offers').textContent = ''; $('#sort').hidden = true; $('#customs').hidden = true;
  }
  const money = (minor, currency) => new Intl.NumberFormat('en-GB', { style: 'currency', currency }).format(minor / 100);
  let sandbox = false;
  const days = (o) => sandbox ? (ar ? 'الأيام المقدرة' : 'Estimated days') + ' ' + o.days_min + '–' + o.days_max : (o.days_min === o.days_max ? (o.days_min === 1 ? '1 working day' : `${o.days_min} working days`) : `${o.days_min}–${o.days_max} working days`);
  function draw() {
    const daysInput = $('#maxDays');
    const visible = filterOffers(result.options, $('#mode').value, daysInput.value);
    $('#matches').hidden = !result.options.length || visible.length > 0;
    $('#sort').hidden = visible.length < 2;
    if (!visible.some(o => o.id === chosen)) chosen = null;
    const list = visible.sort(sort === 'price'
      ? (a, b) => a.price_minor - b.price_minor || a.days_max - b.days_max
      : (a, b) => a.days_max - b.days_max || a.days_min - b.days_min || a.price_minor - b.price_minor);
    document.querySelectorAll('[data-sort]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.sort === sort)));
    $('#offers').innerHTML = list.map((o) => `<article class="offer${o.id === chosen ? ' on' : ''}">
      <div class="offertop"><div><h3>${esc(o.carrier)}</h3><p class="muted">${esc(o.service)}</p></div><span class="price" dir="ltr" data-no-tr>${esc(money(o.price_minor, result.currency))}</span></div>
      <div class="offerend"><div><p class="days">${days(o)}</p><p class="muted">${o.pickup ? 'Collected from the sender' : 'Drop off at a collection point'}</p></div>
        <div class="row">${o.cheapest ? '<span class="pill ok">Lowest price</span>' : ''}${o.fastest ? '<span class="pill">Fastest delivery</span>' : ''}</div></div>
      <button type="button" class="btn ${o.id === chosen ? '' : 'ghost'}" data-pick="${esc(o.id)}" aria-pressed="${o.id === chosen}">${o.id === chosen ? 'Chosen' : 'Choose this offer'}</button>
      ${o.id === chosen ? '<p class="small" role="status">Booking and payment are not open yet. Nothing has been ordered.</p>' : ''}</article>`).join('');
  }

  // ---------- events ----------
  form.addEventListener('input', (e) => { if (e.target.name) clearError(e.target); $('#formError').textContent = ''; if (result || run) reset(); });
  $('#add').onclick = () => { addParcel().querySelector('input').focus(); reset(); };
  $('#parcels').onclick = (e) => {
    const b = e.target.closest('.remove'); if (!b) return;
    b.closest('.parcel').remove(); number(); reset(); $('#add').focus();
  };
  $('#swap').onclick = () => {
    for (const k of ['country', 'city', 'postal_code']) {
      const a = form.elements[`from.${k}`]; const b = form.elements[`to.${k}`];
      [a.value, b.value] = [b.value, a.value]; clearError(a); clearError(b);
    }
    reset();
  };
  $('#filters').oninput = () => { if (result) draw(); };
  $('#clearFilters').onclick = () => {
    $('#mode').value = 'any';
    $('#maxDays').value = '';
    if (result) draw();
  };
  $('#sort').onclick = (e) => { const b = e.target.closest('[data-sort]'); if (b && result) { sort = b.dataset.sort; draw(); } };
  $('#offers').onclick = (e) => {
    const b = e.target.closest('[data-pick]'); if (!b) return;
    chosen = b.dataset.pick; draw();
    [...document.querySelectorAll('[data-pick]')].find((x) => x.dataset.pick === chosen)?.focus();
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    const place = (k) => Object.fromEntries(['country', 'city', 'postal_code'].map((f) => [f, form.elements[`${k}.${f}`].value]));
    const parcels = [...document.querySelectorAll('.parcel')].map((el) => Object.fromEntries([...el.querySelectorAll('[data-f]')].map((x) => [x.dataset.f, x.value])));
    const amount = form.elements['goods.value_minor'].value.trim().replace(/[٠-٩]/g, c => c.charCodeAt(0) - 1632);
    const match = /^(\d+)(?:[.,٫](\d{1,2}))?$/.exec(amount);
    const goods = {
      description: form.elements['goods.description'].value,
      category: form.elements['goods.category'].value,
      value_minor: match ? Number(match[1] + (match[2] || '').padEnd(2, '0')) : null
    };
    const body = { goods, from: place('from'), to: place('to'), parcels };
    reset('Comparing prices…');
    const mine = run; const go = $('#go');
    go.disabled = true;
    try {
      const out = await api('/api/ship/quotes', body);
      if (mine !== run) return; // the shipment was changed while we were asking
      showErrors({}); $('#formError').textContent = '';
      result = out; sort = 'price';
      const n = out.options.length;
      if (n) {
        const first = out.options[0];
        const time = $('#expiry time');
        const end = new Date(first.expires_at);
        time.dateTime = end.toISOString();
        time.textContent = end.toLocaleTimeString(ar ? 'ar' : 'en-GB');
        $('#expiry').hidden = false;
        expiryTimer = setTimeout(() => reset('Prices expired. Compare again.'), first.expires_at - first.issued_at);
      }
      $('#status').textContent = !n ? 'No offers are available for this shipment.'
        : `${n === 1 ? '1 offer' : `${n} offers`} · charged weight ${out.chargeable_kg} kg`;
      $('#filters').hidden = !n; $('#customs').hidden = !n || !out.customs_expected;
      draw();
      $('#resultsTitle').focus({ preventScroll: true });
      $('#results').scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    } catch (err) {
      if (mine !== run) return;
      reset();
      if (err.details) showErrors(err.details); else $('#formError').textContent = err.message === 'Failed to fetch' ? 'No connection. Check the internet and try again.' : err.message;
    } finally { go.disabled = false; }
  };

  // ---------- start ----------
  addParcel();
  api('/api/ship/config').then((c) => {
    sandbox = c.sandbox;
    if (sandbox) $('#dayLabel').textContent = 'Maximum estimated days';
    $('#sandbox').hidden = !c.sandbox;
    $('#demo').hidden = !c.demo;
    maxParcels = c.limits.parcels; number();
    const opts = c.countries.map(([code, en, arName]) => [code, ar ? arName : en]).sort((a, b) => a[1].localeCompare(b[1], KinanLang.lang));
    const html = opts.map(([code, name]) => `<option value="${esc(code)}" data-no-tr>${esc(name)}</option>`).join('');
    const q = new URLSearchParams(location.search);
    for (const [k, fallback] of [['from', 'GB'], ['to', 'MT']]) {
      const s = form.elements[`${k}.country`]; s.innerHTML = html;
      const want = String(q.get(k) || '').toUpperCase();
      s.value = opts.some(([code]) => code === want) ? want : fallback;
    }
  }).catch((err) => { $('#formError').textContent = err.message === 'Failed to fetch' ? 'No connection. Check the internet and try again.' : err.message; });
})();
