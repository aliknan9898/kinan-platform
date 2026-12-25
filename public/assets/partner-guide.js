'use strict';
const input = (id) => document.getElementById(id);
const endpoint = location.origin + '/api/partner/v1';
const status = input('copy-state');
// English is in the page; data-ar holds the Arabic written by Kinan (never user text), shown when the page is in Arabic.
const arabic = KinanSettings.language() === 'ar';
const say = (en, ar) => (arabic ? ar : en);
input('settings').innerHTML = KinanSettings.button('sitelink');
if (arabic) {
  document.documentElement.lang = 'ar';
  document.documentElement.dir = 'rtl';
  document.title = 'KINAN · واجهة كتالوج الشركاء';
  document.querySelectorAll('[data-ar]').forEach((el) => { el.innerHTML = el.dataset.ar; });
  input('pdf').href = '/assets/kinan-partner-guide-ar.pdf';
}

function render() {
  const market = input('market').value.trim().toUpperCase();
  const locale = input('locale').value.trim();
  const product = input('product').value.trim();
  const queryValid = /^[A-Z]{2}$/.test(market) && /^[a-z]{2}(-[A-Z]{2})?$/.test(locale);
  const productValid = /^kp_[A-Za-z0-9_]{1,80}$/.test(product);
  const auth = 'curl -fsS -H "Authorization: Bearer ${KINAN_PARTNER_KEY}" ';
  const query = new URLSearchParams({ market, locale });
  const run = `KINAN_ORIGIN='${location.origin}' KINAN_MARKET=${market} KINAN_LOCALE=${locale} node partner-catalogue.mjs kinan-catalogue.json`;
  const commands = {
    me: auth + "'" + endpoint + "/me'",
    page: queryValid && auth + "'" + endpoint + '/catalog/products?' + query + "&limit=100'",
    detail: queryValid && productValid && auth + "'" + endpoint + '/catalog/products/' + product + '?' + query + "'",
    export: queryValid && run,
    sync: queryValid && run + ' --sync',
  };
  for (const [id, command] of Object.entries(commands)) {
    input(id).querySelector('code').textContent = command || say('Enter a valid market, locale and product ID where required.', 'أدخل سوقًا ولغة ورقم منتج صحيحة حيث يلزم.');
    document.querySelector(`[data-copy="${id}"]`).disabled = !command;
  }
}

document.querySelectorAll('.settings input').forEach((control) => control.addEventListener('input', render));
document.querySelectorAll('[data-copy]').forEach((button) => button.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(input(button.dataset.copy).textContent);
    status.textContent = say('Command copied.', 'تم نسخ الأمر.');
  } catch {
    status.textContent = say('Select the command and copy it manually.', 'حدّد الأمر وانسخه يدويًا.');
  }
}));
render();
