(() => {
  // Inside the native app or an iPhone home-screen app: about-kinan.css hides the Shop download button.
  if (window.KinanNative || navigator.standalone === true) document.documentElement.classList?.add('in-app');

  const current = new URL(window.location.href);

  // URL fragments never reach the server: shop links such as kinan.shop/#/orders/... open the shop.
  if (current.pathname === '/' && current.hash.startsWith('#/')) {
    current.pathname = '/shop';
    window.location.replace(current.href);
    return;
  }

  // The phone's language, unless one was chosen in the Settings of a Kinan app on this device.
  let saved = null;
  try { saved = localStorage.getItem('kinan_lang'); } catch { /* private mode */ }
  const locale = saved || navigator.language || navigator.languages?.[0] || '';
  const language = /^ar(?:-|_|$)/i.test(locale) ? 'ar' : 'en';
  if (language === document.documentElement.lang) return;

  const alternate = document.querySelector(`link[rel="alternate"][hreflang="${language}"]`);
  if (!alternate) return;

  current.pathname = new URL(alternate.href).pathname;
  window.location.replace(current.href);
})();
