'use strict';
const input = (id) => document.getElementById(id);
const endpoint = location.origin + '/api/partner/v1';
const status = input('copy-state');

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
    input(id).querySelector('code').textContent = command || 'Enter a valid market, locale and product ID where required.';
    document.querySelector(`[data-copy="${id}"]`).disabled = !command;
  }
}

document.querySelectorAll('.settings input').forEach((control) => control.addEventListener('input', render));
document.querySelectorAll('[data-copy]').forEach((button) => button.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(input(button.dataset.copy).textContent);
    status.textContent = 'Command copied.';
  } catch {
    status.textContent = 'Select the command and copy it manually.';
  }
}));
render();
