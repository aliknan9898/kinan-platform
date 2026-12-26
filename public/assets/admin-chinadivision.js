/* Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE. */
'use strict';
/* Admin: products stocked at the ChinaDivision warehouse and the orders it ships (src/services/chinadivision.js). */
window.KinanChinaDivision = (() => {
  const A = '/api/admin/chinadivision';
  const t = (s) => (window.KinanLang ? window.KinanLang.t(s) : s);
  const STATUS = { to_send: 'Waiting for you', sending: 'Sending', unconfirmed: 'Check at ChinaDivision', sent: 'At ChinaDivision', shipped: 'Shipped', cancelled: 'Cancelled' };
  const FIELDS = [['category_id', 'ChinaDivision category number'], ['brand', 'Brand (or “Unbranded”)'], ['upc', 'UPC barcode, if it has one'], ['s_pid', 'S-PID: real EAN, UPC or ISBN; NULL if it has none'], ['ns_pid', 'NS-PID: the factory’s own part number'], ['supplier_id', 'Supplier number at ChinaDivision'], ['m_pid', 'M-PID: your product number']];
  const problem = (p) => `<div class="small" style="color:var(--bad,#b3261e)" dir="auto">${p}</div>`;

  async function render(view, api, esc) { paint(view, api, esc, await api(A)); }

  function paint(view, api, esc, d) {
    const c = d.connection; const notes = [...c.missing, ...(c.writes ? [] : ['CHINADIVISION_WRITES'])];
    view.innerHTML = `<section class="card"><h2>ChinaDivision warehouse</h2>
        <p><span class="pill ${c.ready ? 'ok' : 'warn'}">${c.ready ? 'Connected' : c.missing.length ? 'Not connected' : 'Keys added, sending is off'}</span></p>
        ${c.ready ? '' : `<p>You can choose products and complete them now. Nothing is sent to ChinaDivision until these settings are complete in Render:</p><ul dir="ltr">${notes.map((k) => `<li><code>${esc(k)}</code></li>`).join('')}</ul>`}
        <p class="muted small">Their system gives no shipping price and no stock level before an order. Check both in their portal.</p>
        <div class="row"><button class="btn ghost sm" type="button" data-test ${c.missing.length ? 'disabled' : ''}>Test the connection</button><span data-tested role="status"></span></div>
        <div class="err" role="alert" data-err></div></section>
      <section class="card"><h2>Orders</h2>${d.orders.length ? d.orders.map((o) => orderCard(o, c, esc)).join('') : '<p class="muted">No orders for ChinaDivision.</p>'}</section>
      <section class="card"><h2>Products</h2>${d.products.length ? d.products.map((p) => productCard(p, c, esc)).join('') : '<p class="muted">No products chosen yet.</p>'}</section>
      <form class="card" data-find><h2>Choose a product</h2><p class="muted small">Only products you added by hand and ship from the warehouse. Every other product stays with NextSmartShip.</p>
        <div class="row"><input name="q" type="search" aria-label="Product name" placeholder="Product name" autocomplete="off" style="flex:1;min-width:160px"><button class="btn" type="submit">Search</button></div><div data-found></div></form>`;
    wire(view, api, esc);
  }

  function orderCard(o, c, esc) {
    const btn = (a, label, kind = 'ghost', off = false) => `<button class="btn ${kind} sm" type="button" data-order="${esc(o.id)}" data-a="${a}" ${off ? 'disabled' : ''}>${label}</button>`;
    const facts = [o.items.map((i) => `${i.qty} × ${i.sku}`).join(', '), o.code, o.warehouse_status, o.track_status, o.method, o.tracking, o.fee !== null ? String(o.fee) : null].filter(Boolean).join(' · ');
    return `<div class="sub" style="margin-bottom:12px"><div class="row" style="justify-content:space-between"><b><code>${esc(o.ref)}</code> <span data-no-tr>${esc(o.country)}</span></b><span class="pill ${o.status === 'unconfirmed' ? 'bad' : o.status === 'shipped' ? 'ok' : 'warn'}">${STATUS[o.status] || esc(o.status)}</span></div>
      <div class="muted small" dir="ltr" style="overflow-wrap:anywhere" data-no-tr>${esc(facts)}</div>${o.charged ? '<div class="small">Charged to the ChinaDivision wallet</div>' : ''}
      ${o.eu && o.status === 'to_send' ? '<div class="small">EU order: import VAT and the €2 fee are not settled by this connection. Agree them with ChinaDivision first.</div>' : ''}
      ${o.problems.map((p) => problem(esc(p))).join('')}${o.error ? problem(esc(o.error)) : ''}
      <div class="row" style="margin-top:8px">${o.status === 'to_send' ? btn('send', 'Send to ChinaDivision', '', !c.ready || o.problems.length > 0) + btn('release', 'Use the usual warehouse') : ''}${['sent', 'unconfirmed'].includes(o.status) ? btn('sync', 'Refresh') : ''}${o.status === 'sent' && o.tracking ? btn('shipped', 'It has left') : ''}${o.status === 'unconfirmed' ? btn('absent', 'It is not at ChinaDivision') : ''}</div></div>`;
  }

  function productCard(p, c, esc) {
    const id = esc(p.listing_id); const act = (a, label, kind, off) => `<button class="btn ${kind} sm" type="button" data-product="${id}" data-a="${a}" ${off ? 'disabled' : ''}>${label}</button>`;
    const complete = p.available && p.options.length && p.options.every((o) => !o.problems.length); const registered = p.options.length && p.options.every((o) => o.registered);
    return `<div class="sub" style="margin-bottom:12px"><div class="row" style="justify-content:space-between"><b dir="auto" data-no-tr>${esc(p.title)}</b><span class="pill ${p.live ? 'ok' : ''}">${p.live ? 'ChinaDivision ships its orders' : 'Preparing'}</span></div>
      ${p.available ? '' : problem('This product is no longer active')}
      ${p.options.map((o) => `<div style="padding:8px 0;border-block-end:1px solid var(--line)"><div class="row" style="justify-content:space-between"><span><span data-no-tr dir="auto">${esc(o.props || '—')}</span> <code>${esc(o.sku)}</code></span><span class="muted small"><span>${o.registered ? 'Registered at ChinaDivision' : 'Not registered'}</span>${o.battery ? ' · <span>Battery</span>' : ''}</span></div>
        ${o.problems.map((x) => problem(esc(x))).join('')}${o.eu.length ? `<div class="small muted">Not ready for the EU: <span dir="ltr">${esc(o.eu.join(', '))}</span></div>` : ''}
        <details class="od-edit" style="margin-top:8px"><summary>Product details</summary><form data-details="${id}" data-option="${esc(o.mp_sku_id)}" style="display:grid;gap:10px;margin-top:8px">
          <p class="muted small" style="margin:0">The last four are customs declarations for the EU. Get them from the supplier and never guess.</p>
          ${FIELDS.map(([k, label]) => `<label>${label}<input name="${k}" value="${esc(o.details[k] || '')}" maxlength="100" autocomplete="off" dir="ltr" ${o.registered && ['category_id', 'brand', 'upc'].includes(k) ? 'readonly' : ''} style="width:100%;box-sizing:border-box"></label>`).join('')}
          <button class="btn sm" type="submit">Save</button></form></details>
        <form class="row" style="margin-top:8px" action="${A}/products/${encodeURIComponent(p.listing_id)}/labels" method="get" target="_blank" rel="noopener"><input type="hidden" name="option" value="${esc(o.mp_sku_id)}"><label>Labels <input type="number" name="qty" value="1" min="1" max="500" required style="width:84px"></label><button class="btn ghost sm" type="submit">Open labels</button></form></div>`).join('')}
      <div class="row" style="margin-top:8px">${registered ? '' : act('register', 'Register at ChinaDivision', '', !c.ready || !complete)}${p.live ? act('stop', 'Stop ChinaDivision orders', 'ghost') : act('live', 'Ship its orders from ChinaDivision', 'ghost', !c.ready || !p.ready) + act('remove', 'Remove', 'ghost')}</div></div>`;
  }

  function wire(view, api, esc) {
    const say = (m) => { const box = view.querySelector('[data-err]'); box.textContent = t(m); box.scrollIntoView({ block: 'center' }); };
    const run = async (el, ...call) => {
      el.disabled = true;
      try { const next = await api(...call); if (view.isConnected) paint(view, api, esc, next); }
      catch (e) {
        // An order can change state even when the call fails, so show the stored state and the message together. A refused form keeps what was typed.
        const next = el.form ? null : await api(A).catch(() => null);
        if (!view.isConnected) return;
        if (next) paint(view, api, esc, next); else el.disabled = false;
        say(e.message);
      }
    };
    const ask = { send: 'Send this order to ChinaDivision? It will pack and ship it and charge your wallet. The shipping price is not known beforehand.', release: 'Buy the goods again and ship from the usual warehouse?', absent: 'Did you look in the ChinaDivision portal and is it really not there? Otherwise it may ship twice.', shipped: 'Did ChinaDivision hand this parcel to the carrier? The customer gets the tracking number now.', live: 'New paid orders of this product will wait here for ChinaDivision. Continue?', remove: 'Remove this product from the ChinaDivision list?' };
    view.querySelectorAll('[data-a]').forEach((b) => { b.onclick = () => {
      const a = b.dataset.a;
      if (ask[a] && !confirm(t(ask[a]))) return;
      if (b.dataset.order) run(b, `${A}/orders/${encodeURIComponent(b.dataset.order)}`, 'POST', { action: a });
      else if (a === 'remove') run(b, `${A}/products/${encodeURIComponent(b.dataset.product)}`, 'DELETE');
      else run(b, `${A}/products/${encodeURIComponent(b.dataset.product)}`, 'PATCH', { action: a });
    }; });
    view.querySelectorAll('[data-details]').forEach((f) => { f.onsubmit = (e) => {
      e.preventDefault();
      run(f.querySelector('button'), `${A}/products/${encodeURIComponent(f.dataset.details)}`, 'PATCH', { action: 'details', option: f.dataset.option, details: Object.fromEntries(FIELDS.map(([k]) => [k, f.elements[k].value])) });
    }; });
    const check = view.querySelector('[data-test]');
    check.onclick = async () => {
      const out = view.querySelector('[data-tested]'); check.disabled = true; out.textContent = '';
      try { await api(`${A}/check`, 'POST'); out.textContent = t('The keys work'); } catch (e) { say(e.message); }
      check.disabled = false;
    };
    const form = view.querySelector('[data-find]'); const found = view.querySelector('[data-found]');
    form.onsubmit = async (e) => {
      e.preventDefault();
      try {
        const { products } = await api(`${A}/candidates?q=${encodeURIComponent(form.elements.q.value)}`);
        found.innerHTML = products.length ? products.map((p) => `<div class="row" style="justify-content:space-between;padding:8px 0"><span dir="auto" data-no-tr>${esc(p.title)}</span><button class="btn ghost sm" type="button" data-add="${esc(p.listing_id)}">Choose</button></div>`).join('') : '<p class="muted">No matching products.</p>';
        found.querySelectorAll('[data-add]').forEach((b) => { b.onclick = () => run(b, `${A}/products`, 'POST', { listing_id: b.dataset.add }); });
      } catch (x) { found.textContent = t(x.message); }
    };
  }
  return { render };
})();
