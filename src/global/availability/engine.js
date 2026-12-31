// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Global Availability Engine: may this product, from this provider, be offered to this customer for this country?
 * Pure function: every fact comes in, nothing is read or guessed here. A missing or old fact ends in MANUAL_REVIEW,
 * never in an offer. The first step that does not pass decides; `steps` records what each step used.
 */
const { iso, isRestricted, isPartlyRestricted } = require('../countries');

const STATUS = ['AVAILABLE', 'AFFILIATE_ONLY', 'RESELLER_ONLY', 'MANUAL_REVIEW', 'RESTRICTED', 'TEMPORARILY_UNAVAILABLE'];
const OFFERABLE = new Set(['AVAILABLE', 'AFFILIATE_ONLY', 'RESELLER_ONLY']);
const BY_MODEL = { direct: 'AVAILABLE', affiliate: 'AFFILIATE_ONLY', reseller: 'RESELLER_ONLY' };
const COUNTRY_FACT_DAYS = 7; // how long a provider's country list counts as confirmed
const MAX_FAILURES = 3;      // refreshes failed in a row before the provider counts as down

/** The rule for a country, else the worldwide one ('*'). A partly restricted country needs a rule of its own. */
function ruleFor(rules, kind, country) {
  const own = rules.find((r) => r.kind === kind && r.country === country);
  return own || (isPartlyRestricted(country) ? null : rules.find((r) => r.kind === kind && r.country === '*')) || null;
}

/**
 * @param {{ customerCountry: any, useCountry: any, networkCountry?: any }} request
 * @param {{ provider: null | { id: string, model: string, status: string, contract_confirmed_at: any, last_refresh_ok_at: any, consecutive_failures: number, version: number },
 *           rules: { id: any, kind: string, country: string, effect: string }[],
 *           coverage: null | { offered: boolean, confirmed_at: any } }} facts
 */
function decide(request, facts, now = new Date()) {
  const steps = [];
  const customer = iso(request.customerCountry); const use = iso(request.useCountry); const network = iso(request.networkCountry);
  const { provider, rules = [], coverage } = facts;
  const end = (status, reason) => ({ status, reason, offer: OFFERABLE.has(status), customer_country: customer, use_country: use, steps });
  const pass = (step, note, extra = {}) => { steps.push({ step, ok: true, note, ...extra }); };
  const stop = (step, status, reason, extra = {}) => { steps.push({ step, ok: false, note: reason, ...extra }); return end(status, reason); };

  // 1. Sanctioned and restricted places. The network's country can only add a refusal, never remove one.
  const blocked = [customer, use, network].find((c) => c && isRestricted(c));
  if (blocked) return stop('restricted_market', 'RESTRICTED', 'restricted_market', { country: blocked });
  if (!customer) return stop('restricted_market', 'MANUAL_REVIEW', 'customer_country_unknown');
  if (!use) return stop('restricted_market', 'MANUAL_REVIEW', 'use_country_unknown');
  pass('restricted_market', 'not_restricted');

  // 2. KINAN's agreement with the provider
  if (!provider) return stop('contract', 'MANUAL_REVIEW', 'provider_unknown');
  const pv = { provider: provider.id, provider_version: provider.version };
  if (provider.status === 'suspended') return stop('contract', 'TEMPORARILY_UNAVAILABLE', 'provider_suspended', pv);
  if (provider.status !== 'active') return stop('contract', 'TEMPORARILY_UNAVAILABLE', 'provider_disabled', pv);
  if (!provider.contract_confirmed_at) return stop('contract', 'MANUAL_REVIEW', 'contract_unconfirmed', pv);
  if (!BY_MODEL[provider.model]) return stop('contract', 'MANUAL_REVIEW', 'model_unknown', pv);
  pass('contract', provider.model, pv);

  // 3. Legal rule for the product, where the customer is and where it is used
  // 4. Payment and tax rules, when KINAN is the seller. With an affiliate the provider sells, charges and refunds.
  const kinds = provider.model === 'affiliate' ? ['legal'] : ['legal', 'payment', 'tax'];
  for (const kind of kinds) for (const country of kind === 'legal' ? [...new Set([customer, use])] : [customer]) {
    const rule = ruleFor(rules, kind, country);
    if (!rule) return stop(kind, 'MANUAL_REVIEW', `${kind}_rule_missing`, { country });
    const ref = { country, rule: String(rule.id) };
    if (rule.effect === 'deny') return stop(kind, 'RESTRICTED', `${kind}_rule_denies`, ref);
    if (rule.effect !== 'allow') return stop(kind, 'MANUAL_REVIEW', `${kind}_rule_review`, ref);
    pass(kind, 'allowed', ref);
  }
  if (provider.model === 'affiliate') pass('payment_and_tax', 'provider_is_the_seller');

  // 5. The provider's own country list, recently confirmed
  if (!coverage) return stop('provider_country', 'MANUAL_REVIEW', 'provider_country_unknown', { country: use });
  const age = now.getTime() - new Date(coverage.confirmed_at).getTime();
  if (!(age <= COUNTRY_FACT_DAYS * 86400e3)) return stop('provider_country', 'MANUAL_REVIEW', 'provider_country_outdated', { country: use });
  if (!coverage.offered) return stop('provider_country', 'TEMPORARILY_UNAVAILABLE', 'provider_does_not_offer', { country: use });
  pass('provider_country', 'offered', { country: use });

  // 6. Provider health
  if (!provider.last_refresh_ok_at) return stop('health', 'MANUAL_REVIEW', 'provider_never_reached', pv);
  if (provider.consecutive_failures >= MAX_FAILURES) return stop('health', 'TEMPORARILY_UNAVAILABLE', 'provider_down', pv);
  pass('health', 'ok');
  return end(BY_MODEL[provider.model], 'all_steps_passed');
}

module.exports = { decide, STATUS, COUNTRY_FACT_DAYS, MAX_FAILURES };
