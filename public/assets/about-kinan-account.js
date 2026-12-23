/* Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE. */
/* Round account button on the main site and the Seller, Ship and Reels pages (the seller page uses the Seller Center's own session): sign in / create account for guests, picture and account links for customers.
   Without this script the guest links still work. */
(() => {
  const menu = document.getElementById('account-menu'); if (!menu) return;
  const seller = menu.dataset.app === 'seller'; const headers = seller ? { 'X-Kinan-App': 'seller' } : {};
  const mine = (u) => u && (u.owner || (seller ? ['seller', 'kinan_store'] : ['buyer']).includes(u.role)); // a staff session is not a shop account
  const button = menu.querySelector('summary'); const icon = button.innerHTML;
  document.addEventListener('click', (e) => { if (!menu.contains(e.target)) menu.open = false; });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu.open) { menu.open = false; button.focus(); } });

  function show(user) {
    menu.querySelector('[data-guest]').hidden = Boolean(user);
    menu.querySelector('[data-member]').hidden = !user;
    if (!user) { button.innerHTML = icon; return; }
    document.getElementById('account-name').textContent = user.name || '';
    document.getElementById('account-email').textContent = user.email || user.phone || '';
    button.textContent = String(user.name || user.email || 'K').trim().charAt(0).toUpperCase();
    if (!user.avatar) return;
    const img = new Image(); img.alt = ''; img.referrerPolicy = 'no-referrer';
    img.onerror = () => img.remove(); // the letter stays
    img.src = user.avatar; button.append(img);
  }
  const load = () => fetch('/api/me', { headers, credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : null)).then((u) => show(mine(u) ? u : null)).catch(() => {});
  document.getElementById('account-out').onclick = async (e) => {
    const b = e.currentTarget; b.disabled = true;
    try { const r = await fetch('/api/auth/logout', { method: 'POST', headers, credentials: 'same-origin' }); if (r.ok) { show(null); menu.open = false; if ('reload' in menu.dataset) location.reload(); } } catch { /* offline: still signed in */ }
    b.disabled = false;
  };
  window.addEventListener('pageshow', (e) => { if (e.persisted) load(); }); // back from the shop after signing in or out
  load();
})();
