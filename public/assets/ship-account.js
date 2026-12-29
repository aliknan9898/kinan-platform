/* Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE. */
/* Kinan Ship header: one round account button. Its menu holds sign-in or the account, and Settings (app-settings.js),
   so the header has no separate settings button. about-kinan-account.js, loaded next, fills in the signed-in person. */
'use strict';
(function () {
  const ar = window.KinanSettings.language() === 'ar';
  const L = (en, arabic) => (ar ? arabic : en); // i18n.js translates the English menu into the other languages
  const settings = `<button type="button" class="account-settings" data-app-settings>${L('Settings', 'الإعدادات')}</button>`;
  document.getElementById('tools').innerHTML = `<details class="account-menu" id="account-menu" data-reload><summary aria-label="${L('Account', 'الحساب')}"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 20.5c1-4 4.2-6 8-6s7 2 8 6"/></svg></summary>
    <div class="account-panel"><div data-guest><a class="account-main" href="/shop#/signin">${L('Sign in', 'تسجيل الدخول')}</a><a href="/shop#/signup">${L('Create a Kinan account', 'حساب جديد في Kinan')}</a>${settings}</div>
    <div data-member hidden><p><b><bdi id="account-name" data-no-tr></bdi></b><bdi id="account-email" data-no-tr></bdi></p><a href="/shop#/account">${L('My account', 'حسابي')}</a>${settings}<button type="button" class="account-out" id="account-out">${L('Sign out', 'تسجيل الخروج')}</button></div></div></details>`;
  const menu = document.getElementById('account-menu');
  menu.addEventListener('click', (e) => { if (e.target.closest('[data-app-settings]')) menu.open = false; }); // the Settings window opens over the page
})();
