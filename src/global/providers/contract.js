// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * What every provider adapter must offer, and how sure KINAN is of each capability.
 *   verified: seen working by KINAN. documented: in the provider's official documents, not yet tried with a KINAN account.
 *   unconfirmed: not stated. agreement: needs a signed agreement first.
 * The core uses only what an adapter declares; it never assumes that a provider supports a country or a feature.
 */
const CERTAINTY = ['verified', 'documented', 'unconfirmed', 'agreement'];
const NEEDS = { affiliate: ['fetchOffers', 'verifyEvent', 'parseConversion'] };

function check(adapter) {
  const fail = (m) => { throw new Error(`Provider adapter ${adapter?.id || '?'}: ${m}`); };
  if (!/^[a-z][a-z0-9_]{1,39}$/.test(adapter?.id || '')) fail('bad id');
  if (!NEEDS[adapter.model]) fail(`no contract for model ${adapter.model}`);
  for (const fn of NEEDS[adapter.model]) if (typeof adapter[fn] !== 'function') fail(`${fn}() is missing`);
  for (const [name, c] of Object.entries(adapter.capabilities || {})) if (!CERTAINTY.includes(c.certainty) || !c.note) fail(`capability ${name} needs a certainty and a note`);
  if (!Object.keys(adapter.capabilities || {}).length) fail('no capabilities declared');
  return adapter;
}
module.exports = { check, CERTAINTY };
