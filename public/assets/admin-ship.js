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
    const names = d.countries.map(([code, en, arName]) => [code, ar ? arName : en]).sort((a, b) => a[1].localeCompare(b[1], ar ? 'ar' : 'en'));
    const country = (name, label, chosen) => `<label class="small">${label}<select name="${name}">${names.map(([code, n]) => `<option value="${esc(code)}" data-no-tr${code === chosen ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label>`;
    const number = (name, label, value, max) => `<label class="small">${label}<input name="${name}" type="number" inputmode="decimal" min="0.1" max="${max}" step="any" value="${value}" required></label>`;

    view.innerHTML = `
      <section class="card"><div class="od-head"><h2 style="margin:0">Status</h2><span id="ksstate"></span></div>
        <dl class="kv"><dt>Customers</dt><dd>Closed. Customers cannot open it until a real carrier is connected.</dd>
          <dt>Carrier connection</dt><dd>${d.live_providers ? 'Connected' : 'Not connected. Prices are examples only.'}</dd>
          <dt>Carriers</dt><dd>${d.carriers.map((c) => `<span class="pill${c.connected ? ' ok' : ''}" data-no-tr>${esc(c.name)}</span>`).join(' ')}</dd>
          <dt>Delivery terms</dt><dd>Door to door, delivered duty paid (DDP) on every offer</dd>
          <dt>Tax prepaid at sale</dt><dd><span>EU IOSS</span>: <span>${d.ddp.eu_ioss ? 'Registered' : 'Not set'}</span> · <span>UK VAT</span>: <span>${d.ddp.uk_vat ? 'Registered' : 'Not set'}</span></dd>
          <dt>Booking and payment</dt><dd>Not built yet</dd></dl></section>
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
          ${number('weight_kg', 'Weight (kg)', 3, 70)}${number('length_cm', 'Length (cm)', 30, 270)}${number('width_cm', 'Width (cm)', 20, 270)}${number('height_cm', 'Height (cm)', 15, 270)}</div>
        <p><button class="btn">Check prices</button></p><div id="ksout" aria-live="polite"></div></form>`;

    const set = view.querySelector('#ksset'); const msg = view.querySelector('#ksmsg');
    const check = view.querySelector('#kscheck'); const out = view.querySelector('#ksout');
    let checkNumber = 0;

    function fill() {
      view.querySelector('#ksstate').innerHTML = d.open_to_all ? '<span class="pill warn">Open to everyone on this server (development)</span>'
        : d.preview ? '<span class="pill ok">Staff preview on</span> <a class="btn ghost sm" href="/ship" target="_blank" rel="noopener">Open Kinan Ship</a>' : '<span class="pill">Off</span>';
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

    check.addEventListener('input', () => { checkNumber += 1; out.textContent = ''; });
    check.onsubmit = async (e) => {
      e.preventDefault();
      const mine = ++checkNumber; const f = Object.fromEntries(new FormData(check));
      out.innerHTML = '<p class="muted">Comparing prices…</p>';
      try {
        const q = await api('/api/admin/ship/check', 'POST', {
          from: { country: f.from, city: f.from_city }, to: { country: f.to, city: f.to_city },
          parcels: [{ weight_kg: f.weight_kg, length_cm: f.length_cm, width_cm: f.width_cm, height_cm: f.height_cm }],
          goods: { value: f.goods_value, description: f.goods_description, items: 1 }
        });
        if (mine !== checkNumber) return;
        out.innerHTML = !q.options.length ? '<p>No offers for this shipment with the current settings.</p>' : `${q.demo ? '<p class="warn">These are example prices, not real offers.</p>' : ''}
          <div class="scroll"><table><thead><tr><th>Carrier</th><th>Carrier cost</th><th>Our profit</th><th>Duties and taxes</th><th>Customer price</th></tr></thead><tbody>${q.options.map((o) => `<tr>
            <td><b>${esc(o.carrier)}</b><br><span class="muted">${esc(o.service)}</span><br><span class="muted">${days(o)}</span></td>${[o.cost_minor, o.profit_minor, o.duties_taxes_minor, o.price_minor].map((x, i) => `<td data-no-tr>${i === 3 ? '<b dir="ltr">' : '<span dir="ltr">'}${euro(x)}${i === 3 ? '</b>' : '</span>'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
          ${q.customs_expected ? '<p class="muted small">Duty and tax are paid by Kinan (DDP) and included in the customer price.</p>' : ''}
          ${q.excluded.not_door_to_door + q.excluded.not_ddp ? `<p class="muted small"><span>Left out</span>: <span data-no-tr>${q.excluded.not_door_to_door + q.excluded.not_ddp}</span> <span>(not door to door, or not DDP on this route)</span></p>` : ''}`;
      } catch (err) { if (mine === checkNumber) out.innerHTML = `<p class="err" role="alert">${esc(err.message)}</p>`; }
    };
  }
  return { render };
})();
