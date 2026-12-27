// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { quoteProviders } = require('../src/ship/offerFanout');

test('carrier quote fanout isolates one provider failure and preserves provider order', async () => {
  const providers = [
    { id: 'slow', timeoutMs: 40 },
    { id: 'broken' },
    { id: 'fast', covers: () => true }
  ];
  const result = await quoteProviders({
    providers,
    shipment: {},
    timeoutMs: 10,
    ask: async (provider, _shipment, timeout) => {
      if (provider.id === 'broken') throw new Error('socket timeout');
      if (provider.id === 'slow') {
        assert.equal(timeout, 40);
        await new Promise((resolve) => setTimeout(resolve, 5));
        return [{ code: 'S1' }];
      }
      return [{ code: 'F1' }, { code: 'F2' }];
    }
  });

  assert.equal(result.attempted, 3);
  assert.equal(result.failed, 1);
  assert.deepEqual(result.settled.map((x) => x.status), ['fulfilled', 'rejected', 'fulfilled']);
  assert.deepEqual(result.provider_results, [
    { provider: 'slow', status: 'answered', offers: 1 },
    { provider: 'broken', status: 'failed', offers: 0, reason: 'timeout' },
    { provider: 'fast', status: 'answered', offers: 2 }
  ]);
});

test('carrier quote fanout skips ineligible routes and never leaks provider errors', async () => {
  let calls = 0;
  const result = await quoteProviders({
    providers: [{ id: 'not-covered', covers: () => false }, { id: 'bad' }],
    shipment: {},
    timeoutMs: 5,
    ask: async () => { calls += 1; throw new Error('secret token https://private.example'); }
  });
  assert.equal(calls, 1);
  assert.equal(result.attempted, 1);
  assert.equal(result.failed, 1);
  assert.deepEqual(result.provider_results, [
    { provider: 'bad', status: 'failed', offers: 0, reason: 'provider_error' }
  ]);
  assert.equal(JSON.stringify(result.provider_results).includes('secret'), false);
});

test('carrier quote fanout returns an empty result when no carrier covers the route', async () => {
  const result = await quoteProviders({
    providers: [{ id: 'cn-only', covers: () => false }],
    shipment: {},
    timeoutMs: 5,
    ask: async () => { throw new Error('must not run'); }
  });
  assert.equal(result.attempted, 0);
  assert.equal(result.failed, 0);
  assert.deepEqual(result.settled, []);
});
