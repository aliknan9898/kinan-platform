// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';

/**
 * Ask each eligible carrier adapter independently.
 *
 * A carrier failure is isolated to that carrier: fulfilled offers from other carriers
 * remain usable. The result order follows the configured provider order, regardless of
 * response timing. Only safe diagnostic metadata is returned; provider errors and
 * response bodies are never exposed to customers.
 */
async function quoteProviders({ providers, shipment, ask, timeoutMs }) {
  if (!Array.isArray(providers)) throw new TypeError('providers must be an array');
  if (typeof ask !== 'function') throw new TypeError('ask must be a function');

  const eligible = providers.filter((provider) => !provider.covers || provider.covers(shipment));
  const settled = await Promise.allSettled(
    eligible.map((provider) => ask(provider, shipment, Math.max(timeoutMs, provider.timeoutMs || 0)))
  );
  const failed = settled.filter((item) => item.status === 'rejected').length;
  const provider_results = settled.map((item, index) => {
    const provider = eligible[index];
    if (item.status === 'fulfilled') {
      return { provider: provider.id, status: 'answered', offers: item.value.length };
    }
    const message = String(item.reason?.message || '').toLowerCase();
    const reason = /timeout|timed out|abort/.test(message) ? 'timeout' : 'provider_error';
    return { provider: provider.id, status: 'failed', offers: 0, reason };
  });

  return {
    settled,
    providers: eligible,
    attempted: eligible.length,
    failed,
    provider_results
  };
}

module.exports = { quoteProviders };
