// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* Admin → Kinan Ship: prices of the services on stored parcels, the repacking rule, and customers' requests (src/services/parcelCare.js). */
'use strict';
window.KinanParcelCare = (() => {
  const A = '/api/admin/ship/services';
  const t = (s) => (window.KinanLang ? window.KinanLang.t(s) : s);
  const euro = (minor) => `€${(minor / 100).toFixed(2)}`;
  const toMinor = (v) => (String(v).trim() === '' ? null : Math.round(Number(v) * 100));

  async function render(view, api, esc) { paint(view, api, esc, await api(A)); }
  function paint(view, api, esc, d) {
    const s = d.settings; const val = (v) => (v === null ? '' : (v / 100).toFixed(2));
    const btn = (j, a, label) => `<button class="btn ghost sm" type="button" data-id="${esc(j.id)}" data-a="${a}">${label}</button>`;
    view.innerHTML = `<form class="card"><div class="od-head"><h2 style="margin:0">Services on stored parcels</h2><span class="pill ${s.open ? 'ok' : ''}">${s.open ? 'Open' : 'Closed'}</span></div>
        <p class="muted small">Customers ask for these on their parcels in our warehouses and pay before the work starts. Leave a price empty to not offer that service. 0 means free.</p>
        <div class="ks-grid"><label class="small">Photo inspection, per parcel (€)<input name="inspection" type="number" inputmode="decimal" min="0" max="1000" step="0.01" value="${val(s.inspection_minor)}"></label>
          <label class="small">Combine into one box, per parcel (€)<input name="combine" type="number" inputmode="decimal" min="0" max="1000" step="0.01" value="${val(s.combine_minor)}"></label></div>
        <p><label class="ks-check"><input type="checkbox" name="open"${s.open ? ' checked' : ''}><span>Offer these services</span></label></p>
        <p><label class="ks-check"><input type="checkbox" name="repack"${s.repack_required ? ' checked' : ''}><span>Repack every stored parcel in KINAN packaging before it is sent</span></label></p>
        <p class="muted small">With repacking on, the warehouse must choose the KINAN size when it measures a parcel. Until then it cannot be sent. Have the packaging in stock first.</p>
        <p class="row" style="margin-bottom:0"><button class="btn" type="submit">Save</button><span role="status" data-ok></span></p><div class="err" role="alert" data-err></div></form>
      <section class="card"><h2>Service requests</h2>${d.jobs.length ? d.jobs.map((j) => `<div class="sub" style="margin-bottom:12px"><div class="row" style="justify-content:space-between"><b><code>${esc(j.ref)}</code> <span>${esc(j.service_label)}</span></b><span class="pill ${['problem', 'attention'].includes(j.status) || j.cancel_requested ? 'bad' : j.status === 'done' ? 'ok' : ''}">${esc(j.status_label)}</span></div>
        <div class="muted small" style="overflow-wrap:anywhere" data-no-tr dir="auto">${esc([j.customer, j.parcels.join(', '), euro(j.price_minor)].filter(Boolean).join(' · '))}</div>
        ${j.problem ? `<div class="small" dir="auto" data-no-tr>${esc(j.problem)}</div>` : ''}${j.cancel_requested ? '<div class="small">The customer asked to cancel.</div>' : ''}${j.status === 'attention' && j.last_note ? `<div class="err" data-no-tr>${esc(j.last_note)}</div>` : ''}
        <div class="row" style="margin-top:8px">${['pending_payment', 'paid', 'review', 'problem', 'attention'].includes(j.status) ? btn(j, 'refund', j.status === 'pending_payment' || !j.price_minor ? 'Cancel this request' : 'Cancel and refund') : ''}${['review', 'problem'].includes(j.status) ? btn(j, 'close', 'Settled with the customer') : ''}${j.status === 'paid' && j.cancel_requested ? btn(j, 'keep', 'Continue the work') : ''}</div></div>`).join('') : '<p class="muted">No requests yet.</p>'}</section>`;
    const say = (m) => { view.querySelector('[data-err]').textContent = t(m); view.querySelector('[data-err]').scrollIntoView({ block: 'center' }); };
    const f = view.querySelector('form');
    f.onsubmit = async (e) => {
      e.preventDefault(); const b = f.querySelector('button'); b.disabled = true; say('');
      try { const next = await api(A, 'POST', { open: f.elements.open.checked, repack_required: f.elements.repack.checked, inspection_minor: toMinor(f.elements.inspection.value), combine_minor: toMinor(f.elements.combine.value) }); if (view.isConnected) { paint(view, api, esc, next); view.querySelector('[data-ok]').textContent = t('Saved'); } } catch (x) { b.disabled = false; say(x.message); }
    };
    const ask = { refund: 'Cancel this request and give the customer all the money back?', close: 'Is the problem settled with the customer? The parcel can then be sent.', keep: 'Did the customer agree to continue?' };
    view.querySelectorAll('[data-a]').forEach((b) => { b.onclick = async () => {
      const { a, id } = b.dataset; if (!confirm(t(ask[a]))) return; b.disabled = true;
      try { const next = await api(`${A}/${encodeURIComponent(id)}/${a === 'refund' ? 'refund' : 'settle'}`, 'POST', a === 'refund' ? {} : { action: a }); if (view.isConnected) paint(view, api, esc, next); }
      catch (x) { const next = await api(A).catch(() => null); if (!view.isConnected) return; if (next) paint(view, api, esc, next); else b.disabled = false; say(x.message); }
    }; });
  }
  return { render };
})();
