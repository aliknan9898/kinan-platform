'use strict';
function filterOffers(options, mode, days) {
  return options.filter(o => (mode === 'any' || (mode === 'home' ? o.pickup : !o.pickup)) &&
    (days === '' || o.days_max <= Number(days)));
}

if (typeof module !== 'undefined') module.exports = { filterOffers };
