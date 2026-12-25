/* Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE. */
'use strict';
/* Admin: which warehouse addresses customers get with their Kinan ID (src/services/customerWarehouses.js). */
window.KinanCustomerWarehouses = (() => {
  const URL_ = '/api/admin/customer-warehouses';
  const FIELDS = [['name', 'Warehouse name', 80, 1], ['country', 'Country code', 2, 1], ['recipient', 'Recipient', 80, 1], ['line1', 'Address', 160, 1], ['line2', 'Address line 2', 160, 0], ['city', 'City', 80, 1], ['region', 'Region', 80, 0], ['postal_code', 'Postal code', 20, 0], ['phone', 'Phone', 30, 0]];
  const t = (s) => (window.KinanLang ? window.KinanLang.t(s) : s);

  async function render(view, api, esc) { paint(view, api, esc, await api(URL_)); }

  function paint(view, api, esc, data) {
    view.innerHTML = `<section class="card"><p>Customers see and receive only the warehouses you open here, with their Kinan ID on the address.</p>
        <p class="muted small">Open a warehouse only after it agrees to accept customer parcels. Opening the first one emails the addresses to each customer at their next sign-in.</p><div class="err" role="alert" data-err></div></section>
      ${data.warehouses.map((w) => `<section class="card"><h2>${esc(w.name)}</h2>
        <p><span class="pill ${w.enabled ? 'ok' : ''}">${w.internal ? 'Kinan staff only' : w.enabled ? 'Open to customers' : 'Closed to customers'}</span> <span class="muted small">${esc(w.source)}</span></p>
        <p dir="auto" style="overflow-wrap:anywhere">${esc([w.recipient, w.line1, w.line2, w.city, w.region, w.postal_code, w.country, w.phone].filter(Boolean).join(', '))}</p>
        ${w.internal ? '<p class="muted small">Customers never see this warehouse.</p>' : `<button class="btn ${w.enabled ? 'ghost' : ''}" type="button" data-toggle="${esc(w.key)}" data-on="${w.enabled ? '' : '1'}">${w.enabled ? 'Close to customers' : 'Open for customers'}</button>`}
        ${w.custom ? `<button class="btn ghost" type="button" data-remove="${esc(w.key)}">Remove</button>` : ''}</section>`).join('')}
      <form class="card"><h2>Add a warehouse</h2><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:12px;margin-bottom:12px">
        ${FIELDS.map(([k, label, max, need]) => `<label>${label}<input name="${k}" maxlength="${max}" ${need ? 'required' : ''} autocomplete="off" style="width:100%;box-sizing:border-box"></label>`).join('')}</div>
        <button class="btn" type="submit">Add warehouse</button></form>`;
    const run = async (el, ...call) => {
      el.disabled = true;
      try { const next = await api(...call); if (view.isConnected) paint(view, api, esc, next); }
      catch (e) { view.querySelector('[data-err]').textContent = t(e.message); el.disabled = false; }
    };
    view.querySelectorAll('[data-toggle]').forEach((b) => { b.onclick = () => run(b, URL_, 'PATCH', { key: b.dataset.toggle, enabled: b.dataset.on === '1' }); });
    view.querySelectorAll('[data-remove]').forEach((b) => { b.onclick = () => { if (confirm(t('Remove this warehouse?'))) run(b, `${URL_}/${encodeURIComponent(b.dataset.remove)}`, 'DELETE'); }; });
    const form = view.querySelector('form');
    form.onsubmit = (e) => { e.preventDefault(); run(form.querySelector('button'), URL_, 'POST', Object.fromEntries(new FormData(form))); };
  }
  return { render };
})();
