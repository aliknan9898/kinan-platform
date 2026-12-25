/* Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE. */
'use strict';
/* Admin → Customer cards: search, sort and one card per customer (src/services/accounts/customers.js). */
window.KinanCustomers = (() => {
  const URL_ = '/api/admin/customers';
  const SORTS = [['newest', 'Newest customers'], ['oldest', 'Oldest customers'], ['name', 'Name (A–Z)'], ['balance', 'Highest balance'], ['orders', 'Most orders'], ['last_order', 'Latest order']];
  const state = { q: '', sort: 'newest', page: 1 };
  const t = (s) => (window.KinanLang ? window.KinanLang.t(s) : s);
  const CSS = `.cu-tools{display:flex;flex-wrap:wrap;gap:10px;align-items:end}.cu-tools label{display:grid;gap:4px;min-width:0}.cu-tools label:first-child{flex:1 1 220px}
    .cu-tools input,.cu-tools select{width:100%;box-sizing:border-box;min-height:44px}
    .cu-table{width:100%}.cu-table td{overflow-wrap:anywhere}.cu-facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,150px),1fr));gap:12px;margin:14px 0}
    .cu-facts dt{font-size:12px;opacity:.75}.cu-facts dd{margin:2px 0 0;font-weight:600;overflow-wrap:anywhere}
    .cu-line{display:flex;justify-content:space-between;gap:12px;align-items:center;padding:10px 0;border-bottom:1px solid var(--line,#8884)}.cu-line>div{min-width:0;overflow-wrap:anywhere}
    @media(max-width:640px){.cu-table thead{display:none}.cu-table,.cu-table tbody{display:block}.cu-table tr{display:grid;grid-template-columns:1fr 1fr;gap:6px 12px;padding:12px 0;border-bottom:1px solid var(--line,#8884)}
      .cu-table td{display:block;padding:0;border:0}.cu-table td:first-child,.cu-table td:last-child{grid-column:1/-1}.cu-table td[data-l]::before{content:attr(data-l);display:block;font-size:12px;opacity:.75}.cu-table td:last-child .btn{width:100%;min-height:44px}}`;
  const idOf = (c, esc) => (c.kinan_id ? `<code dir="ltr" data-no-tr>${esc(c.kinan_id)}</code>` : '<span class="muted small">Given at next sign-in</span>');
  const statusOf = (c, h) => `<span class="pill ${h.statusClass(c.status)}">${c.status === 'active' ? 'Active' : c.status === 'suspended' ? 'Suspended' : h.esc(c.status)}</span>`;

  async function render(view, h) {
    const { api, esc } = h;
    view.innerHTML = `<style>${CSS}</style><section class="card"><form class="cu-tools" role="search">
        <label><span>Search customers</span><input name="q" type="search" maxlength="100" autocomplete="off" placeholder="Kinan ID, name, email or phone" value="${esc(state.q)}"></label>
        <label><span>Sort by</span><select name="sort">${SORTS.map(([k, l]) => `<option value="${k}"${k === state.sort ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
        <button class="btn" type="submit">Search</button></form><div class="err" role="alert" data-err></div></section>
      <section class="card" data-list aria-live="polite"><p class="muted">Loading…</p></section>`;
    const form = view.querySelector('form'); const box = view.querySelector('[data-list]'); const err = view.querySelector('[data-err]');
    let turn = 0; // a slow earlier answer never replaces a newer one
    const load = async () => {
      const mine = ++turn; err.textContent = '';
      try {
        const d = await api(`${URL_}?${new URLSearchParams(state)}`);
        if (mine !== turn || !view.isConnected) return;
        state.page = d.page; paint(d);
      } catch (e) { if (mine === turn) { err.textContent = t(e.message); box.innerHTML = ''; } }
    };
    const paint = (d) => {
      box.innerHTML = `<h2>Customers (${d.total})</h2>${d.items.length ? `<table class="cu-table"><thead><tr><th>Name</th><th>Kinan ID</th><th>Balance</th><th>Orders</th><th>Status</th><th></th></tr></thead><tbody>
        ${d.items.map((c) => `<tr><td><b dir="auto" data-no-tr>${esc(c.name || '—')}</b><div class="muted small"><bdi data-no-tr>${esc(c.email || c.phone || '')}</bdi></div></td>
          <td data-l="${esc(t('Kinan ID'))}">${idOf(c, esc)}</td><td data-l="${esc(t('Balance'))}"><b><bdi>${h.fmt(c.balance, d.currency)}</bdi></b></td>
          <td data-l="${esc(t('Orders'))}">${c.orders}</td><td data-l="${esc(t('Status'))}">${statusOf(c, h)}</td>
          <td><button class="btn ghost" type="button" data-card="${esc(c.id)}">Open card</button></td></tr>`).join('')}</tbody></table>` : '<p class="muted">No customers match.</p>'}
        ${d.pages > 1 ? `<div class="row" style="justify-content:center;gap:12px;align-items:center;margin-top:12px"><button class="btn ghost" type="button" data-go="${d.page - 1}"${d.page <= 1 ? ' disabled' : ''}>Previous</button><span><bdi dir="ltr">${d.page} / ${d.pages}</bdi></span><button class="btn ghost" type="button" data-go="${d.page + 1}"${d.page >= d.pages ? ' disabled' : ''}>Next</button></div>` : ''}`;
      box.querySelectorAll('[data-card]').forEach((b) => { b.onclick = () => openCard(b.dataset.card, h); });
      box.querySelectorAll('[data-go]').forEach((b) => { b.onclick = () => { state.page = Number(b.dataset.go); load(); }; });
    };
    const apply = () => { state.q = form.q.value.trim(); state.sort = form.sort.value; state.page = 1; load(); };
    form.onsubmit = (e) => { e.preventDefault(); apply(); };
    form.sort.onchange = apply;
    await load();
  }

  async function openCard(id, h) {
    const { api, esc, fmt } = h;
    const date = (v) => `<bdi dir="ltr">${h.date(v)}</bdi>`;
    const d = document.querySelector('#dlg'); const b = document.querySelector('#dlgBody');
    const closer = '<div class="row"><button class="btn ghost" type="button" data-close>Close</button></div>';
    const wire = () => { b.querySelector('[data-close]').onclick = () => d.close(); };
    b.innerHTML = '<p class="muted">Loading…</p>'; d.showModal();
    let c; try { c = await api(`${URL_}/${encodeURIComponent(id)}`); } catch (e) { b.innerHTML = `<p class="err" role="alert">${esc(t(e.message))}</p>${closer}`; wire(); return; }
    const fact = (label, value) => `<div><dt>${label}</dt><dd>${value}</dd></div>`;
    const own = (v) => (v ? `<bdi data-no-tr>${esc(v)}</bdi>` : '—');
    b.innerHTML = `<style>${CSS}</style><div class="row" style="justify-content:space-between;gap:12px"><h2><span>Customer card</span></h2>${statusOf(c, h)}</div>
      <h3 dir="auto" data-no-tr style="margin:0">${esc(c.name || c.email || '—')}</h3>
      <dl class="cu-facts">${fact('Kinan ID', idOf(c, esc))}${fact('Balance', `<bdi>${fmt(c.wallet.balance, c.wallet.currency)}</bdi>`)}${c.wallet.reserved ? fact('Held for unpaid orders', `<bdi>${fmt(c.wallet.reserved, c.wallet.currency)}</bdi>`) : ''}
        ${fact('Email', own(c.email))}${fact('Phone', c.phone ? `<bdi dir="ltr" data-no-tr>${esc(c.phone)}</bdi>` : '—')}${fact('Country', own(c.country))}${fact('Customer since', date(c.created_at))}</dl>
      ${h.canMoney() ? '<button class="btn" type="button" data-wallet>Adjust balance</button>' : ''}
      <h3>Balance history</h3>${c.wallet.entries.map((e) => `<div class="cu-line"><div><span dir="auto">${esc(e.reason)}</span><div class="muted small">${date(e.created_at)}</div></div><b class="${e.amount > 0 ? 'ok' : 'bad'}"><bdi>${fmt(e.amount, e.currency)}</bdi></b></div>`).join('') || '<p class="muted">No balance entries yet.</p>'}
      <h3><span>Orders</span> <bdi>(${c.orders_total})</bdi></h3>${c.orders.map((o) => `<div class="cu-line"><div><code dir="ltr" data-no-tr>${esc(o.id.slice(-8).toUpperCase())}</code> <span class="pill ${h.statusClass(o.status)}">${esc(o.status_label)}</span><div class="muted small">${date(o.created_at)} · <bdi>${fmt(o.total, o.currency)}</bdi></div></div><button class="btn ghost" type="button" data-order="${esc(o.id)}">Open</button></div>`).join('') || '<p class="muted">No orders yet.</p>'}
      <h3>Addresses</h3>${c.addresses.map((a) => `<div class="cu-line"><div dir="auto" data-no-tr>${[a.name, a.line1, a.line2, a.city, a.state, a.postal_code, a.country_code, a.phone].filter(Boolean).map((x) => `<bdi>${esc(x)}</bdi>`).join(', ')}</div>${a.selected ? '<span class="pill ok">Selected</span>' : ''}</div>`).join('') || '<p class="muted">No saved addresses.</p>'}
      ${closer}`;
    wire();
    const w = b.querySelector('[data-wallet]'); if (w) w.onclick = () => h.openWallet(c.id, c.email || c.name || c.kinan_id);
    b.querySelectorAll('[data-order]').forEach((x) => { x.onclick = () => h.openOrder(x.dataset.order); });
  }
  return { render };
})();
