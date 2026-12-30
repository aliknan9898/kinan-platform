// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* Admin → Kinan Ship: staff preview, profit, carrier services on/off, and a price check with Kinan's cost and profit. */
'use strict';
window.KinanShipAdmin = (() => {
  const euro = (minor) => new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'EUR' }).format(minor / 100);
  const days = (o) => (o.days_min === o.days_max ? (o.days_min === 1 ? '1 working day' : `${o.days_min} working days`) : `${o.days_min}–${o.days_max} working days`);

  async function render(view, api, esc) {
    let d = await api('/api/admin/ship');
    const ar = window.KinanLang && KinanLang.lang === 'ar';
    const names = (list) => list.map(([code, en, arName]) => [code, ar ? arName : en]).sort((a, b) => a[1].localeCompare(b[1], ar ? 'ar' : 'en'));
    const country = (name, label, chosen) => `<label class="small">${label}<select name="${name}">${names(name === 'to' ? d.destinations : d.countries).map(([code, n]) => `<option value="${esc(code)}" data-no-tr${code === chosen ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label>`;
    const number = (name, label, value, max) => `<label class="small">${label}<input name="${name}" type="number" inputmode="decimal" min="0.1" max="${max}" step="any" value="${value}" required></label>`;

    view.innerHTML = `
      <section class="card"><div class="od-head"><h2 style="margin:0">Status</h2><span id="ksstate"></span></div>
        <dl class="kv"><dt>Customers</dt><dd>Closed. Customers cannot open it until a real carrier is connected.</dd>
          <dt>Carrier connection</dt><dd>${d.live_providers ? 'Connected' : 'Not connected. Prices are examples only.'}</dd>
          <dt>Carriers</dt><dd>${d.carriers.map((c) => `<span class="pill${c.connected ? ' ok' : ''}" data-no-tr>${esc(c.name)}</span>`).join(' ')}</dd>
          <dt>Delivery terms</dt><dd>Decided for each service and route, never by the carrier name. Offers with unconfirmed terms are shown but cannot be booked.</dd>
          <dt>Tax prepaid at sale</dt><dd><span>EU IOSS</span>: <span>${d.ddp.eu_ioss ? 'Registered' : 'Not set'}</span> · <span>UK VAT</span>: <span>${d.ddp.uk_vat ? 'Registered' : 'Not set'}</span></dd>
          <dt>Booking and payment</dt><dd>Built: card payment, PDF invoice, DHL booking and tracking</dd></dl></section>
      <section class="card" id="ksready"><div class="od-head"><h2 style="margin:0">Ready for customers?</h2><span id="ksreadystate"></span></div>
        <p class="muted small">Each line says what is connected and what to do next. Keys are set in Render (Environment) on both services, never in chat or here. Customers stay closed until you decide to open Kinan Ship.</p>
        <ul class="ks-ready" id="ksreadylist" aria-live="polite"></ul>
        <p class="row" style="margin-bottom:0"><button class="btn ghost" type="button" id="ksreadycheck">Run check now</button><span class="muted small">Asks DHL and EasyPost for sample prices. Nothing is booked or charged.</span></p></section>
      <div id="kscontrol"></div>
      <div id="kscare"></div>
      <form class="card" id="ksset"><h2>Settings</h2>
        <p><label class="ks-check"><input type="checkbox" name="preview"><span>Let staff open the Kinan Ship preview</span></label></p>
        <div class="ks-grid">
          <label class="small">Profit (%)<input name="margin_pct" type="number" inputmode="decimal" min="0" max="100" step="0.01" required></label>
          <label class="small">Minimum profit per shipment (€)<input name="min_profit" type="number" inputmode="decimal" min="0" max="100" step="0.01" required></label>
          <label class="small">Customs clearance fee per shipment (€)<input name="ddp_fee" type="number" inputmode="decimal" min="0" max="100" step="0.01" required></label></div>
        <p class="muted small">The higher of the two is added to the carrier's price. Customers see only the final price.</p>
        <h3 class="od-h">Carrier services</h3>
        <div id="kssvc"></div>
        <p class="row" style="margin-bottom:0"><button class="btn">Save settings</button><span id="ksmsg" role="status"></span></p>
        <p class="muted small" id="kswho"></p></form>
      <form class="card" id="kscheck"><h2>Price check</h2>
        <p class="muted small">Uses the saved settings. Staff see the cost and profit; customers never do.</p>
        <div class="ks-grid">${country('from', 'From', 'GB')}<label class="small">Sender's city<input name="from_city" maxlength="80" required></label>
          ${country('to', 'To', 'MT')}<label class="small">Receiver's city<input name="to_city" maxlength="80" required></label>
          ${number('goods_value', 'Value of the goods (€)', 50, 10000)}<label class="small">Description of the goods<input name="goods_description" maxlength="100" value="Cotton T-shirts" required></label>
          ${number('weight_kg', 'Weight (kg)', 3, 70)}${number('length_cm', 'Length (cm)', 30, 270)}${number('width_cm', 'Width (cm)', 20, 270)}${number('height_cm', 'Height (cm)', 15, 270)}
          <label class="small">Recommend by<select name="wish"><option value="value">Best value</option><option value="price">Lowest price</option><option value="speed">Fastest delivery</option></select></label>
          <label class="small">Deadline in working days (optional)<input name="deadline_days" type="number" inputmode="numeric" min="1" max="90" step="1"></label>
          <label class="small">Shipping terms<select name="want_terms"><option value="">Any</option>${['DDP', 'DAP', 'EXW'].map((x) => `<option value="${x}" data-no-tr>${x}</option>`).join('')}</select></label></div>
        <p><button class="btn">Check prices</button></p><div id="ksout" aria-live="polite"></div></form>
      <section class="card" id="ksbook"><div class="od-head"><h2 style="margin:0">Bookings</h2>
        <label class="small">Show<select id="ksfilter"><option value="">All</option><option value="paid">Paid, carrier to book</option><option value="attention">Needs attention</option><option value="booked">Booked</option><option value="pending_payment">Waiting for payment</option></select></label></div>
        <p class="muted small">Book the carrier for each paid booking: automatically for DHL Express (label, customs invoice and collection) and EasyPost offers (when switched on), or book it with the carrier yourself and enter the tracking number. Cancelling a paid booking refunds the customer in full.</p>
        <div id="kslist" aria-live="polite"></div></section>`;

    readiness(view, api, esc);
    window.KinanParcelCare.render(view.querySelector('#kscare'), api, esc).catch((e) => { const box = view.querySelector('#kscare'); if (box) box.innerHTML = `<section class="card"><div class="err">${esc(e.message)}</div></section>`; });
    window.KinanShipControl.render(view.querySelector('#kscontrol'), api, esc, d);
    const set = view.querySelector('#ksset'); const msg = view.querySelector('#ksmsg');
    const check = view.querySelector('#kscheck'); const out = view.querySelector('#ksout');
    let checkNumber = 0;
    const SOURCE = { live: 'Live price', reference: 'Reference price', example: 'Example price', price_list: 'Price list', cached: 'Saved price' };
    const WHY = { nothing_bookable: 'No offer can be booked.', no_offer_with_terms: 'No offer has these terms.', none_meets_deadline: 'No offer meets the deadline.' };

    function fill() {
      view.querySelector('#ksstate').innerHTML = d.open_to_all ? '<span class="pill warn">Open to everyone on this server (development)</span>'
        : d.preview ? '<span class="pill ok">Staff preview on</span> <a class="btn ghost sm" href="/ship" target="_blank" rel="noopener">Open Kinan Ship</a>' : '<span class="pill">Off</span> <a class="btn ghost sm" href="/ship" target="_blank" rel="noopener">Open Kinan Ship (owner only)</a>';
      set.elements.preview.checked = d.preview;
      set.elements.margin_pct.value = d.margin_pct;
      set.elements.min_profit.value = (d.min_profit_minor / 100).toFixed(2);
      set.elements.ddp_fee.value = (d.ddp_fee_minor / 100).toFixed(2);
      view.querySelector('#kssvc').innerHTML = d.services.map((s) => `<label class="ks-check"><input type="checkbox" name="service" value="${esc(s.id)}"${s.on ? ' checked' : ''}><span class="ks-name"><b>${esc(s.carrier)}</b> <span class="muted">${esc(s.service)}</span></span>${s.demo ? '<span class="pill warn">Example</span>' : ''}</label>`).join('');
      view.querySelector('#kswho').innerHTML = d.updated_at ? `<span>Last saved</span> <span data-no-tr>${esc(new Date(d.updated_at).toLocaleString('en-GB'))}${d.updated_by ? ` · ${esc(d.updated_by)}` : ''}</span>` : '';
    }
    fill();

    set.addEventListener('input', () => { msg.textContent = ''; });
    set.onsubmit = async (e) => {
      e.preventDefault();
      const button = set.querySelector('button');
      const boxes = [...set.querySelectorAll('[name="service"]')];
      button.disabled = true; msg.className = ''; msg.textContent = 'Saving…';
      try {
        d = await api('/api/admin/ship', 'POST', {
          preview: set.elements.preview.checked, margin_pct: Number(set.elements.margin_pct.value),
          min_profit_minor: Math.round(Number(set.elements.min_profit.value) * 100), ddp_fee_minor: Math.round(Number(set.elements.ddp_fee.value) * 100), disabled: boxes.filter((x) => !x.checked).map((x) => x.value)
        });
        fill(); checkNumber += 1; out.textContent = ''; // the old check used the old settings
        msg.className = 'ok'; msg.textContent = 'Saved';
      } catch (err) { msg.className = 'err'; msg.textContent = err.message; } finally { button.disabled = false; }
    };

    // ---------- bookings ----------
    const STATUS = { pending_payment: 'Waiting for payment', paid: 'Paid, carrier to book', booked: 'Booked', delivered: 'Delivered', cancelled: 'Cancelled', refunding: 'Refund in progress', refunded: 'Refunded', attention: 'Needs attention' };
    const listEl = view.querySelector('#kslist'); const filter = view.querySelector('#ksfilter');
    const who = (p) => `<span data-no-tr>${esc(p.name)} · ${esc(p.phone)}${p.email ? ` · ${esc(p.email)}` : ''}<br>${esc(p.line1)}${p.line2 ? `, ${esc(p.line2)}` : ''}, ${esc(p.postal_code || '')} ${esc(p.city)}, ${esc(p.country)}</span>`;
    /** The terms of an offer and where they come from; bookings made before terms were recorded show what they were sold as. */
    const termsCell = (o) => { const t = o.terms; if (!t) return `<span class="pill" data-no-tr>${o.dap ? 'DAP' : 'DDP'}</span> <span class="muted small">No evidence on record (older booking)</span>`;
      const e = t.evidence; return `<span class="pill${t.status !== 'confirmed' ? ' bad' : t.incoterm === 'DDP' ? ' ok' : ' warn'}">${t.basis === 'no_customs' ? 'No customs charges on this route' : t.incoterm || 'Shipping terms unconfirmed'}</span>${o.reference_price ? ' <span class="pill warn">Estimate, not a live price</span>' : ''}${o.door_to_door ? ' <span class="pill">Door to door</span>' : ''}${e ? `<br><span class="muted small" data-no-tr>${esc([e.source, e.field, e.value].filter(Boolean).join(' · '))}</span>` : ''}`; };
    const refundTried = (b) => (b.events || []).some((e) => e.status === 'attention' && /^refund failed/.test(e.note || ''));
    async function loadBookings() {
      try {
        const { bookings } = await api(`/api/admin/ship/bookings${filter.value ? `?status=${encodeURIComponent(filter.value)}` : ''}`);
        listEl.innerHTML = !bookings.length ? '<p class="muted">No bookings.</p>' : bookings.map((b) => `<article class="card" data-id="${esc(b.id)}" style="margin:10px 0">
          <div class="od-head"><b dir="ltr" data-no-tr>${esc(b.ref)}</b><span class="pill${b.status === 'attention' ? ' warn' : ['paid'].includes(b.status) ? ' ok' : ''}">${esc(STATUS[b.status] || b.status)}</span></div>
          <p><b data-no-tr>${esc(b.option.carrier)}</b> <span class="muted" data-no-tr>${esc(b.option.service)}</span> · <span dir="ltr" data-no-tr>${euro(b.price_minor)}</span> · <span>Carrier cost</span> <span dir="ltr" data-no-tr>${euro(b.carrier_cost_minor ?? b.option.cost_minor)}</span>${b.demo ? ' <span class="pill warn">Example</span>' : ''}</p>
          ${b.cancel_requested_at && ['paid', 'attention'].includes(b.status) ? '<p class="warn small">The customer asked to cancel this booking.</p>' : ''}
          <dl class="kv"><dt>Sender</dt><dd>${who(b.sender)}</dd><dt>Receiver</dt><dd>${who(b.receiver)}</dd>
            <dt>Goods</dt><dd data-no-tr>${esc(b.shipment.goods.description || '—')} · ${euro(Math.round((b.shipment.goods.value || 0) * 100))} · ${b.shipment.parcels.length} × ${esc(b.shipment.chargeable_kg)} kg</dd>
            ${b.customs ? `<dt>Customs</dt><dd><span>${esc(b.customs.content_type)}</span> · <span>Made in</span> <span data-no-tr>${esc(b.customs.origin)}${b.customs.hs_code ? ` · HS ${esc(b.customs.hs_code)}` : ''}</span></dd>` : ''}
            <dt>Shipping terms</dt><dd>${termsCell(b.option)}</dd>
            ${b.tracking ? `<dt>Tracking</dt><dd dir="ltr" data-no-tr>${b.tracking.numbers.map(esc).join(', ')}</dd>` : ''}
            ${b.maltapost?.work_orders?.some(Boolean) ? `<dt>MaltaPost work order</dt><dd dir="ltr" data-no-tr>${b.maltapost.work_orders.filter(Boolean).map(esc).join(', ')}</dd>` : ''}
            ${b.track?.status ? `<dt>Tracking status</dt><dd>${window.KinanShipControl.stage(b.track.status)}</dd>` : ''}
            <dt>History</dt><dd data-no-tr>${(b.events || []).map((e) => `${esc(new Date(e.at).toLocaleString('en-GB'))} ${esc(e.status)}${e.note ? ` — ${esc(e.note)}` : ''}`).join('<br>')}</dd></dl>
          ${b.status === 'attention' && !b.tracking && !refundTried(b) ? '<p class="warn small">Look for this shipment on the carrier’s website. If it is booked there, save its tracking number here. If not, book it there or cancel and refund.</p>' : ''}
          ${b.status === 'paid' || (b.status === 'attention' && !b.tracking && !refundTried(b)) ? `<form class="ks-grid" data-manual data-incoterm="${b.status === 'attention' ? esc(b.option.terms ? b.option.incoterm : b.option.dap ? 'DAP' : 'DDP') : ''}"><label class="small">Tracking number<input name="tracking" maxlength="40" required dir="ltr"></label><label class="small">Label link (optional)<input name="label_url" maxlength="500" dir="ltr" placeholder="https://"></label><label class="small">Label file (PDF, optional)<input name="label_file" type="file" accept="application/pdf"></label><label class="small">Carrier cost in € (optional)<input name="cost" type="number" min="0" max="100000" step="0.01" dir="ltr"></label><p><button class="btn sm">Save as booked</button></p></form>` : ''}
          ${b.status === 'paid' ? `${b.option.id.startsWith('easypost:') ? '<p><button type="button" class="btn sm" data-act="auto">Buy the label through EasyPost</button></p>' : ''}
            ${b.option.id.startsWith('sendcloud:') ? `${b.customs ? `<label class="small">HS code (6, 8 or 10 digits)<input data-hs inputmode="numeric" maxlength="14" dir="ltr" value="${esc(b.customs.hs_code)}"></label>` : ''}<p><button type="button" class="btn sm" data-act="auto-sendcloud">Buy the label through Sendcloud</button></p>` : ''}
            ${b.option.id.startsWith('maltapost:') ? `${b.customs ? `<label class="small">HS code (6, 8 or 10 digits)<input data-hs inputmode="numeric" maxlength="14" dir="ltr" value="${esc(b.customs.hs_code)}"></label>` : ''}<p><button type="button" class="btn sm" data-act="malta">Create the MaltaPost work order</button></p><p class="muted small">Then pay and print the label on the eSellers website, and save its tracking number and PDF here. The customer gets both at once.</p>` : ''}
            ${b.option.id.startsWith('dhl:') ? '<p><button type="button" class="btn sm" data-act="auto-dhl">Book DHL: label + collection</button></p>' : ''}` : ''}
          ${b.pickup ? `<p class="small"><span>DHL collection</span>: <b dir="ltr" data-no-tr>${esc(b.pickup.confirmation)}</b></p>` : ''}
          <p class="row">${(b.label_urls || []).length || (b.label_docs || []).length ? `<a class="btn ghost sm" href="/api/admin/ship/bookings/${encodeURIComponent(b.id)}/label" target="_blank" rel="noopener">Label</a>` : ''}
            ${b.customs_invoice_doc ? `<a class="btn ghost sm" href="/api/admin/ship/bookings/${encodeURIComponent(b.id)}/customs-invoice" target="_blank" rel="noopener">Customs invoice</a>` : ''}
            ${b.invoice_available ? `<a class="btn ghost sm" href="/api/admin/ship/bookings/${encodeURIComponent(b.id)}/invoice?lang=${ar ? 'ar' : 'en'}" download>Invoice (PDF)</a>` : ''}
            ${b.status === 'booked' ? '<button type="button" class="btn ghost sm" data-act="delivered">Mark delivered</button>' : ''}
            ${['pending_payment', 'paid', 'attention'].includes(b.status) && !b.tracking ? '<button type="button" class="btn ghost sm" data-act="cancel">Cancel and refund</button>' : ''}</p>
          <p class="err small" data-msg role="alert"></p></article>`).join('');
      } catch (err) { listEl.innerHTML = `<p class="err" role="alert">${esc(err.message)}</p>`; }
    }
    filter.onchange = loadBookings;
    listEl.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-act]'); if (!btn) return;
      const card = btn.closest('[data-id]'); const id = card.dataset.id; const msg = card.querySelector('[data-msg]');
      const act = btn.dataset.act;
      if (act === 'cancel' && !confirm('Cancel this booking? A paid booking is refunded in full.')) return;
      if (act === 'auto' && !confirm('Buy the label now? EasyPost charges the account.')) return;
      if (act === 'auto-sendcloud' && !confirm('Buy the label now? Sendcloud charges the account.')) return;
      if (act === 'auto-dhl' && !confirm('Book DHL now? DHL charges the account and sends a courier to the sender.')) return;
      btn.disabled = true; msg.textContent = '';
      try {
        if (act === 'auto' || act === 'auto-dhl') await api(`/api/admin/ship/bookings/${id}/book`, 'POST', { auto: true });
        else if (act === 'auto-sendcloud') await api(`/api/admin/ship/bookings/${id}/book`, 'POST', { auto: true, hs_code: card.querySelector('[data-hs]')?.value });
        else if (act === 'malta') {
          const hs_code = card.querySelector('[data-hs]')?.value;
          try { await api(`/api/admin/ship/bookings/${id}/book`, 'POST', { auto: true, hs_code }); }
          catch (err) { if (!/last try got no answer/.test(err.message) || !confirm(`${KinanLang.t('The last try got no answer.')} ${KinanLang.t('Did you check on the eSellers website that there is no work order for this parcel?')}`)) throw err; await api(`/api/admin/ship/bookings/${id}/book`, 'POST', { auto: true, again: true, hs_code }); }
        }
        else if (act === 'delivered') await api(`/api/admin/ship/bookings/${id}/delivered`, 'POST', {});
        else {
          try { await api(`/api/admin/ship/bookings/${id}/cancel`, 'POST', {}); }
          catch (err) { if (!/check with the carrier/.test(err.message) || !confirm(KinanLang.t('Did you check with the carrier (MyDHL, EasyPost, Sendcloud or MaltaPost eSellers) that nothing is booked?'))) throw err; await api(`/api/admin/ship/bookings/${id}/cancel`, 'POST', { checked_carrier: true }); }
        }
        await loadBookings();
      } catch (err) { msg.textContent = err.message; btn.disabled = false; }
    });
    listEl.addEventListener('submit', async (e) => {
      const f = e.target.closest('[data-manual]'); if (!f) return;
      e.preventDefault();
      const card = f.closest('[data-id]'); const msg = card.querySelector('[data-msg]');
      const incoterm = f.dataset.incoterm || undefined;
      if (incoterm && !confirm(`${KinanLang.t('Is the shipment booked with the terms the customer accepted?')} (${incoterm})`)) return;
      const cost = f.elements.cost.value === '' ? undefined : Math.round(Number(f.elements.cost.value) * 100);
      try {
        const file = f.elements.label_file.files[0];
        const pdf = file && await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = () => no(new Error('Could not read the file')); r.readAsDataURL(file); });
        await api(`/api/admin/ship/bookings/${card.dataset.id}/book`, 'POST', { tracking: f.elements.tracking.value, label_url: f.elements.label_url.value || undefined, label_pdf: pdf || undefined, cost_minor: cost, incoterm }); await loadBookings(); }
      catch (err) { msg.textContent = err.message; }
    });
    loadBookings();

    check.addEventListener('input', () => { checkNumber += 1; out.textContent = ''; });
    check.onsubmit = async (e) => {
      e.preventDefault();
      const mine = ++checkNumber; const f = Object.fromEntries(new FormData(check));
      out.innerHTML = '<p class="muted">Comparing prices…</p>';
      try {
        const q = await api('/api/admin/ship/check', 'POST', {
          from: { country: f.from, city: f.from_city }, to: { country: f.to, city: f.to_city },
          parcels: [{ weight_kg: f.weight_kg, length_cm: f.length_cm, width_cm: f.width_cm, height_cm: f.height_cm }],
          goods: { value: f.goods_value, description: f.goods_description, items: 1 }, wish: f.wish, deadline_days: Number(f.deadline_days) || undefined, want_terms: f.want_terms || undefined
        });
        if (mine !== checkNumber) return;
        const dutiesIn = q.customs_expected && q.options.some((o) => o.incoterm === 'DDP');
        out.innerHTML = !q.options.length ? '<p>No offers for this shipment with the current settings.</p>' : `${q.demo ? '<p class="warn">These are example prices, not real offers.</p>' : ''}
          <div class="scroll"><table><thead><tr><th>Carrier</th><th>Carrier cost</th><th>Our profit</th><th>Duties and taxes</th><th>Customer price</th></tr></thead><tbody>${q.options.map((o) => `<tr>
            <td><b>${esc(o.carrier)}</b><br><span class="muted">${esc(o.service)}</span><br><span class="muted">${days(o)}</span><br><span class="muted small">${SOURCE[o.price_source]}</span>${o.best_value ? ' <span class="pill ok">Best value</span>' : ''}<br>${termsCell(o)}</td>${[o.cost_minor, o.profit_minor, o.duties_taxes_minor, o.price_minor].map((x, i) => `<td data-no-tr>${i === 3 ? '<b dir="ltr">' : '<span dir="ltr">'}${euro(x)}${i === 3 ? '</b>' : '</span>'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
          ${q.recommended?.option_id ? `<p class="small"><b>Recommended</b>: <span data-no-tr>${esc(((r) => `${r.carrier} · ${r.service}`)(q.options.find((o) => o.id === q.recommended.option_id)))}</span>${q.recommended.reasons.includes('route_priority_or_reliability') ? ' <span class="muted">(your route priority or on-time record decided)</span>' : ''}</p>` : `<p class="small">${WHY[q.recommended?.reasons[0]] || ''}</p>`}
          ${dutiesIn ? '<p class="muted small">Duty and tax are paid by Kinan on DDP offers and included in their customer price.</p>' : ''}
          ${q.excluded.not_door_to_door + q.excluded.not_ddp ? `<p class="muted small"><span>Left out</span>: <span data-no-tr>${q.excluded.not_door_to_door + q.excluded.not_ddp}</span> <span>(the carrier does not collect the parcel)</span></p>` : ''}`;
      } catch (err) { if (mine === checkNumber) out.innerHTML = `<p class="err" role="alert">${esc(err.message)}</p>`; }
    };
  }
  // Go-live checklist (GET /api/admin/ship/readiness): one fixed sentence per item and state, so the Arabic page translates it
  const READY = {
    stripe: { ok: ['Card payments', 'Stripe is connected with the live key.'],
      todo: (x) => x.mode === 'test' ? ['Card payments', 'Stripe uses a test key: no real money is taken.', 'Set the live STRIPE_SECRET_KEY in Render when you open to customers.']
        : ['Card payments', 'Not connected: payments are demo only.', 'Set STRIPE_SECRET_KEY in Render on this service.'] },
    stripe_webhook: { ok: ['Payment confirmation', 'Stripe confirms payments to Kinan.'], todo: ['Payment confirmation', 'Not set.', 'Set STRIPE_WEBHOOK_SECRET in Render on this service.'] },
    dhl_rates: { ok: ['DHL Express prices (MyDHL API)', 'DHL answers with prices on every sample route.'],
      todo: (x) => x.missing ? ['DHL Express prices (MyDHL API)', 'Waiting for DHL: the MyDHL API is not connected yet.', 'When DHL sends the MyDHL API key, secret and account number, set DHL_API_KEY, DHL_API_SECRET and DHL_ACCOUNT in Render on both services (add DHL_TEST=1 while they are test keys), then press Run check now.']
        : !x.routes ? ['DHL Express prices (MyDHL API)', 'Keys are set but not checked yet.', 'Press Run check now.']
          : ['DHL Express prices (MyDHL API)', 'Some routes have no DHL price.', 'Ask DHL to allow these routes and duties paid by Kinan (DD) on the account.'] },
    dhl_booking: { ok: ['DHL automatic booking', 'On: one button books DHL, prints the label and customs invoice and orders the collection.'],
      todo: ['DHL automatic booking', 'Off: book with DHL yourself and enter the tracking number.', 'After a test booking works, set DHL_LABELS=1 in Render on this service.'] },
    dhl_tracking: { ok: ['DHL live tracking', 'On: customers see each step of the journey.'],
      todo: (x) => x.checked === false ? ['DHL live tracking', 'DHL refused the key.', 'Check the KINAN SHIP app key in the DHL developer portal.']
        : ['DHL live tracking', 'Waiting for DHL to approve the KINAN SHIP app.', 'Copy the app\'s API key into DHL_TRACKING_API_KEY in Render on both services.'] },
    easypost: { ok: ['EasyPost (optional)', 'Offers with confirmed shipping terms are shown.'],
      info: (x) => x.configured ? ['EasyPost (optional)', 'Connected, but no offer from the UK has confirmed shipping terms.', 'EasyPost does not state who pays duties on its rates. Ask EasyPost how to confirm DDP for each service, or leave it as it is.']
        : ['EasyPost (optional)', 'Not set. Not needed when DHL is connected.'] },
    email: { ok: ['Emails', 'Customers receive the invoice and booking emails.'], todo: ['Emails', 'Not set: customers get no emails.', 'Set BREVO_API_KEY and MAIL_FROM in Render on this service.'] },
    tax: { ok: ['Tax prepaid at sale', 'Registered. An offer is DDP only when its carrier confirms it.'], info: ['Tax prepaid at sale', 'EU IOSS and UK VAT are not set. This is optional.'] },
    stamp: { ok: ['Company stamp', 'Printed on paid invoices.'], todo: ['Company stamp', 'Off: the company name or number does not match.', 'Check the company name and number in the server settings.'] },
    preview: { ok: ['Staff preview', 'On: staff can open Kinan Ship and test a booking.'], todo: ['Staff preview', 'Off.', 'Turn on "Let staff open the Kinan Ship preview" below to test a booking.'] }
  };
  const MARK = { ok: ['✓', 'ok', 'Done'], todo: ['!', 'warn', 'To do'], info: ['i', '', 'Optional'] };

  function readiness(view, api, esc) {
    const list = view.querySelector('#ksreadylist'); const state = view.querySelector('#ksreadystate'); const btn = view.querySelector('#ksreadycheck');
    const show = (r) => {
      state.innerHTML = r.ready ? '<span class="pill ok">Ready</span>' : '<span class="pill warn">Not ready yet</span>';
      list.innerHTML = r.items.map((x) => {
        const t = READY[x.id]?.[x.state]; if (!t) return '';
        const [title, text, next] = typeof t === 'function' ? t(x) : t; const [icon, cls, label] = MARK[x.state];
        const facts = [x.mode && x.mode !== 'demo' ? x.mode : '', x.env || '', x.key_mode || '', (x.missing || []).join(', ')].filter(Boolean);
        const routes = (x.routes || []).map((rt) => `<li data-no-tr>${esc(rt.route)}: ${rt.ok ? `✓ ${rt.offers}` : `✗ ${esc(rt.error || 'no DHL products offered')}`}</li>`).join('');
        return `<li class="ks-ready-item"><span class="pill ${cls}" aria-label="${label}">${icon}</span><div><b>${title}</b>${facts.length ? ` <span class="muted small" data-no-tr>(${esc(facts.join(' · '))})</span>` : ''}
          <div class="small">${text}</div>${routes ? `<ul class="small">${routes}</ul>` : ''}${next ? `<div class="small"><span class="muted">Next step:</span> <span>${next}</span></div>` : ''}</div></li>`;
      }).join('');
    };
    const load = async (run) => {
      btn.disabled = true;
      try { show(await (run ? api('/api/admin/ship/readiness/check', 'POST', {}) : api('/api/admin/ship/readiness'))); }
      catch (e) { list.innerHTML = `<li class="small" role="alert">${esc(e.message)}</li>`; }
      finally { btn.disabled = false; }
    };
    btn.addEventListener('click', () => load(true));
    load(false);
  }

  return { render };
})();
