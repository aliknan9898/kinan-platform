/* Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE. */
'use strict';
/* Admin: products stocked at the SFC warehouse, their labels, and the orders SFC ships (src/services/shipping/sfcFulfil.js). */
window.KinanSfc = (() => {
  const A = '/api/admin/sfc';
  const t = (s) => (window.KinanLang ? window.KinanLang.t(s) : s);
  const STATUS = { to_send: 'Waiting for you', sending: 'Sending', unconfirmed: 'Check at SFC', sent: 'At SFC', shipped: 'Shipped', cancelled: 'Cancelled' };
  const STAGE = { pending_review: 'SFC is reviewing it', pending_submit: 'Not submitted yet', awaiting_arrival: 'On its way to SFC', partial_arrival: 'Partly arrived', arrived: 'Arrived', approved: 'Approved', processing: 'In progress', completed: 'Completed', on_shelf: 'On the shelf', deleted: 'Deleted at SFC' };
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
      <section class="card"><h2>Goods on their way</h2>${d.inbound.length ? d.inbound.map((j) => jobCard(j, esc)).join('') : '<p class="muted">No parcels announced yet.</p>'}</section>
      <section class="card"><h2>Repacking and other work</h2>${d.services.length ? d.services.map((j) => jobCard(j, esc)).join('') : '<p class="muted">No work requested yet.</p>'}</section>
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

  function jobCard(j, esc) {
    const btn = (a, label) => `<button class="btn ghost sm" type="button" data-job="${esc(j.id)}" data-a="${a}">${label}</button>`;
    const label = j.state === 'sent' ? STAGE[j.warehouse_status] || 'At SFC' : STATUS[j.state] || esc(j.state);
    return `<div class="sub" style="margin-bottom:12px"><div class="row" style="justify-content:space-between"><b dir="auto" data-no-tr>${esc(j.title)}</b><span class="pill ${j.state === 'unconfirmed' ? 'bad' : j.closed ? 'ok' : 'warn'}">${label}</span></div>
      ${j.service ? `<div dir="auto" data-no-tr>${esc(j.service)}: ${esc(j.note)}</div>` : ''}
      <div class="muted small" dir="ltr" style="overflow-wrap:anywhere">${esc([j.items.map((i) => `${i.qty} × ${i.sku}`).join(', '), j.code || j.reference, j.tracking].filter(Boolean).join(' · '))}</div>
      ${j.fee != null ? `<div><span>SFC fee</span>: <b dir="ltr">${esc(j.fee)} ${esc(j.currency || '')}</b></div>` : ''}
      ${(j.inspections || []).map((q) => `<div class="small"><code>${esc(q.sku)}</code> <span>Received</span> ${esc(q.received ?? '—')} · <span>Good</span> ${esc(q.passed ?? '—')} · <span>Faulty</span> <b>${esc(q.failed ?? '—')}</b>${q.note ? `<div dir="auto" data-no-tr>${esc(q.note)}</div>` : ''}</div>`).join('')}
      ${j.error ? problem(esc(j.error)) : ''}
      <div class="row" style="margin-top:8px">${j.state === 'sent' && !j.closed ? btn('sync', 'Refresh') : ''}${j.state === 'unconfirmed' ? btn('found', 'It is at SFC') + btn('absent', 'It is not at SFC') : ''}</div></div>`;
  }

  /** Announce goods, or ask for work, for a product registered at SFC. */
  function workForms(p, c, esc) {
    const off = c.ready ? '' : 'disabled'; const id = esc(p.listing_id);
    const qty = p.options.map((o) => `<label style="display:flex;justify-content:space-between;align-items:center;gap:12px"><span dir="auto" data-no-tr>${esc(o.props || o.sku)}</span><input type="number" name="qty" data-option="${esc(o.mp_sku_id)}" min="0" max="100000" inputmode="numeric" placeholder="0" style="width:96px"></label>`).join('');
    const wide = 'style="width:100%;box-sizing:border-box"';
    return `<details class="od-edit" style="margin-top:8px"><summary>Announce goods to SFC</summary><form data-inbound="${id}" style="display:grid;gap:10px;margin-top:8px">
        <p class="muted small" style="margin:0">Put the SKU label on every unit. Different SKUs go in separate cartons or marked bags.</p>${qty}
        <label>Domestic tracking number<input name="tracking" maxlength="32" autocomplete="off" dir="ltr" ${wide}></label>
        <label>Note for SFC (32 characters)<input name="note" maxlength="32" autocomplete="off" dir="auto" ${wide}></label>
        <label><input type="checkbox" name="inspect"> Ask SFC to inspect them</label><button class="btn sm" type="submit" ${off}>Announce</button></form></details>
      <details class="od-edit" style="margin-top:8px" data-work><summary>Request repacking or other work</summary><form data-service="${id}" style="display:grid;gap:10px;margin-top:8px">
        <label>Service<select name="service_id" required ${wide} ${off}><option value="">Open to load the list</option></select></label>${qty}
        <label>Instructions in English<textarea name="note" maxlength="200" rows="3" required dir="ltr" placeholder="Remove supplier box and invoice. Pack in a plain carton." ${wide}></textarea></label>
        <p class="muted small" style="margin:0">SFC reviews the request, then names its fee here.</p><button class="btn sm" type="submit" ${off}>Send request to SFC</button></form></details>`;
  }

  function productCard(p, c, esc) {
    const id = esc(p.listing_id); const act = (a, label, kind, off) => `<button class="btn ${kind} sm" type="button" data-product="${id}" data-a="${a}" ${off ? 'disabled' : ''}>${label}</button>`;
    const complete = p.available && p.options.length && p.options.every((o) => !o.problems.length); const registered = p.options.length && p.options.every((o) => o.registered);
    return `<div class="sub" style="margin-bottom:12px"><div class="row" style="justify-content:space-between"><b dir="auto" data-no-tr>${esc(p.title)}</b><span class="pill ${p.live ? 'ok' : ''}">${p.live ? 'SFC ships its orders' : 'Preparing'}</span></div>
      ${p.available ? '' : problem('This product is no longer active')}
      ${p.options.map((o) => `<div style="padding:8px 0;border-block-end:1px solid var(--line)"><div class="row" style="justify-content:space-between"><span><span data-no-tr dir="auto">${esc(o.props || '—')}</span> <code>${esc(o.sku)}</code></span><span class="muted small"><span>${o.registered ? 'Registered at SFC' : 'Not registered'}</span>${o.battery ? ' · <span>Battery</span>' : ''}</span></div>
        ${o.problems.map((x) => problem(esc(x))).join('')}
        <form class="row" action="${A}/products/${encodeURIComponent(p.listing_id)}/labels" method="get" target="_blank" rel="noopener"><input type="hidden" name="option" value="${esc(o.mp_sku_id)}"><label>Labels <input type="number" name="qty" value="1" min="1" max="500" required style="width:84px"></label><button class="btn ghost sm" type="submit">Open labels</button></form></div>`).join('')}
      <div class="row" style="margin-top:8px">${registered ? '' : act('register', 'Register at SFC', '', !c.ready || !complete)}${p.live ? act('stop', 'Stop SFC orders', 'ghost') : act('live', 'Ship its orders from SFC', 'ghost', !c.ready || !p.ready) + act('remove', 'Remove', 'ghost')}</div>${registered ? workForms(p, c, esc) : ''}</div>`;
  }

  function wire(view, api, esc) {
    const run = async (el, ...call) => {
      el.disabled = true;
      try { const next = await api(...call); if (view.isConnected) paint(view, api, esc, next); }
      catch (e) {
        // An order can change state even when the call fails, so show the stored state and the message together
        const next = await api(`${A}/warehouse`).catch(() => null);
        if (!view.isConnected) return;
        // A refused form keeps what was typed, unless the attempt left a record to check
        const kept = el.form && next && !next.inbound.concat(next.services).some((j) => j.state === 'unconfirmed');
        if (next && !kept) paint(view, api, esc, next); else el.disabled = false;
        const box = view.querySelector('[data-err]'); box.textContent = t(e.message); box.scrollIntoView({ block: 'center' });
      }
    };
    const ask = { send: 'Send this order to SFC? SFC will pack and ship it and charge your balance.', release: 'Buy the goods again and ship from the usual warehouse?', absent: 'Did you look in the SFC portal and is it really not there? Otherwise it may be done twice.', live: 'New paid orders of this product will wait here for SFC. Continue?', remove: 'Remove this product from the SFC list?' };
    view.querySelectorAll('[data-a]').forEach((b) => { b.onclick = () => {
      const a = b.dataset.a; const body = { action: a };
      if (a === 'found') { body.code = prompt(t('SFC number')); if (!body.code) return; } else if (ask[a] && !confirm(t(ask[a]))) return;
      if (b.dataset.job) run(b, `${A}/jobs/${encodeURIComponent(b.dataset.job)}`, 'POST', body);
      else if (b.dataset.order) run(b, `${A}/orders/${encodeURIComponent(b.dataset.order)}`, 'POST', body);
      else if (a === 'remove') run(b, `${A}/products/${encodeURIComponent(b.dataset.product)}`, 'DELETE');
      else run(b, `${A}/products/${encodeURIComponent(b.dataset.product)}`, 'PATCH', body);
    }; });
    const items = (f) => [...f.querySelectorAll('[data-option]')].map((i) => ({ option: i.dataset.option, qty: Number(i.value) || 0 })).filter((x) => x.qty);
    view.querySelectorAll('[data-inbound]').forEach((f) => { f.onsubmit = (e) => {
      e.preventDefault();
      run(f.querySelector('button'), `${A}/inbound`, 'POST', { listing_id: f.dataset.inbound, items: items(f), tracking: f.elements.tracking.value, note: f.elements.note.value, inspect: f.elements.inspect.checked });
    }; });
    view.querySelectorAll('[data-service]').forEach((f) => { f.onsubmit = (e) => {
      e.preventDefault();
      if (confirm(t('Send this request to SFC? SFC will charge for the work.'))) run(f.querySelector('button'), `${A}/work`, 'POST', { listing_id: f.dataset.service, items: items(f), service_id: Number(f.elements.service_id.value), note: f.elements.note.value });
    }; });
    view.querySelectorAll('[data-work]').forEach((x) => { x.ontoggle = async () => {
      const s = x.querySelector('select');
      if (!x.open || s.disabled || s.options.length > 1) return;
      try { const { services } = await api(`${A}/services`); s.innerHTML = `<option value="">${esc(t('Choose a service'))}</option>${services.map((v) => `<option value="${esc(v.id)}">${esc(v.name || v.name_cn || v.id)}</option>`).join('')}`; } catch (e) { s.options[0].textContent = t(e.message); }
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
