/* Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE. */
'use strict';
/* Admin: products stocked at the SFC warehouse, their labels, and the orders SFC ships (src/services/shipping/sfcFulfil.js). */
window.KinanSfc = (() => {
  const A = '/api/admin/sfc';
  const t = (s) => (window.KinanLang ? window.KinanLang.t(s) : s);
  const STATUS = { to_send: 'Waiting for you', sending: 'Sending', unconfirmed: 'Check at SFC', sent: 'At SFC', shipped: 'Shipped', cancelled: 'Cancelled' };
  const problem = (p) => `<div class="small" style="color:var(--bad,#b3261e)" dir="auto">${p}</div>`;

  async function render(view, api, esc) { paint(view, api, esc, await api(`${A}/warehouse`)); }

  function paint(view, api, esc, d) {
    const c = d.connection;
    const notes = [...c.missing.map((k) => `<li><code>${esc(k)}</code></li>`), ...(c.warehouse ? [] : ['<li><code>SFC_WMS_WAREHOUSE_ID</code></li>']), ...(c.writes ? [] : ['<li><code>SFC_WMS_WRITES</code></li>'])];
    view.innerHTML = `<section class="card"><h2>SFC warehouse</h2>
        <p><span class="pill ${c.ready ? 'ok' : 'warn'}">${c.ready ? 'Connected' : 'Not connected'}</span></p>
        ${c.ready ? '' : `<p>You can choose products, complete them and print labels now. Nothing is sent to SFC until these settings are complete in Render:</p><ul dir="ltr">${notes.join('')}</ul>`}
        <div class="err" role="alert" data-err></div></section>
      <section class="card"><h2>Orders</h2>${d.orders.length ? d.orders.map((o) => orderCard(o, c, esc)).join('') : '<p class="muted">No orders for SFC.</p>'}</section>
      <section class="card"><h2>Products</h2>${d.products.length ? d.products.map((p) => productCard(p, c, esc)).join('') : '<p class="muted">No products chosen yet.</p>'}</section>
      <form class="card" data-find><h2>Choose a product</h2><p class="muted small">Only products you added by hand and ship from the warehouse. Every other product stays with NextSmartShip.</p>
        <div class="row"><input name="q" type="search" aria-label="Product name" placeholder="Product name" autocomplete="off" style="flex:1;min-width:160px"><button class="btn" type="submit">Search</button></div><div data-found></div></form>`;
    wire(view, api, esc);
  }

  function orderCard(o, c, esc) {
    const btn = (a, label, kind = 'ghost', off = false) => `<button class="btn ${kind} sm" type="button" data-order="${esc(o.id)}" data-a="${a}" ${off ? 'disabled' : ''}>${label}</button>`;
    return `<div class="sub" style="margin-bottom:12px"><div class="row" style="justify-content:space-between"><b><code>${esc(o.ref)}</code> <span data-no-tr>${esc(o.country)}</span></b><span class="pill ${o.status === 'unconfirmed' || o.review ? 'bad' : o.status === 'shipped' ? 'ok' : 'warn'}">${STATUS[o.status] || esc(o.status)}</span></div>
      <div class="muted small" dir="ltr" style="overflow-wrap:anywhere">${esc(o.items.map((i) => `${i.qty} × ${i.sku}`).join(', '))} · ${esc(o.service || '—')}${o.code ? ` · ${esc(o.code)}` : ''}${o.tracking ? ` · ${esc(o.tracking)}` : ''}${o.fee !== null ? ` · ${esc(o.fee)} ${esc(o.currency || '')}` : ''}</div>
      ${o.problems.map((p) => problem(esc(p))).join('')}${o.error ? problem(esc(o.error)) : ''}
      <div class="row" style="margin-top:8px">${o.status === 'to_send' ? btn('send', 'Send to SFC', '', !c.ready || o.problems.length > 0) + btn('release', 'Use the usual warehouse') : ''}${o.status === 'sent' ? btn('sync', 'Refresh') : ''}${o.status === 'unconfirmed' ? btn('found', 'It is at SFC') + btn('absent', 'It is not at SFC') : ''}</div></div>`;
  }

  function productCard(p, c, esc) {
    const id = esc(p.listing_id); const act = (a, label, kind, off) => `<button class="btn ${kind} sm" type="button" data-product="${id}" data-a="${a}" ${off ? 'disabled' : ''}>${label}</button>`;
    const complete = p.available && p.options.length && p.options.every((o) => !o.problems.length); const registered = p.options.length && p.options.every((o) => o.registered);
    return `<div class="sub" style="margin-bottom:12px"><div class="row" style="justify-content:space-between"><b dir="auto" data-no-tr>${esc(p.title)}</b><span class="pill ${p.live ? 'ok' : ''}">${p.live ? 'SFC ships its orders' : 'Preparing'}</span></div>
      ${p.available ? '' : problem('This product is no longer active')}
      ${p.options.map((o) => `<div style="padding:8px 0;border-block-end:1px solid var(--line)"><div class="row" style="justify-content:space-between"><span><span data-no-tr dir="auto">${esc(o.props || '—')}</span> <code>${esc(o.sku)}</code></span><span class="muted small"><span>${o.registered ? 'Registered at SFC' : 'Not registered'}</span>${o.battery ? ' · <span>Battery</span>' : ''}</span></div>
        ${o.problems.map((x) => problem(esc(x))).join('')}
        <form class="row" action="${A}/products/${encodeURIComponent(p.listing_id)}/labels" method="get" target="_blank" rel="noopener"><input type="hidden" name="option" value="${esc(o.mp_sku_id)}"><label>Labels <input type="number" name="qty" value="1" min="1" max="500" required style="width:84px"></label><button class="btn ghost sm" type="submit">Open labels</button></form></div>`).join('')}
      <div class="row" style="margin-top:8px">${registered ? '' : act('register', 'Register at SFC', '', !c.ready || !complete)}${p.live ? act('stop', 'Stop SFC orders', 'ghost') : act('live', 'Ship its orders from SFC', 'ghost', !c.ready || !p.ready) + act('remove', 'Remove', 'ghost')}</div></div>`;
  }

  function wire(view, api, esc) {
    const run = async (el, ...call) => {
      el.disabled = true;
      try { const next = await api(...call); if (view.isConnected) paint(view, api, esc, next); }
      catch (e) {
        // An order can change state even when the call fails, so show the stored state and the message together
        const next = await api(`${A}/warehouse`).catch(() => null);
        if (!view.isConnected) return;
        if (next) paint(view, api, esc, next); else el.disabled = false;
        const box = view.querySelector('[data-err]'); box.textContent = t(e.message); box.scrollIntoView({ block: 'center' });
      }
    };
    const ask = { send: 'Send this order to SFC? SFC will pack and ship it and charge your balance.', release: 'Buy the goods again and ship from the usual warehouse?', absent: 'Did you look in the SFC portal and is the order really not there? Otherwise it may ship twice.', live: 'New paid orders of this product will wait here for SFC. Continue?', remove: 'Remove this product from the SFC list?' };
    view.querySelectorAll('[data-a]').forEach((b) => { b.onclick = () => {
      const a = b.dataset.a; const body = { action: a };
      if (a === 'found') { body.code = prompt(t('SFC order number')); if (!body.code) return; } else if (ask[a] && !confirm(t(ask[a]))) return;
      if (b.dataset.order) run(b, `${A}/orders/${encodeURIComponent(b.dataset.order)}`, 'POST', body);
      else if (a === 'remove') run(b, `${A}/products/${encodeURIComponent(b.dataset.product)}`, 'DELETE');
      else run(b, `${A}/products/${encodeURIComponent(b.dataset.product)}`, 'PATCH', body);
    }; });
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
