(() => {
  const current = new URL(window.location.href);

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
