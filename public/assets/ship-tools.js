'use strict';
function filterOffers(options, mode, days) {
  return options.filter(o => (mode === 'any' || (mode === 'home' ? o.pickup : !o.pickup)) &&
    (days === '' || o.days_max <= Number(days)));
}

function validSize(size) {
  if (!Array.isArray(size) || size.length !== 3 || !size.every(n => Number.isFinite(n) && n > 0 && n <= 270)) return false;
  const [a, b, c] = [...size].sort((x, y) => y - x);
  return a + 2 * (b + c) <= 400;
}

function readSizes(storage) {
  const rows = JSON.parse(storage.getItem('kinan_ship_sizes') || '[]');
  return Array.isArray(rows) ? rows.filter(validSize).slice(0, 10) : [];
}

if (typeof module !== 'undefined') module.exports = { filterOffers, validSize, readSizes };
