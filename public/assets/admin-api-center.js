// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* Admin → API Control Center: partners and keys, usage and logs, services and prices, warehouses, shipping providers,
   webhooks and a developer page. English labels; Arabic comes from i18n-staff.js. Records are marked data-no-tr. */
'use strict';
window.KinanApiCenter = (() => {
  const ROOT = '/api/admin/api-center';
  const TABS = [['partners', 'Partners and keys'], ['usage', 'Usage and logs'], ['services', 'Services and prices'], ['warehouse', 'Warehouses'], ['shipping', 'Shipping providers'], ['webhooks', 'Webhooks'], ['developers', 'Developers']];
  const SCOPE = { 'products:read': 'Read products', 'products:import': 'Import products', 'warehouse:read': 'Read warehouse', 'warehouse:write': 'Manage parcels', 'orders:read': 'Read orders', 'orders:create': 'Create and cancel orders', 'shipping:quote': 'Get shipping prices', 'shipping:create': 'Create shipments', 'reels:read': 'Read reels', 'reels:write': 'Make reels', 'wallet:read': 'Read wallet', 'webhooks:manage': 'Manage webhooks' };
  const MODULE = { products: 'Products', warehouse: 'Warehouse', orders: 'Orders', shipping: 'Shipping', reels: 'Reels', wallet: 'Wallet', webhooks: 'Webhooks' };
  const SERVICE = { qc: 'Quality check', photos: 'Photos', repack: 'Repacking', measure: 'Measuring', consolidation: 'Consolidation', consolidate: 'Consolidation' };
  const STATE = { active: 'Active', suspended: 'Paused', expected: 'Expected', stored: 'In stock', problem: 'Problem', allocated: 'In an order', consolidated: 'Consolidated', shipped: 'Shipped', cancelled: 'Cancelled', pending: 'Waiting', dead: 'Failed', disabled: 'Disabled', pending_verification: 'Not verified', label_created: 'Label created', in_transit: 'On its way', out_for_delivery: 'Out for delivery', delivered: 'Delivered', exception: 'Problem', voided: 'Cancelled' };
  const PROBLEM = { off: ['The public API is switched off', 'It opens on this server when PUBLIC_API_ENABLED=1 is set in Render. Nothing is reachable until then.'], database: ['The public API needs PostgreSQL', 'This server runs without a database connection (DATABASE_URL).'] };
  const confirm = (text) => window.confirm(window.KinanLang ? KinanLang.t(text) : text);
  let tab = 'partners'; let shown = null; // `shown`: a new key or secret, visible until the admin hides it

  async function render(view, api, esc) {
    const get = (p) => api(ROOT + p); const post = (p, b = {}) => api(ROOT + p, 'POST', b); const patch = (p, b) => api(ROOT + p, 'PATCH', b); const del = (p) => api(ROOT + p, 'DELETE');
    const raw = (s) => `<bdi data-no-tr>${esc(s ?? '—')}</bdi>`; const code = (s) => `<code dir="ltr" data-no-tr>${esc(s ?? '—')}</code>`;
    const ltr = (s) => `<bdi dir="ltr" data-no-tr>${esc(s)}</bdi>`;
    const when = (d) => (d ? `<span dir="ltr" data-no-tr>${esc(new Date(d).toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'short' }))}</span>` : '—');
    const euro = (m) => `<span dir="ltr" data-no-tr>${new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'EUR' }).format((m || 0) / 100)}</span>`;
    const pill = (s) => `<span class="pill ${['active', 'stored', 'delivered'].includes(s) ? 'ok' : ['suspended', 'problem', 'dead', 'disabled', 'exception'].includes(s) ? 'bad' : ['expected', 'pending', 'pending_verification'].includes(s) ? 'warn' : ''}">${STATE[s] || esc(s)}</span>`;
    const envPill = (e) => (['production', 'live'].includes(e) ? '<span class="pill warn">Production</span>' : '<span class="pill">Sandbox</span>');
    const field = (name, label, value = '', o = {}) => `<label class="small"><span>${label}</span><input name="${name}" value="${esc(value ?? '')}" ${o.type ? `type="${o.type}"` : ''} ${o.attrs || ''}></label>`;
    const num = (name, label, value, o = {}) => field(name, label, value, { type: 'number', attrs: `inputmode="decimal" min="${o.min ?? 0}" step="${o.step || 1}" ${o.max ? `max="${o.max}"` : ''} ${o.optional ? '' : 'required'}` });
    const choice = (name, label, list, value) => `<label class="small"><span>${label}</span><select name="${name}">${list.map(([v, t, keep]) => `<option value="${esc(v)}"${v === value ? ' selected' : ''}${keep ? ' data-no-tr' : ''}>${keep ? esc(t) : t}</option>`).join('')}</select></label>`;
    const box = (name, value, label, on) => `<label class="ks-check"><input type="checkbox" name="${name}" value="${esc(value)}"${on ? ' checked' : ''}><span>${label}</span></label>`;
    const table = (heads, rows, none) => (rows.length ? `<div class="scroll"><table><thead><tr>${heads.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td class="n">${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : `<p class="muted">${none}</p>`);
    const ENVS = [['sandbox', 'Sandbox'], ['production', 'Production']];

    let d = await get('');
    if (!d.enabled) { const [title, text] = PROBLEM[d.reason] || PROBLEM.off; view.innerHTML = `<section class="card"><h2>${title}</h2><p class="muted">${text}</p></section>`; return; }
    view.innerHTML = `<div class="apic"><nav class="kb-tabs" aria-label="API Control Center">${TABS.map(([id, t]) => `<button type="button" data-tab="${id}">${t}</button>`).join('')}</nav><p class="err" id="apicerr" role="alert" hidden></p><div id="apicbody"></div><dialog class="apicdlg"><form class="dlg"></form></dialog></div>`;
    const wrap = view.querySelector('.apic'); const body = view.querySelector('#apicbody'); const err = view.querySelector('#apicerr'); const dlg = view.querySelector('dialog');
    const fail = (e) => { err.textContent = e ? e.message : ''; err.hidden = !e; if (e) err.scrollIntoView({ block: 'nearest' }); };
    const data = (f) => Object.fromEntries(new FormData(f));
    /** Run an action with the button locked; show the reason when it fails. */
    async function act(btn, fn) { if (btn) btn.disabled = true; fail(null); try { return await fn(); } catch (e) { fail(e); return undefined; } finally { if (btn && btn.isConnected) btn.disabled = false; } }
    /** A small form in a dialog. `save(values, form)` throws to keep it open. */
    function ask(title, html, label, save) {
      const f = dlg.querySelector('form'); f.innerHTML = `<h2 style="margin:0">${title}</h2>${html}<p class="err small" role="alert" hidden></p><div class="row"><button class="btn">${label}</button><button type="button" class="btn ghost" data-close>Close</button></div>`;
      f.querySelector('[data-close]').onclick = () => dlg.close();
      f.onsubmit = async (e) => { e.preventDefault(); const b = f.querySelector('.btn'); const m = f.querySelector('.err'); b.disabled = true; m.hidden = true; try { await save(data(f), f); dlg.close(); } catch (x) { m.textContent = x.message; m.hidden = false; } finally { b.disabled = false; } };
      dlg.showModal();
    }
    const reload = async () => { d = await get(''); await open(tab); };
    let turn = 0;
    async function open(id) {
      const mine = ++turn; tab = id; fail(null);
      for (const b of wrap.querySelectorAll('[data-tab]')) { b.classList.toggle('on', b.dataset.tab === id); if (b.dataset.tab === id) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }
      const next = document.createElement('div'); next.className = 'stack';
      try { await PAGES[id](next); if (mine === turn) body.replaceChildren(next); } catch (e) { if (mine === turn) { body.replaceChildren(); fail(e); } }
    }
    wrap.querySelector('nav').onclick = (e) => { const b = e.target.closest('[data-tab]'); if (b) open(b.dataset.tab); };

    // ---------- partners and keys ----------
    const partnerForm = (p = {}) => `<div class="ks-grid">${field('name', 'Company name', p.name, { attrs: 'required minlength="2" maxlength="120"' })}${field('contact_email', 'Contact e-mail', p.contact_email, { type: 'email' })}${field('country', 'Country code', p.country, { attrs: 'maxlength="2" placeholder="DE" dir="ltr"' })}${num('markup_pct', 'Extra markup on products (%)', p.markup_pct, { optional: true, step: 0.1, max: 500 })}</div>${field('notes', 'Notes', p.notes, { attrs: 'maxlength="600"' })}`;
    const partnerBody = (v) => ({ ...v, markup_pct: v.markup_pct === '' ? null : Number(v.markup_pct) });
    const keyForm = (k) => `<div class="ks-grid">${k ? '' : choice('environment', 'Environment', d.live_enabled ? ENVS : ENVS.slice(0, 1), 'sandbox')}${field('label', 'Name of the key', k?.label, { attrs: 'maxlength="60"' })}${num('rate_per_min', 'Requests per minute', k?.rate_per_min ?? d.configs.limits.default_rate_per_min, { min: 1 })}${num('daily_quota', 'Requests per day', k?.daily_quota ?? d.configs.limits.default_daily_quota, { min: 1 })}</div>
      ${field('ip_allowlist', 'Allowed IP addresses (optional)', (k?.ip_allowlist || []).join(', '), { attrs: 'dir="ltr" placeholder="203.0.113.7, 198.51.100.0/24"' })}<div><b class="small">Permissions</b><div class="scopes">${d.scopes.map((s) => box('scopes', s, SCOPE[s] || esc(s), !k || k.scopes.includes(s))).join('')}</div></div>`;
    const keyBody = (v, f) => ({ ...v, rate_per_min: Number(v.rate_per_min), daily_quota: Number(v.daily_quota), scopes: [...f.querySelectorAll('[name="scopes"]:checked')].map((x) => x.value) });
    const secretBox = () => (shown ? `<section class="secret" role="status"><b>Copy these now. They are not shown again.</b>${shown.api_key ? `<div><span>API key</span>: ${code(shown.api_key)}</div>` : ''}<div><span>API secret</span>: ${code(shown.api_secret)}</div><div class="row"><button type="button" class="btn sm" data-act="copy">Copy</button><button type="button" class="btn ghost sm" data-act="hide">I have saved them</button></div></section>` : '');
    const PAGES = {
      partners: async (el) => {
        const draw = () => {
          el.innerHTML = `${secretBox()}<div class="od-head"><p class="muted" style="margin:0">Each partner has its own products, parcels, orders and wallet. Sandbox keys never touch real money or suppliers.</p><button type="button" class="btn" data-act="add">Add partner</button></div>${d.live_enabled ? '' : '<p class="muted small">Production keys are switched off on this server.</p>'}
          ${d.partners.map((p) => `<section class="card" data-partner="${esc(p.id)}"><div class="od-head"><div><h2 data-no-tr>${esc(p.name)}</h2><span class="muted small"><span>Suite code</span> ${code(p.suite_code)}${p.contact_email ? ` · ${raw(p.contact_email)}` : ''}</span></div>${pill(p.status)}</div>
            <div class="stack" style="gap:8px">${p.keys.map((k) => `<div class="keyrow" data-key="${esc(k.id)}"><div class="row"><span><b data-no-tr>${esc(k.label || k.prefix)}</b> ${code(`${k.prefix}…`)}</span><span>${envPill(k.environment)} ${pill(k.status)}</span></div>
              <span class="muted small"><span>Today</span>: ${raw(`${k.requests_today} / ${k.daily_quota}`)} · <span>Per minute</span>: ${raw(k.rate_per_min)} · <span>Last used</span>: ${when(k.last_used_at)}${k.ip_allowlist.length ? ` · <span>IP list</span>: ${raw(k.ip_allowlist.length)}` : ''}</span>
              <div class="row" style="justify-content:flex-start"><button type="button" class="btn ghost sm" data-act="editkey">Edit</button><button type="button" class="btn ghost sm" data-act="togglekey">${k.status === 'active' ? 'Pause' : 'Activate'}</button><button type="button" class="btn ghost sm" data-act="rotate">New secret</button><button type="button" class="btn ghost sm bad" data-act="delkey">Delete</button></div></div>`).join('') || '<p class="muted small">No keys yet.</p>'}</div>
            <p class="row" style="margin:12px 0 0"><button type="button" class="btn sm" data-act="addkey">Create key</button><button type="button" class="btn ghost sm" data-act="wallet">Wallet</button><button type="button" class="btn ghost sm" data-act="edit">Edit partner</button><button type="button" class="btn ghost sm" data-act="toggle">${p.status === 'active' ? 'Pause' : 'Activate'}</button><button type="button" class="btn ghost sm bad" data-act="del">Delete</button></p></section>`).join('') || '<section class="card"><p class="muted" style="margin:0">No partners yet. Add the first one to create a sandbox key.</p></section>'}`;
        };
        draw();
        el.onclick = (e) => {
          const b = e.target.closest('[data-act]'); if (!b) return; const p = d.partners.find((x) => x.id === b.closest('[data-partner]')?.dataset.partner); const k = p?.keys.find((x) => x.id === b.closest('[data-key]')?.dataset.key); const a = b.dataset.act;
          if (a === 'hide') { shown = null; draw(); } else if (a === 'copy') act(b, async () => { await navigator.clipboard.writeText([shown.api_key && `KINAN_API_KEY=${shown.api_key}`, `KINAN_API_SECRET=${shown.api_secret}`].filter(Boolean).join('\n')); b.textContent = 'Copied'; });
          else if (a === 'add') ask('Add partner', partnerForm(), 'Add partner', async (v) => { await post('/partners', partnerBody(v)); await reload(); });
          else if (a === 'edit') ask('Edit partner', partnerForm(p), 'Save', async (v) => { await patch(`/partners/${p.id}`, partnerBody(v)); await reload(); });
          else if (a === 'toggle') { if (p.status === 'active' && !confirm('Pause this partner? All its keys stop working at once.')) return; act(b, async () => { await patch(`/partners/${p.id}`, { status: p.status === 'active' ? 'suspended' : 'active' }); await reload(); }); }
          else if (a === 'del') { if (confirm('Delete this partner? Its keys stop working for good. Orders, wallet entries and logs are kept.')) act(b, async () => { await del(`/partners/${p.id}`); await reload(); }); }
          else if (a === 'addkey') ask('Create key', keyForm(), 'Create key', async (v, f) => { shown = await post(`/partners/${p.id}/keys`, keyBody(v, f)); await reload(); body.scrollIntoView({ block: 'start' }); });
          else if (a === 'editkey') ask('Edit key', keyForm(k), 'Save', async (v, f) => { await patch(`/keys/${k.id}`, keyBody(v, f)); await reload(); });
          else if (a === 'togglekey') { if (k.status === 'active' && !confirm('Pause this key? Requests with it are refused until you activate it again.')) return; act(b, async () => { await patch(`/keys/${k.id}`, { status: k.status === 'active' ? 'suspended' : 'active' }); await reload(); }); }
          else if (a === 'rotate') { if (confirm('Create a new secret? The old one stops working at once.')) act(b, async () => { shown = await post(`/keys/${k.id}/rotate`); await reload(); body.scrollIntoView({ block: 'start' }); }); }
          else if (a === 'delkey') { if (confirm('Delete this key for good?')) act(b, async () => { await del(`/keys/${k.id}`); await reload(); }); }
          else if (a === 'wallet') walletOf(p, 'sandbox', b);
        };
      },
      usage: async (el) => {
        const f = { days: '7', environment: '' };
        el.innerHTML = `<section class="card"><form class="ks-grid" data-f="stats">${choice('days', 'Period', [['1', 'Last 24 hours'], ['7', 'Last 7 days'], ['30', 'Last 30 days'], ['90', 'Last 90 days']], f.days)}${choice('environment', 'Environment', [['', 'All'], ...ENVS], '')}</form></section><div data-stats class="stack"></div>
          <section class="card"><h2>Request log</h2><p class="muted small">Keys, secrets, names and addresses are never stored here. Older entries are deleted automatically.</p>
          <form class="ks-grid" data-f="logs">${choice('key_id', 'Key', [['', 'All'], ...d.partners.flatMap((p) => p.keys.map((k) => [k.id, `${p.name} · ${k.label || k.prefix}`, true]))], '')}${field('path', 'Path contains', '', { attrs: 'dir="ltr" placeholder="/orders"' })}${choice('status', 'Status', [['', 'All'], ['2xx', 'Successful (2xx)'], ['4xx', 'Refused (4xx)'], ['5xx', 'Server errors (5xx)'], ...['401', '403', '404', '409', '422', '429', '503'].map((s) => [s, s, true])], '')}${field('from', 'From', '', { type: 'date' })}${field('to', 'Until', '', { type: 'date' })}<button class="btn">Show</button></form><div data-logs style="margin-top:12px"></div></section>`;
        const stats = async () => {
          const s = await get(`/stats?${new URLSearchParams(data(el.querySelector('[data-f="stats"]')))}`); const max = Math.max(1, ...s.daily.map((x) => x.requests));
          el.querySelector('[data-stats]').innerHTML = `<div class="kpis"><div class="kpi"><b data-no-tr>${s.requests.toLocaleString('en-GB')}</b><span>Requests</span></div><div class="kpi"><b data-no-tr>${s.success_rate === null ? '—' : `${s.success_rate}%`}</b><span>Successful</span></div><div class="kpi"><b data-no-tr>${s.client_errors.toLocaleString('en-GB')}</b><span>Refused (4xx)</span></div><div class="kpi${s.server_errors ? ' kpi-bad' : ''}"><b data-no-tr>${s.server_errors.toLocaleString('en-GB')}</b><span>Server errors (5xx)</span></div><div class="kpi"><b data-no-tr><bdi dir="ltr">${s.p95_ms} ms</bdi></b><span>95% answered within</span></div></div>
            ${s.daily.length > 1 ? `<section class="card"><h2>Requests per day</h2><div class="chart" dir="ltr"><span class="tip" aria-live="polite" data-no-tr></span>${s.daily.map((x) => `<button type="button" data-tip="${esc(`${x.day}: ${x.requests}`)}" aria-label="${esc(`${x.day}: ${x.requests}`)}"><i style="height:${Math.round((x.requests / max) * 100)}%"></i></button>`).join('')}</div><div class="axis" dir="ltr" data-no-tr><span>${esc(s.daily[0].day)}</span><span>${esc(s.daily.at(-1).day)}</span></div><details><summary class="small">Show as a table</summary>${table(['Day', 'Requests', 'Errors'], s.daily.map((x) => [raw(x.day), raw(x.requests), raw(x.errors)]), '')}</details></section>` : ''}
            <div class="kb-two"><section class="card"><h2>Slowest endpoints</h2>${table(['Endpoint', '95% within', 'Requests', 'Errors'], s.slowest.map((x) => [code(`${x.method} ${x.route}`), ltr(`${x.p95_ms} ms`), raw(x.requests), raw(x.errors)]), 'No requests in this period.')}</section>
            <section class="card"><h2>Most active partners</h2>${table(['Partner', 'Requests', 'Errors', 'Last request'], s.top_partners.map((x) => [raw(x.name), raw(x.requests), raw(x.errors), when(x.last_at)]), 'No requests in this period.')}<h3>Most common errors</h3>${table(['Code', 'Status', 'Count'], s.top_errors.map((x) => [code(x.code), raw(x.status), raw(x.n)]), 'No errors in this period.')}</section></div>`;
          const tip = el.querySelector('.tip'); const show = (e) => { const b = e.target.closest('[data-tip]'); if (b) tip.textContent = b.dataset.tip; }; const chart = el.querySelector('.chart'); if (chart) { chart.addEventListener('pointerover', show); chart.addEventListener('focusin', show); chart.addEventListener('pointerleave', () => { tip.textContent = ''; }); }
        };
        let rows = [];
        const logs = async (before) => {
          const q = Object.fromEntries(Object.entries(data(el.querySelector('[data-f="logs"]'))).filter(([, v]) => v)); const r = await get(`/logs?${new URLSearchParams({ ...q, ...(before ? { before } : {}) })}`); rows = before ? [...rows, ...r.data] : r.data;
          el.querySelector('[data-logs]').innerHTML = `${table(['Time', 'Partner', 'Request', 'Status', 'Duration', ''], rows.map((l, i) => [when(l.created_at), `${raw(l.partner_name)}<br><span class="muted small" data-no-tr>${esc(l.key_label || l.key_prefix || '')}</span>`, code(`${l.method} ${l.path}`), `<span class="pill ${l.status < 400 ? 'ok' : l.status < 500 ? 'warn' : 'bad'}" data-no-tr>${l.status}</span>`, ltr(`${l.duration_ms} ms`), `<button type="button" class="btn ghost sm" data-log="${i}">Details</button>`]), 'No requests match.')}${r.next_before ? `<p><button type="button" class="btn ghost" data-more="${esc(r.next_before)}">Show older</button></p>` : ''}`;
        };
        el.querySelector('[data-f="stats"]').onchange = () => act(null, stats);
        el.querySelector('[data-f="logs"]').onsubmit = (e) => { e.preventDefault(); act(e.submitter, () => logs()); };
        el.onclick = (e) => {
          const m = e.target.closest('[data-more]'); if (m) { act(m, () => logs(m.dataset.more)); return; } const b = e.target.closest('[data-log]'); if (!b) return; const l = rows[Number(b.dataset.log)];
          ask('Request details', `<dl class="kv"><dt>Request ID</dt><dd>${code(l.request_id)}</dd><dt>Endpoint</dt><dd>${code(`${l.method} ${l.route}`)}</dd><dt>Status</dt><dd>${raw(`${l.status}${l.error_code ? ` · ${l.error_code}` : ''}`)}</dd><dt>Address (shortened)</dt><dd>${raw(l.ip)}</dd><dt>Program</dt><dd>${raw(l.user_agent)}</dd></dl><b class="small">Request</b><pre dir="ltr" data-no-tr>${esc(JSON.stringify(l.req, null, 2))}</pre><b class="small">Answer</b><pre dir="ltr" data-no-tr>${esc(JSON.stringify(l.res, null, 2))}</pre>`, 'OK', async () => {});
        };
        await Promise.all([stats(), logs()]);
      },
      services: async (el) => {
        const c = d.configs; const p = c.pricing; const eur = (v) => (v / 100).toFixed(2);
        el.innerHTML = `<form class="card" data-f="modules"><h2>Switch services on and off</h2><p class="muted small">A service that is off answers "temporarily switched off" to every partner within a few seconds.</p><div class="switches">${Object.entries(c.modules).map(([m, on]) => box(m, '1', MODULE[m] || esc(m), on)).join('')}</div><p class="row" style="margin:12px 0 0"><button class="btn">Save</button><span role="status"></span></p></form>
          <form class="card" data-f="pricing"><h2>Prices</h2><p class="muted small">Changes apply to new quotes and orders. Partners never see costs or markup.</p><div class="ks-grid">${num('product_markup_pct', 'Extra markup on products (%)', p.product_markup_pct, { step: 0.1, max: 500 })}${num('shipping_markup_pct', 'Markup on shipping (%)', p.shipping_markup_pct, { step: 0.1, max: 500 })}${num('shipping_min_profit_minor', 'Minimum profit per shipment (€)', eur(p.shipping_min_profit_minor), { step: 0.01 })}${num('ddp_fee_minor', 'Customs handling fee, DDP (€)', eur(p.ddp_fee_minor), { step: 0.01 })}</div><h3>Warehouse fees (€)</h3><div class="ks-grid">${Object.entries(p.fees).map(([k, v]) => num(`fee_${k}`, SERVICE[k], eur(v), { step: 0.01 })).join('')}</div><p class="row" style="margin:12px 0 0"><button class="btn">Save</button><span role="status"></span></p></form>
          <form class="card" data-f="limits"><h2>Limits and destinations</h2><div class="ks-grid">${num('default_rate_per_min', 'Requests per minute (new keys)', c.limits.default_rate_per_min, { min: 1 })}${num('default_daily_quota', 'Requests per day (new keys)', c.limits.default_daily_quota, { min: 1 })}${num('log_retention_days', 'Keep the request log (days)', c.limits.log_retention_days, { min: 1, max: 365 })}</div>${field('blocked', 'Countries we do not ship to (codes)', c.markets.blocked.join(', '), { attrs: 'dir="ltr"' })}<p class="muted small">Every other country is open, except destinations closed by sanctions.</p><p class="row" style="margin:12px 0 0"><button class="btn">Save</button><span role="status"></span></p></form>`;
        const cents = (v) => Math.round(Number(v) * 100);
        const SAVE = {
          modules: (f) => [['modules', Object.fromEntries(Object.keys(c.modules).map((m) => [m, f.elements[m].checked]))]],
          pricing: (f) => { const v = data(f); return [['pricing', { product_markup_pct: Number(v.product_markup_pct), shipping_markup_pct: Number(v.shipping_markup_pct), shipping_min_profit_minor: cents(v.shipping_min_profit_minor), ddp_fee_minor: cents(v.ddp_fee_minor), fees: Object.fromEntries(Object.keys(p.fees).map((k) => [k, cents(v[`fee_${k}`])])) }]]; },
          limits: (f) => { const v = data(f); return [['limits', { default_rate_per_min: Number(v.default_rate_per_min), default_daily_quota: Number(v.default_daily_quota), log_retention_days: Number(v.log_retention_days) }], ['markets', { blocked: v.blocked.toUpperCase().split(/[\s,]+/).filter(Boolean) }]]; }
        };
        el.onsubmit = (e) => { e.preventDefault(); const f = e.target; const m = f.querySelector('[role="status"]'); m.textContent = ''; act(e.submitter, async () => { for (const [k, v] of SAVE[f.dataset.f](f)) d.configs[k] = await api(`${ROOT}/configs/${k}`, 'PUT', v); m.className = 'ok'; m.textContent = 'Saved'; }); };
      },
      warehouse: async (el) => {
        let env = 'sandbox'; let w;
        const locForm = (l = {}) => { const a = l.address || {}; return `<div class="ks-grid">${l.id ? '' : choice('environment', 'Environment', ENVS, 'sandbox')}${choice('provider', 'Provider', w.providers.map((x) => [x.id, x.name, true]), l.provider || 'manual')}${field('code', 'Code', l.code, { attrs: 'required maxlength="24" dir="ltr" placeholder="CN-SZ"' })}${field('name', 'Name', l.name, { attrs: 'required maxlength="80"' })}${num('priority', 'Order (lowest first)', l.priority ?? 100)}</div><b class="small">Address</b><div class="ks-grid">${[['recipient', 'Recipient', 1], ['line1', 'Street', 1], ['line2', 'Extra line'], ['city', 'City', 1], ['region', 'Region'], ['postal_code', 'Postal code'], ['country', 'Country code', 1], ['phone', 'Phone']].map(([k, t, r]) => field(k, t, a[k], { attrs: `${r ? 'required' : ''} maxlength="140"` })).join('')}</div><div><b class="small">Services</b><div class="scopes">${['qc', 'photos', 'repack', 'measure', 'consolidate'].map((s) => box('services', s, SERVICE[s], !l.services || l.services.includes(s))).join('')}</div></div>${box('active', '1', 'Open for partners', l.active !== false)}`; };
        const locBody = (v, f) => ({ ...(v.environment ? { environment: v.environment } : {}), provider: v.provider, code: v.code.toUpperCase(), name: v.name, priority: Number(v.priority), active: f.elements.active.checked, services: [...f.querySelectorAll('[name="services"]:checked')].map((x) => x.value), address: Object.fromEntries(['recipient', 'line1', 'line2', 'city', 'region', 'postal_code', 'country', 'phone'].map((k) => [k, v[k]])) });
        const size = (o = {}) => `<div class="ks-grid">${num('weight_grams', 'Weight (g)', o.weight_grams, { min: 1 })}${num('length_mm', 'Length (mm)', o.dimensions_mm?.length, { min: 1 })}${num('width_mm', 'Width (mm)', o.dimensions_mm?.width, { min: 1 })}${num('height_mm', 'Height (mm)', o.dimensions_mm?.height, { min: 1 })}</div>`;
        const sizeBody = (v) => Object.fromEntries(['weight_grams', 'length_mm', 'width_mm', 'height_mm'].map((k) => [k, Number(v[k])])); const photoField = field('photos', 'Photo links (https, one per space)', '', { attrs: 'dir="ltr"' }); const photos = (v) => (v.photos || '').split(/\s+/).filter(Boolean);
        const draw = async () => {
          w = await get(`/warehouse?environment=${env}`);
          el.innerHTML = `<section class="card"><div class="od-head"><h2>Warehouses</h2><button type="button" class="btn" data-act="add">Add warehouse</button></div><p class="muted small">Partners see the open warehouses in this order. The first one is the default.</p>${table(['Code', 'Name', 'Address', 'Environment', 'Status', ''], w.locations.map((l) => [code(l.code), raw(l.name), raw(`${l.address.city}, ${l.address.country}`), envPill(l.env), l.active ? '<span class="pill ok">Open</span>' : '<span class="pill">Closed</span>', `<button type="button" class="btn ghost sm" data-act="edit" data-id="${esc(l.id)}">Edit</button>`]), 'No warehouses yet.')}</section>
            <section class="card"><form class="ks-grid" data-env>${choice('environment', 'Environment', ENVS, env)}</form><h3>Work to do</h3>${table(['Partner', 'Task', 'For', ''], [...w.requests.map((r) => [raw(r.partner_name), SERVICE[r.type], `${code(r.tracking_number)}${r.instructions ? `<br>${raw(r.instructions)}` : ''}`, `<button type="button" class="btn sm" data-act="finish" data-id="${esc(r.request_id)}">Finish</button>`]), ...w.consolidations.map((k) => [raw(k.partner_name), 'Consolidation', `${raw(k.parcels)} <span>parcels</span>`, `<button type="button" class="btn sm" data-act="pack" data-id="${esc(k.consolidation_id)}">Finish</button>`])], 'Nothing is waiting.')}
            <h3>Parcels</h3>${table(['Tracking number', 'Partner', 'Warehouse', 'State', 'Weight', ''], w.parcels.map((x) => [code(x.tracking_number), `${raw(x.partner_name)} ${code(x.suite_code)}`, raw(x.warehouse_code), pill(x.state), x.weight_grams ? ltr(`${(x.weight_grams / 1000).toFixed(2)} kg`) : '—', ['expected', 'problem'].includes(x.state) ? `<button type="button" class="btn sm" data-act="arrive" data-id="${esc(x.parcel_id)}">Record arrival</button>` : '']), 'No parcels yet.')}</section>`;
          el.querySelector('[data-env]').onchange = (e) => { env = e.target.value; act(null, draw); };
        };
        await draw();
        el.onclick = (e) => {
          const b = e.target.closest('[data-act]'); if (!b) return; const id = b.dataset.id; const a = b.dataset.act;
          if (a === 'add') ask('Add warehouse', locForm(), 'Add warehouse', async (v, f) => { await post('/warehouses', locBody(v, f)); await draw(); });
          else if (a === 'edit') ask('Edit warehouse', locForm(w.locations.find((l) => l.id === id)), 'Save', async (v, f) => { await patch(`/warehouses/${id}`, locBody(v, f)); await draw(); });
          else if (a === 'arrive') ask('Record arrival', `${size(w.parcels.find((x) => x.parcel_id === id))}${field('problem', 'Problem (leave empty when all is well)', '', { attrs: 'maxlength="300"' })}${photoField}`, 'Save', async (v) => { await post(`/parcels/${id}/arrive`, { ...sizeBody(v), problem: v.problem || undefined, photos: photos(v) }); await draw(); });
          else if (a === 'finish') { const r = w.requests.find((x) => x.request_id === id); const measure = ['repack', 'measure'].includes(r.type); ask('Finish request', `${choice('state', 'Result', [['done', 'Done'], ['rejected', 'Cannot be done']], 'done')}${measure ? size() : ''}${field('note', 'Note for the partner', '', { attrs: 'maxlength="500"' })}${photoField}`, 'Save', async (v) => { await post(`/service-requests/${id}/finish`, { state: v.state, note: v.note, photos: photos(v), ...(measure && v.state === 'done' ? sizeBody(v) : {}) }); await draw(); }); } else if (a === 'pack') ask('Finish consolidation', size(), 'Save', async (v) => { await post(`/consolidations/${id}/finish`, sizeBody(v)); await draw(); });
        };
      },
      shipping: async (el) => {
        let s;
        const draw = async () => {
          s = await get('/shipping');
          el.innerHTML = `<section class="card"><h2>Shipping providers</h2><p class="muted small">Switch a provider off to stop offering it at once. Real labels stay locked until the owner approves them.</p>${table(['Provider', 'Environment', 'Connection', 'Status', 'Markup', 'Countries', ''], s.providers.map((p) => [`<b data-no-tr>${esc(p.name)}</b>`, envPill(p.env), p.ready ? '<span class="pill ok">Ready</span>' : '<span class="pill">Not connected</span>', p.enabled ? '<span class="pill ok">On</span>' : '<span class="pill">Off</span>', p.markup_pct === null ? 'Standard' : raw(`${p.markup_pct}%`), p.countries.length ? raw(p.countries.length > 6 ? `${p.countries.slice(0, 6).join(', ')} +${p.countries.length - 6}` : p.countries.join(', ')) : 'All', `<span class="row" style="flex-wrap:nowrap"><button type="button" class="btn ghost sm" data-act="toggle" data-id="${esc(p.id)}">${p.enabled ? 'Switch off' : 'Switch on'}</button><button type="button" class="btn ghost sm" data-act="edit" data-id="${esc(p.id)}">Edit</button></span>`]), '')}</section>
            <section class="card"><h2>Latest shipments</h2>${table(['Tracking number', 'Partner', 'Carrier', 'State', 'Created'], s.shipments.map((x) => [code(x.tracking_number), raw(x.partner_name), raw(x.carrier), pill(x.state), when(x.created_at)]), 'No shipments yet.')}</section>`;
        };
        await draw();
        el.onclick = (e) => {
          const b = e.target.closest('[data-act]'); if (!b) return; const p = s.providers.find((x) => x.id === b.dataset.id);
          if (b.dataset.act === 'toggle') act(b, async () => { await patch(`/shipping-providers/${p.id}`, { enabled: !p.enabled }); await draw(); });
          else ask('Edit provider', `<div class="ks-grid">${field('name', 'Name', p.name, { attrs: 'required maxlength="60"' })}${num('priority', 'Order (lowest first)', p.priority)}${num('markup_pct', 'Markup (%), empty for standard', p.markup_pct, { optional: true, step: 0.1, max: 500 })}</div>${field('countries', 'Only these countries (codes, empty for all)', p.countries.join(', '), { attrs: 'dir="ltr"' })}`, 'Save', async (v) => { await patch(`/shipping-providers/${p.id}`, { name: v.name, priority: Number(v.priority), markup_pct: v.markup_pct === '' ? null : Number(v.markup_pct), countries: v.countries.toUpperCase().split(/[\s,]+/).filter(Boolean) }); await draw(); });
        };
      },
      webhooks: async (el) => {
        let h; const types = Object.keys(d.configs.webhook_templates);
        const draw = async () => {
          h = await get('/webhooks');
          el.innerHTML = `<section class="card"><h2>Partner webhooks</h2><p class="muted small">Partners add them through the API. A test sends one signed example marked as a test.</p>${table(['Partner', 'Address', 'Status', 'Waiting', 'Failed', ''], h.webhooks.map((x) => [`${raw(x.partner_name)} ${envPill(x.env)}`, code(x.url), pill(x.state), raw(x.pending), raw(x.failed), `<button type="button" class="btn ghost sm" data-act="test" data-id="${esc(x.id)}">Test webhook</button>`]), 'No webhooks yet.')}</section>
            <section class="card"><div class="od-head"><h2>Failed and repeated events</h2><span class="row"><button type="button" class="btn" data-act="all">Replay failed events</button></span></div>${table(['Partner', 'Event', 'Attempts', 'Last answer', 'State', ''], h.failed.map((x) => [`${raw(x.partner_name)} ${envPill(x.env)}`, `${code(x.type || x.event_id)}`, raw(x.attempts), raw(x.last_error || x.last_status), pill(x.state), x.state === 'dead' ? `<button type="button" class="btn ghost sm" data-act="one" data-id="${esc(x.id)}">Replay</button>` : '']), 'No failed events.')}<p role="status" data-replayed></p></section>
            <form class="card"><h2>Event templates</h2><p class="muted small">Switch an event off to stop sending it. The example is what a test sends.</p>${choice('type', 'Event', types.map((t) => [t, t, true]), types[0])}${box('enabled', '1', 'Send this event', true)}<label class="small"><span>Example data (JSON)</span><textarea name="sample" dir="ltr" spellcheck="false"></textarea></label><p class="row" style="margin:12px 0 0"><button class="btn">Save</button><span role="status"></span></p></form>`;
          const f = el.querySelector('form'); const fill = () => { const t = h.templates[f.elements.type.value]; f.elements.enabled.checked = t.enabled; f.elements.sample.value = JSON.stringify(t.sample, null, 2); f.querySelector('[role="status"]').textContent = ''; }; fill(); f.elements.type.onchange = fill;
          f.onsubmit = (e) => { e.preventDefault(); act(e.submitter, async () => { let sample; try { sample = JSON.parse(f.elements.sample.value); } catch { throw new Error('The example is not valid JSON'); } h.templates = await api(`${ROOT}/configs/webhook_templates`, 'PUT', { [f.elements.type.value]: { enabled: f.elements.enabled.checked, sample } }); d.configs.webhook_templates = h.templates; const m = f.querySelector('[role="status"]'); m.className = 'ok'; m.textContent = 'Saved'; }); };
        };
        await draw();
        el.onclick = (e) => {
          const b = e.target.closest('[data-act]'); if (!b) return; const a = b.dataset.act;
          if (a === 'test') { ask('Test webhook', `${choice('type', 'Event', types.map((t) => [t, t, true]), types[0])}<div data-result aria-live="polite"></div>`, 'Send test', async (v, f) => { const r = await post(`/webhooks/${b.dataset.id}/test`, { type: v.type }); f.querySelector('[data-result]').innerHTML = `${r.ok ? '<span class="pill ok">Received</span>' : '<span class="pill bad">Not received</span>'} ${raw(`${r.status || r.error || ''} · ${r.duration_ms} ms`)}`; throw new Error(''); }); return; }
          if (a === 'all' && !confirm('Send all failed events again, sandbox and production?')) return;
          act(b, async () => { let n = 0; if (a === 'one') n = (await post('/webhooks/replay', { delivery_id: b.dataset.id })).queued; else for (const environment of ['sandbox', 'production']) n += (await post('/webhooks/replay', { environment })).queued; await draw(); el.querySelector('[data-replayed]').innerHTML = `<span class="ok">Events queued again</span>: ${raw(n)}`; });
        };
      },
      developers: async (el) => {
        const { endpoints } = await get('/endpoints'); const keys = d.partners.flatMap((p) => p.keys.filter((k) => k.environment === 'sandbox' && k.status === 'active').map((k) => [k.id, `${p.name} · ${k.label || k.prefix}`, true])); let lang = 'curl';
        el.innerHTML = `<section class="card"><h2>Documentation</h2><p class="row"><a class="btn" href="${esc(d.docs_url)}" target="_blank" rel="noopener">Open the interactive docs</a><a class="btn ghost" href="${esc(d.openapi_url)}" target="_blank" rel="noopener">OpenAPI file</a></p></section>
          <form class="card" data-try><h2>Try an endpoint</h2><p class="muted small">Runs with a sandbox key. The server signs the request, so the secret never reaches this page. It counts towards the key's limits and appears in the log.</p>${keys.length ? `<div class="ks-grid">${choice('key_id', 'Sandbox key', keys)}${choice('endpoint', 'Endpoint', endpoints.map((x, i) => [String(i), `${x.method} ${x.path.replace('/api/v1', '')}`, true]))}</div>${field('path', 'Path', '', { attrs: 'dir="ltr" required' })}<label class="small" data-body><span>Body (JSON)</span><textarea name="body" dir="ltr" spellcheck="false"></textarea></label><p class="row" style="margin:12px 0"><button class="btn">Send</button><span data-status></span></p><pre dir="ltr" data-no-tr data-out hidden></pre>` : '<p>Create a sandbox key first.</p>'}</form>
          <section class="card"><h2>Code examples</h2><p class="muted small" data-summary></p><div class="kb-tabs" data-lang>${[['curl', 'cURL'], ['node', 'Node.js'], ['python', 'Python']].map(([v, t]) => `<button type="button" data-v="${v}" data-no-tr>${t}</button>`).join('')}</div><pre dir="ltr" data-no-tr data-code style="margin-top:10px"></pre></section>`;
        const f = el.querySelector('[data-try]'); const cur = () => endpoints[Number(f.elements.endpoint?.value || 0)];
        const showCode = () => { const x = cur(); el.querySelector('[data-summary]').innerHTML = `<b>${raw(`${x.method} ${x.path}`)}</b>`; for (const b of el.querySelectorAll('[data-v]')) { b.classList.toggle('on', b.dataset.v === lang); b.setAttribute('aria-pressed', b.dataset.v === lang); } el.querySelector('[data-code]').textContent = EXAMPLE[lang](x, location.origin); };
        const pick = () => { const x = cur(); if (f.elements.path) { f.elements.path.value = x.path; f.elements.body.value = x.example ? JSON.stringify(x.example, null, 2) : ''; f.querySelector('[data-body]').hidden = !x.example; } showCode(); };
        if (f.elements.endpoint) f.elements.endpoint.onchange = pick;
        el.querySelector('[data-lang]').onclick = (e) => { const b = e.target.closest('[data-v]'); if (b) { lang = b.dataset.v; showCode(); } };
        f.onsubmit = (e) => { e.preventDefault(); act(e.submitter, async () => { const x = cur(); if (/:\w+/.test(f.elements.path.value)) throw new Error('Replace the part that starts with ":" in the path with a real ID'); let b; if (x.example) { try { b = JSON.parse(f.elements.body.value || '{}'); } catch { throw new Error('The body is not valid JSON'); } } const r = await post('/try', { key_id: f.elements.key_id.value, method: x.method, path: f.elements.path.value.trim(), body: b }); const out = f.querySelector('[data-out]'); out.hidden = false; out.textContent = typeof r.body === 'string' ? r.body : JSON.stringify(r.body, null, 2); f.querySelector('[data-status]').innerHTML = `<span class="pill ${r.status < 400 ? 'ok' : 'bad'}" data-no-tr>${r.status}</span>`; }); };
        pick();
      }
    };
    function walletOf(p, env, btn) {
      act(btn, async () => {
        const w = await get(`/partners/${p.id}/wallet?environment=${env}`);
        ask('Wallet', `<p><b data-no-tr>${esc(p.name)}</b> ${envPill(env)} <span>Balance</span>: <b>${euro(w.balance_minor)}</b>${d.live_enabled ? ` <button type="button" class="btn ghost sm" data-other>${env === 'sandbox' ? 'Show production' : 'Show sandbox'}</button>` : ''}</p>${table(['Time', 'Type', 'Amount', 'Reference'], w.data.slice(0, 8).map((x) => [when(x.created_at), WALLET[x.type] || esc(x.type), euro(x.amount_minor), code(x.reference)]), 'No entries yet.')}
          <p class="muted small">Record money only after it has arrived. Entries cannot be edited or deleted: correct a mistake with a new entry.</p><div class="ks-grid">${choice('type', 'Type', [['topup', 'Money received'], ['adjustment', 'Correction (+ or −)']], 'topup')}${field('amount', 'Amount (€)', '', { type: 'number', attrs: 'step="0.01" required inputmode="decimal"' })}${field('reference', 'Bank or invoice reference', '', { attrs: 'required minlength="3" maxlength="80"' })}</div>`, 'Record', async (v) => { await post(`/partners/${p.id}/wallet`, { environment: env, type: v.type, amount_minor: Math.round(Number(v.amount) * 100), reference: v.reference }); });
        const o = dlg.querySelector('[data-other]'); if (o) o.onclick = () => { dlg.close(); walletOf(p, env === 'sandbox' ? 'production' : 'sandbox', null); };
      });
    }
    await open(tab);
  }
  const WALLET = { topup: 'Money received', order: 'Order', refund: 'Refund', fee: 'Fee', adjustment: 'Correction' };
  // Ready to paste: each example signs the request the way /api/docs describes
  const EXAMPLE = {
    curl: (x, base) => `KEY="kn_test_..."; SECRET="kns_..."
METHOD="${x.method}"; REQ_PATH="${x.path}"
BODY='${x.example ? JSON.stringify(x.example) : ''}'
TS=$(date +%s); NONCE=$(openssl rand -hex 16)
HASH=$(printf '%s' "$BODY" | openssl dgst -sha256 -r | cut -d' ' -f1)
SIG=$(printf '%s' "$TS.$NONCE.$METHOD.$REQ_PATH.$HASH" | openssl dgst -sha256 -hmac "$SECRET" -r | cut -d' ' -f1)

curl -X "$METHOD" "${base}$REQ_PATH" \\
  -H "X-KINAN-API-KEY: $KEY" -H "X-KINAN-Timestamp: $TS" \\
  -H "X-KINAN-Nonce: $NONCE" -H "X-KINAN-Signature: $SIG"${x.idem ? ' \\\n  -H "Idempotency-Key: $(openssl rand -hex 12)"' : ''}${x.example ? ' \\\n  -H "Content-Type: application/json" -d "$BODY"' : ''}`,
    node: (x, base) => `const crypto = require('crypto');
const KEY = process.env.KINAN_API_KEY, SECRET = process.env.KINAN_API_SECRET;
const method = '${x.method}', path = '${x.path}';
const body = ${x.example ? `JSON.stringify(${JSON.stringify(x.example, null, 2)})` : "''"};

const ts = String(Math.floor(Date.now() / 1000)), nonce = crypto.randomBytes(16).toString('hex');
const hash = crypto.createHash('sha256').update(body).digest('hex');
const signature = crypto.createHmac('sha256', SECRET)
  .update([ts, nonce, method, path, hash].join('.')).digest('hex');

fetch('${base}' + path, {
  method,${x.example ? '\n  body,' : ''}
  headers: {
    'X-KINAN-API-KEY': KEY, 'X-KINAN-Timestamp': ts,
    'X-KINAN-Nonce': nonce, 'X-KINAN-Signature': signature,${x.example ? "\n    'Content-Type': 'application/json'," : ''}${x.idem ? "\n    'Idempotency-Key': crypto.randomUUID()," : ''}
  },
}).then(async (r) => console.log(r.status, await r.json()));`,
    python: (x, base) => `import hashlib, hmac, json, os, secrets, time, urllib.request
KEY, SECRET = os.environ["KINAN_API_KEY"], os.environ["KINAN_API_SECRET"]
method, path = "${x.method}", "${x.path}"
body = ${x.example ? `json.dumps(json.loads(r'''${JSON.stringify(x.example)}'''))` : '""'}

ts, nonce = str(int(time.time())), secrets.token_hex(16)
digest = hashlib.sha256(body.encode()).hexdigest()
message = ".".join([ts, nonce, method, path, digest])
signature = hmac.new(SECRET.encode(), message.encode(), hashlib.sha256).hexdigest()

request = urllib.request.Request("${base}" + path, method=method,
    data=body.encode() or None, headers={
    "X-KINAN-API-KEY": KEY, "X-KINAN-Timestamp": ts,
    "X-KINAN-Nonce": nonce, "X-KINAN-Signature": signature,${x.example ? '\n    "Content-Type": "application/json",' : ''}${x.idem ? '\n    "Idempotency-Key": secrets.token_hex(12),' : ''}
})
print(urllib.request.urlopen(request).read().decode())`
  };
  return { render };
})();
