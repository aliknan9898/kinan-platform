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

  async function api(path, body) {
    const r = await fetch(path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : undefined);
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(j.error || 'Something went wrong. Try again.'), { details: j.details });
    return j;
  }

  // ---------- parcels ----------
  const FIELDS = [['weight_kg', 'Weight (kg)', 70], ['length_cm', 'Length (cm)', 270], ['width_cm', 'Width (cm)', 270], ['height_cm', 'Height (cm)', 270]];
  function addParcel() {
    const el = document.createElement('fieldset');
    el.className = 'parcel';
    el.innerHTML = `<legend class="title"></legend><div class="two">${FIELDS.map(([name, label, max]) => `<label class="field">${label}<input data-f="${name}" type="number" inputmode="decimal" min="0.1" max="${max}" step="any"></label>`).join('')}</div><button type="button" class="btn ghost sm remove">Remove this parcel</button>`;
    $('#parcels').append(el);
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
  const START = 'Fill in the shipment to see prices and delivery times.';
  /** The place of the offers before there are any: how to get them, or that no carrier takes this shipment. */
  function idle(kind) {
    const el = $('#idle'); el.hidden = !kind; el.className = `panel ${kind}`;
    el.innerHTML = !kind ? '' : kind === 'start' ? KinanUI.renderEmpty({ art: 'scale', title: 'Prices appear here', desc: START })
      : KinanUI.renderEmpty({ art: 'search', title: 'No offers for this shipment', desc: 'No carrier offers this shipment right now. Try smaller or lighter parcels.' });
  }
  function reset(message = START) {
    idle(message === START ? 'start' : '');
    run += 1; result = null; chosen = null;
    $('#status').textContent = message;
    $('#offers').textContent = ''; $('#sort').hidden = true; $('#customs').hidden = true; $('#estimated').hidden = true;
  }
  const money = (minor, currency) => new Intl.NumberFormat('en-GB', { style: 'currency', currency }).format(minor / 100);
  const days = (o) => (o.days_min === o.days_max ? (o.days_min === 1 ? '1 working day' : `${o.days_min} working days`) : `${o.days_min}–${o.days_max} working days`);
  /** Shipping terms, written by the server for each offer (src/ship/terms.js). An offer nobody confirmed comes last and cannot be chosen. */
  const TONE = { DDP: ' ok', DAP: ' warn', EXW: ' warn' };
  const badge = (t) => `<span class="pill terms${t.status === 'confirmed' ? (TONE[t.incoterm] || '') : ' bad'}">${esc(t.label)}</span>`;
  const parts = (title, list) => (list.length ? `<p class="small"><b>${title}</b>: ${list.map((x) => `<span>${esc(x)}</span>`).join(' · ')}</p>` : '');
  const SOURCE = { example: 'Example price', reference: 'Reference price, not live', cached: 'Saved price, not live' }; // a live price needs no label
  const PAYER = { kinan: 'KINAN', receiver: 'The receiver', customer: 'You', none: 'Nothing to pay', unknown: 'Not confirmed' };
  const explain = (t) => `${badge(t)}<p class="small">${esc(t.note)}</p>${parts('Included', t.included_labels)}${parts('Not included', t.excluded_labels)}<p class="small"><b>Who pays import duty and tax</b>: <span>${PAYER[t.duties_payer]}</span></p>`;
  const handover = (o) => (stored ? 'Our warehouse hands the parcel to the carrier' : o.dropoff ? 'You hand the parcel in at the post office in Malta' : o.door_to_door ? 'Door to door: collected from the sender, delivered to the receiver' : 'Collection from the sender is not confirmed');
  const duties = (t, minor, currency) => (t.duties_payer === 'kinan' || t.duties_payer === 'none' ? `<span dir="ltr" data-no-tr>${esc(money(minor, currency))}</span>` : t.status === 'confirmed' ? '<b>Not included</b>' : '<b>Not confirmed</b>');
  function draw() {
    const list = [...result.options].sort((a, b) => b.bookable - a.bookable || (sort === 'value' && b.best_value - a.best_value) || (sort !== 'speed'
      ? a.price_minor - b.price_minor || a.days_max - b.days_max
      : a.days_max - b.days_max || a.days_min - b.days_min || a.price_minor - b.price_minor));
    document.querySelectorAll('[data-sort]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.sort === sort)));
    $('#valueNote').hidden = sort !== 'value';
    $('#offers').innerHTML = list.map((o) => `<article class="offer${o.id === chosen ? ' on' : ''}">
      <div class="offertop"><div><h3>${esc(o.carrier)}</h3><p class="muted">${esc(o.service)}</p></div><span class="price" dir="ltr" data-no-tr>${esc(money(o.price_minor, result.currency))}</span></div>
      ${result.customs_expected ? `<p class="small breakdown"><span>Shipping</span> <span dir="ltr" data-no-tr>${esc(money(o.shipping_minor, result.currency))}</span> · <span>Duties and taxes</span> ${duties(o.terms, o.duties_taxes_minor, result.currency)}</p>` : ''}
      <div class="termsbox">${explain(o.terms)}</div>
      <div class="offerend"><div><p class="days">${days(o)}</p><p class="muted">${handover(o)}</p></div>
        <div class="row">${o.cheapest ? '<span class="pill ok">Lowest price</span>' : ''}${o.fastest ? '<span class="pill">Fastest delivery</span>' : ''}${o.best_value ? '<span class="pill ok">Best value</span>' : ''}${SOURCE[o.price_source] ? `<span class="pill warn">${SOURCE[o.price_source]}</span>` : ''}${o.time_source === 'estimated' ? '<span class="pill">Delivery time estimated by Kinan</span>' : ''}</div></div>
      ${o.receiver_duties_minor ? `<p class="small muted"><span>Duties and taxes the receiver may pay (our estimate):</span> <span dir="ltr" data-no-tr>${esc(money(o.receiver_duties_minor, result.currency))}</span></p>` : ''}
      ${o.bookable ? `<button type="button" class="btn ${o.id === chosen ? '' : 'ghost'}" data-pick="${esc(o.id)}" aria-pressed="${o.id === chosen}">${o.id === chosen ? 'Chosen' : 'Choose this offer'}</button>` : '<button type="button" class="btn ghost" disabled>Cannot be booked yet</button>'}
      </article>`).join('');
    showBooking();
  }

  // ---------- Kinan warehouses ----------
  /** Kinan's warehouses this person may use; choosing one fills the place now and the full address when booking. */
  let warehouses = []; const picked = { from: null, to: null }; const filled = {};
  const whSelect = (k) => $(`[data-wh="${k}"] select`);
  const PLACE = ['country', 'city', 'postal_code'];
  function unpick(k) { picked[k] = null; whSelect(k).value = ''; }
  function drawWarehouses() {
    const usable = warehouses.map((w, i) => [w, i]).filter(([w]) => [...form.elements['to.country'].options].some((o) => o.value === w.country));
    for (const k of ['from', 'to']) {
      const s = whSelect(k); s.closest('label').hidden = !usable.length;
      s.innerHTML = `<option value="">None</option>${usable.map(([w, i]) => `<option value="${i}" data-no-tr>${esc(w.name)}</option>`).join('')}`;
      s.onchange = () => {
        const w = warehouses[s.value === '' ? -1 : Number(s.value)] || null; picked[k] = w;
        for (const f of PLACE) { const el = form.elements[`${k}.${f}`]; if (w) el.value = w[f] || ''; else if (f !== 'country') el.value = ''; clearError(el); }
        reset();
      };
    }
  }
  // ---------- a parcel in our storage ----------
  /** The signed-in customer's parcels at our warehouses. The server takes origin, weight and size from the warehouse's record. */
  let kept = []; let stored = null;
  const WAITING = { booked: 'already booked', measure: 'the warehouse has to measure it first', warehouse: 'write to support', service: 'a service is in progress', repack: 'the warehouse is repacking it' };
  function drawStored(want) {
    const s = $('#stored'); $('#storedField').hidden = !kept.length; if (!kept.length) return;
    s.innerHTML = `<option value="">No, a parcel I have</option>${kept.map((p) => `<option value="${esc(p.id)}" data-no-tr${p.can_ship ? '' : ' disabled'}>${esc([p.tracking, p.warehouse, p.weight_g && `${p.weight_g / 1000} kg`].filter(Boolean).join(' · '))}${p.can_ship ? '' : ` — ${esc(KinanLang.t(WAITING[p.waiting] || ''))}`}</option>`).join('')}`;
    s.onchange = () => {
      stored = kept.find((p) => p.id === s.value && p.can_ship) || null; const on = Boolean(stored);
      unpick('from');
      for (const f of PLACE) { const el = form.elements[`from.${f}`]; el.closest('label').hidden = on; clearError(el); }
      if (on) form.elements['from.country'].value = stored.country;
      form.elements['from.city'].value = on ? stored.city : ''; form.elements['from.postal_code'].value = '';
      for (const el of [$('#parcels'), $('#swap'), $('#parcelsTitle'), $('#senderForm')]) el.hidden = on;
      whSelect('from').closest('label').hidden = on || whSelect('to').closest('label').hidden;
      $('#storedNote').hidden = !on; $('#senderNote').hidden = !on; if (on) $('#add').hidden = true; else number();
      reset();
    };
    if (want && kept.some((p) => p.id === want && p.can_ship)) { s.value = want; s.onchange(); }
  }
  function fillAddress(k, who) {
    const w = picked[k]; if (w === (filled[k] || null)) return; // keep what was typed since
    for (const [f, v] of [['name', w?.recipient], ['phone', w?.phone], ['line1', w?.line1], ['line2', w?.line2]]) { const el = booking.elements[`${who}.${f}`]; el.value = v || ''; clearError(el); }
    filled[k] = w;
  }

  // ---------- booking ----------
  const booking = $('#booking');
  const SAVED = 'kinan_ship_bookings';
  const saved = () => { try { return JSON.parse(localStorage.getItem(SAVED) || '{}'); } catch { return {}; } };
  const remember = (ref, token) => { try { localStorage.setItem(SAVED, JSON.stringify({ ...saved(), [ref]: token })); } catch { /* private mode */ } };
  /** "My bookings": the places and the carrier of each booking, kept beside its link on this device only (no names or addresses). */
  const TRIPS = 'kinan_ship_trips';
  const trips = () => { try { return JSON.parse(localStorage.getItem(TRIPS) || '{}'); } catch { return {}; } };
  const rememberTrip = (b) => { try { localStorage.setItem(TRIPS, JSON.stringify({ ...trips(), [b.ref]: { from: b.from.city, to: b.to.city, carrier: b.carrier } })); } catch { /* private mode */ } };
  function drawMine() {
    const refs = Object.keys(saved()).reverse(); const known = trips();
    $('#mine').hidden = !refs.length; $('#minelink').hidden = !refs.length;
    $('#mineList').innerHTML = refs.map((ref) => { const x = known[ref]; return `<li><a href="/ship?booking=${encodeURIComponent(ref)}"><span><b dir="ltr" data-no-tr>${esc(ref)}</b>${x ? `<small data-no-tr>${esc(x.from)} → ${esc(x.to)}</small><small>${esc(x.carrier)}</small>` : ''}</span><span class="openit">Open</span></a></li>`; }).join('');
  }
  function showBooking() {
    const o = result && result.options.find((x) => x.id === chosen);
    booking.hidden = !o;
    if (!o) return;
    $('#bookingOffer').innerHTML = `<span>${esc(o.carrier)}</span> · <span>${esc(o.service)}</span> · <span dir="ltr" data-no-tr>${esc(money(o.price_minor, result.currency))}</span> · <span>${days(o)}</span>`;
    $('#customsForm').hidden = !o.customs_form; $('#dutiesCheck').hidden = !o.dap; booking.elements.accept_duties.checked = false;
    $('#exwCheck').hidden = o.incoterm !== 'EXW'; booking.elements.accept_exw.checked = false;
    $('#bookingTerms').innerHTML = explain(o.terms); $('#payTerms').innerHTML = `${badge(o.terms)}<p class="small">${esc(o.terms.note)}</p>`;
    for (const k of ['from', 'to']) {
      const pc = form.elements[`${k}.postal_code`].value.trim(); const input = booking.elements[`${k === 'from' ? 'sender' : 'receiver'}.postal_code`];
      if (pc) { input.value = pc; input.readOnly = true; } else input.readOnly = false;
      fillAddress(k, k === 'from' ? 'sender' : 'receiver');
    }
  }
  function bookingErrors(details) {
    booking.querySelectorAll('[name]').forEach(clearError);
    let first = null;
    for (const input of booking.querySelectorAll('[name]')) {
      const message = details[input.name]; if (!message) continue;
      const m = document.createElement('span'); m.className = 'msg'; m.id = `err-${input.name.replace(/\./g, '-')}`; m.textContent = message;
      input.closest('label').append(m); input.setAttribute('aria-invalid', 'true'); input.setAttribute('aria-describedby', m.id);
      first = first || input;
    }
    if (first) first.focus();
  }
  booking.addEventListener('input', (e) => { if (e.target.name) clearError(e.target); $('#bookingError').textContent = ''; });
  booking.onsubmit = async (e) => {
    e.preventDefault();
    const o = result && result.options.find((x) => x.id === chosen); if (!o) return;
    const person = (k) => Object.fromEntries(['name', 'phone', 'email', 'line1', 'line2', 'postal_code'].map((f) => [f, booking.elements[`${k}.${f}`].value]));
    const go = $('#bookGo'); go.disabled = true; $('#bookingError').textContent = '';
    try {
      const b = await api('/api/ship/bookings', { lang: KinanLang.lang === 'ar' ? 'ar' : 'en', quote_id: result.quote_id, option_id: o.id, incoterm: o.incoterm, sender: stored ? undefined : person('sender'), receiver: person('receiver'),
        customs: o.customs_form ? Object.fromEntries(['content_type', 'origin', 'hs_code'].map((f) => [f, booking.elements[`customs.${f}`].value])) : undefined, accept_duties: booking.elements.accept_duties.checked, accept_exw: booking.elements.accept_exw.checked,
        accept_terms: booking.elements.accept_terms.checked, no_prohibited: booking.elements.no_prohibited.checked });
      remember(b.ref, b.token);
      history.replaceState(null, '', `/ship?booking=${encodeURIComponent(b.ref)}`);
      if (b.pay_url) { location.href = b.pay_url; return; }
      openStatus(b.ref, b.token, b);
    } catch (err) {
      if (err.details) bookingErrors(err.details);
      else $('#bookingError').textContent = err.message === 'Failed to fetch' ? 'No connection. Check the internet and try again.' : err.message;
    } finally { go.disabled = false; }
  };

  // ---------- booking status ----------
  /** The status during which each step is under way. */
  const STEPS = [['pending_payment', 'Payment'], ['paid', 'Carrier booking'], ['booked', 'Delivery']];
  /** Everything about the booking as text to copy: one button per value and one for all of it. */
  const copyBtn = (text, label = 'Copy') => `<button type="button" class="btn ghost sm" data-copy="${esc(text)}">${label}</button>`;
  const address = (p) => [p.name, p.line1, p.line2, [p.postal_code, p.city].filter(Boolean).join(' '), p.country, p.phone, p.email].filter(Boolean).join('\n');
  function details(b) {
    if (!b.parcels) return '';
    const T = KinanLang.t;
    const parcels = b.parcels.map((p) => `${p.weight_kg} kg · ${p.length_cm} × ${p.width_cm} × ${p.height_cm} cm`).join('\n');
    const rows = [['Reference', b.ref], ['Tracking number', b.tracking ? b.tracking.numbers.join(', ') : ''], ['MaltaPost work order', (b.work_orders || []).join(', ')], ['Sender', b.sender ? address(b.sender) : ''], ['Receiver', b.receiver ? address(b.receiver) : ''], ['Parcels', parcels], ['What is inside', b.goods.description]].filter(([, v]) => v);
    const all = [...rows.map(([k, v]) => `${T(k)}: ${v.includes('\n') ? '\n' : ''}${v}`), `${T('Carrier')}: ${b.carrier} · ${b.service}`, `${T('Total')}: ${money(b.price_minor, b.currency)}`].join('\n\n');
    return `<div class="bookdata"><h3>Shipment details</h3>${rows.map(([k, v]) => `<div class="datarow"><div><span class="muted small">${k}</span><p dir="auto" data-no-tr>${esc(v)}</p></div>${copyBtn(v)}</div>`).join('')}<p>${copyBtn(all, 'Copy all details')}</p>${b.sender ? '' : '<p class="muted small">Names and addresses are shown only when you are signed in with the account that booked.</p>'}</div>`;
  }
  $('#statusBody').addEventListener('click', async (e) => {
    const c = e.target.closest('[data-copy]'); if (!c) return;
    const label = c.dataset.label || (c.dataset.label = c.textContent);
    try { await navigator.clipboard.writeText(c.dataset.copy); c.textContent = KinanLang.t('Copied'); } catch { c.textContent = KinanLang.t('Could not copy'); }
    setTimeout(() => { c.textContent = label; }, 1500);
  });
  /** The object beside the title says where the booking stands; a cancelled booking has none. */
  const STATUS_ART = { pending_payment: 'pay', paid: 'waiting', booked: 'booked', delivered: 'door' };
  function drawStatus(b, ref, token) {
    if (token) rememberTrip(b);
    // Finished steps are ticked and the one under way is gold; a cancelled booking (-1) shows no steps
    const next = b.status === 'delivered' ? STEPS.length : STEPS.findIndex(([s]) => s === b.status);
    const link = (what, extra = '') => `/api/ship/bookings/${encodeURIComponent(ref)}/${what}?t=${encodeURIComponent(token)}${extra}`;
    $('#statusBody').innerHTML = `${KinanUI.renderBand({ title: 'Your booking', desc: `${b.from.city} → ${b.to.city}`, art: STATUS_ART[b.status], metaHtml: `<span class="kn-tag">${esc(b.status_label)}</span><span class="kn-tag" dir="ltr" data-no-tr>${esc(b.ref)}</span>` })}
      <div class="bookgrid"><div class="panel">
      ${next >= 0 ? `<ol class="steps">${STEPS.map(([, label], i) => `<li class="${i < next ? 'done' : i === next ? 'current' : ''}"${i === next ? ' aria-current="step"' : ''}>${label}</li>`).join('')}</ol>` : ''}
      ${b.status === 'pending_payment' ? `<div class="termsbox">${badge(b.terms)}<p class="small">${esc(b.terms.note)}</p></div>` : ''}
      ${b.pay_url ? `<p><a class="btn block k3-gold" href="${esc(b.pay_url)}">Pay now</a></p>` : ''}
      ${b.demo_payment ? '<p><button type="button" class="btn block k3-gold" id="demoPay">Pay (test, no money)</button></p><p class="muted small">Card payments are not switched on here, so this test payment is used.</p>' : ''}
      ${b.status === 'paid' ? '<p>We are booking the carrier. You will get the label and the collection day by email.</p>' : ''}
      ${b.label_available ? `<p><a class="btn block" href="${link('label')}" target="_blank" rel="noopener">Print the label</a></p><p class="muted small">${b.dropoff ? 'Stick the label on the parcel and hand it in at the post office.' : 'Stick the label on the parcel before the carrier comes.'}</p>` : ''}
      ${b.pickup ? `<p class="small"><span>The carrier will collect the parcel from your address. Collection number:</span> <b dir="ltr" data-no-tr>${esc(b.pickup.confirmation)}</b></p>` : ''}
      <p class="bookcarrier"><b>${esc(b.carrier)}</b> · <span>${esc(b.service)}</span> · <span>${days(b)}</span></p>
      ${b.tracking ? `<p class="row"><b>${esc(b.tracking.carrier)}</b> <span dir="ltr" data-no-tr>${b.tracking.numbers.map(esc).join(', ')}</span> <a class="btn ghost sm" href="${esc(b.tracking.url)}" target="_blank" rel="noopener noreferrer">Follow the parcel</a></p>` : ''}
      ${b.track && b.track.status_label ? `<p class="row"><span class="pill${b.track.status === 'delivered' ? ' ok' : ['exception', 'return_in_transit', 'returned'].includes(b.track.status) ? ' bad' : ''}">${esc(b.track.status_label)}</span>${b.track.estimated_delivery ? ` <span class="small"><span>Expected by the carrier:</span> <span data-no-tr>${esc(new Date(b.track.estimated_delivery).toLocaleDateString(KinanLang.lang === 'ar' ? 'ar-u-nu-latn' : 'en-GB', { dateStyle: 'medium' }))}</span></span>` : ''}</p>` : ''}
      ${b.track && b.track.events.length ? `<ol class="track" aria-label="Shipment updates">${b.track.events.map((e) => `<li><time data-no-tr>${esc(new Date(e.at).toLocaleString(KinanLang.locale || 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }))}</time> <span data-no-tr>${esc(e.text)}</span>${e.place ? ` <span class="muted" data-no-tr>· ${esc(e.place)}</span>` : ''}</li>`).join('')}</ol>` : ''}
      <dl class="booksum"><dt>Shipping</dt><dd dir="ltr" data-no-tr>${esc(money(b.shipping_minor, b.currency))}</dd><dt>Duties and taxes</dt><dd>${duties(b.terms, b.duties_taxes_minor, b.currency)}</dd><dt>Total</dt><dd dir="ltr" data-no-tr>${esc(money(b.price_minor, b.currency))}</dd></dl>
      <div class="termsbox">${explain(b.terms)}</div>
      ${b.invoice_available ? `<p><a class="btn ghost" href="${link('invoice', `&lang=${KinanLang.lang === 'ar' ? 'ar' : 'en'}`)}" download>Download the invoice (PDF)</a></p>` : ''}
      ${b.cancel_requested && ['paid', 'attention'].includes(b.status) ? '<p class="nextstep small">You asked to cancel. Our team cancels the booking and refunds you.</p>' : ['pending_payment', 'paid', 'attention'].includes(b.status) && !b.tracking ? '<p><button type="button" class="btn ghost sm" id="askCancel">Cancel this booking</button></p>' : ''}
      ${b.demo ? '<p class="warn small">Preview: the carriers and prices are examples, not real offers.</p>' : ''}</div>
      ${b.parcels ? `<div class="panel">${details(b)}</div>` : ''}</div>`;
    const ac = $('#askCancel');
    if (ac) ac.onclick = async () => { if (!confirm(KinanLang.t('Cancel this booking?'))) return; ac.disabled = true; try { drawStatus(await api(`/api/ship/bookings/${encodeURIComponent(ref)}/cancel`, { t: token }), ref, token); } catch (err) { ac.disabled = false; ac.closest('p').insertAdjacentHTML('afterend', `<p class="error" role="alert">${esc(err.message)}</p>`); } };
    const dp = $('#demoPay');
    if (dp) dp.onclick = async () => { dp.disabled = true; try { drawStatus(await api(`/api/ship/bookings/${encodeURIComponent(ref)}/demo-pay`, { t: token }), ref, token); } catch (err) { dp.disabled = false; dp.closest('.panel').querySelector('.error')?.remove(); dp.closest('p').insertAdjacentHTML('afterend', `<p class="error" role="alert">${esc(err.message)}</p>`); } };
  }
  async function openStatus(ref, token, first) {
    form.hidden = true; $('#results').hidden = true; $('#bookingView').hidden = false; $('.shiphead').hidden = true; $('#mine').hidden = true; $('#storage').hidden = true; $('#collect').hidden = true; $('#layout').classList.add('viewing');
    if (first) drawStatus(first, ref, token);
    try { drawStatus(await api(`/api/ship/bookings/${encodeURIComponent(ref)}?t=${encodeURIComponent(token)}`), ref, token); }
    catch (err) {
      const offline = err.message === 'Failed to fetch';
      if (!first) $('#statusBody').innerHTML = `<div class="panel">${KinanUI.renderEmpty({ art: offline ? 'offline' : 'search', role: 'alert', title: offline ? 'No connection. Check the internet and try again.' : err.message, actionsHtml: offline ? '<button type="button" class="btn" id="again">Try again</button>' : '' })}</div>`;
      if ($('#again')) $('#again').onclick = () => openStatus(ref, token);
    }
    const title = $('#statusBody h1, #statusBody h2'); title.tabIndex = -1; title.focus({ preventScroll: true });
  }

  // ---------- events ----------
  form.addEventListener('input', (e) => { const place = /^(from|to)\.(country|city|postal_code)$/.exec(e.target.name || ''); if (place && picked[place[1]]) unpick(place[1]);
    if (e.target.name) clearError(e.target); $('#formError').textContent = ''; if (result || run) reset(); });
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
    [picked.from, picked.to] = [picked.to, picked.from];
    { const a = whSelect('from'); const b = whSelect('to'); [a.value, b.value] = [b.value, a.value]; }
    reset();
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
    const goods = Object.fromEntries(['description', 'value', 'items'].map((f) => [f, form.elements[`goods.${f}`].value]));
    const body = stored ? { stored_parcel: stored.id, to: place('to'), goods } : { from: place('from'), to: place('to'), parcels, goods };
    body.shows_terms = true; // this page explains every kind of shipping terms
    reset('Comparing prices…');
    const mine = run; const go = $('#go');
    go.disabled = true;
    try {
      const out = await api('/api/ship/quotes', body);
      if (mine !== run) return; // the shipment was changed while we were asking
      showErrors({}); $('#formError').textContent = '';
      result = out; sort = 'price';
      const n = out.options.length;
      $('#status').textContent = !n ? '' : `${n === 1 ? '1 offer' : `${n} offers`} · charged weight ${out.chargeable_kg} kg`;
      idle(n ? '' : 'none');
      $('#sort').hidden = n < 2; $('#customs').hidden = !n || !out.customs_expected;
      $('#estimated').hidden = !out.options.some((o) => o.duties_estimated);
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
  {
    const q = new URLSearchParams(location.search); const ref = String(q.get('booking') || '').toUpperCase();
    const fromLink = (location.hash.match(/(?:^#|&)t=([\w-]{20,80})/) || [])[1];
    if (ref) {
      if (fromLink) { remember(ref, fromLink); history.replaceState(null, '', `/ship?booking=${encodeURIComponent(ref)}`); } // keep the secret out of history
      const token = fromLink || saved()[ref];
      if (token) openStatus(ref, token); else drawMine();
    } else drawMine();
  }
  if (K.inApp || K.isStandalone()) $('#getapp').hidden = true; // already installed
  K.offerInstall({ name: 'Kinan Ship', icon: '/assets/icon-ship-192.png' });
  K.registerSW();
  addParcel(); idle('start');
  api('/api/ship/config').then((c) => {
    $('#demo').hidden = !c.demo;
    maxParcels = c.limits.parcels; number();
    const named = (list) => list.map(([code, en, arName]) => [code, ar ? arName : en]).sort((a, b) => a[1].localeCompare(b[1], KinanLang.lang));
    const options = (list) => list.map(([code, name]) => `<option value="${esc(code)}" data-no-tr>${esc(name)}</option>`).join('');
    const lists = { from: named(c.countries), to: named(c.destinations) };
    booking.elements['customs.origin'].innerHTML = `<option value="">Choose</option>${options(lists.to)}`;
    booking.elements['customs.content_type'].innerHTML = `<option value="">Choose</option>${c.content_types.map((x) => `<option value="${esc(x)}">${esc(x)}</option>`).join('')}`;
    const q = new URLSearchParams(location.search);
    for (const [k, fallback] of [['from', 'GB'], ['to', 'MT']]) {
      const s = form.elements[`${k}.country`]; s.innerHTML = options(lists[k]);
      const want = String(q.get(k) || '').toUpperCase();
      s.value = lists[k].some(([code]) => code === want) ? want : fallback;
    }
    api('/api/ship/warehouses').then((r) => { warehouses = r.warehouses; drawWarehouses(); }).catch(() => {}) // the form works without it
      .then(() => api('/api/ship/parcels')).then((r) => { kept = r.parcels; drawStored(q.get('parcel')); }).catch(() => {});
  }).catch((err) => { $('#formError').textContent = err.message === 'Failed to fetch' ? 'No connection. Check the internet and try again.' : err.message; });
})();
