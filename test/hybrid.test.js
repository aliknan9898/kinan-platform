const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const source = require('node:fs').readFileSync('public/assets/common.js', 'utf8');
function shop(native) {
  const events = [], requests = [], values = new Map();
  const window = { KinanNative: native, addEventListener: name => events.push(name) };
  const K = vm.runInNewContext(source + '\nK', {
    window, URLSearchParams, document: { addEventListener() {} }, location: { pathname: '/shop' },
    localStorage: { getItem: k => values.get(k), setItem: (k,v) => values.set(k,v), removeItem: k => values.delete(k) },
    fetch: async (path, opts) => {
      requests.push([path, opts.method, opts.body && JSON.parse(opts.body)]);
      return { ok: true, json: async () => ({ status: 'paid' }) };
    }
  });
  return { K, events, requests };
}
test('only browsers offer install and native push is registered and removed', async () => {
  assert.ok(shop().events.includes('beforeinstallprompt'));
  const { K, events, requests } = shop({ version:'1', call:async name => {
    assert.equal(name,'pushRegister');
    return { token:'mock', platform:'ios' };
  } });
  assert.ok(!events.includes('beforeinstallprompt'));
  await K.enablePush('shop');
  assert.equal(await K.pushState(),'on');
  await K.disablePush();
  assert.deepEqual(requests, [
    ['/api/push/devices','POST',{ token:'mock', platform:'ios', provider:'fcm', app:'shop', app_version:'1' }],
    ['/api/push/devices','DELETE',{token:'mock'}]
  ]);
});
for (const status of ['paid','failed','canceled']) test('PaymentSheet ' + status, async () => {
  const { K, requests } = shop({call:async (name,args) => {
    assert.equal(name,'pay');
    assert.equal(args.amount_minor,1234);
    return { status };
  }});
  const result = K.payNative('id',{}, { total:12.34, currency:'usd' });
  if (status === 'failed') await assert.rejects(result,/Payment failed/);
  else assert.equal(await result,status === 'paid');
  assert.deepEqual(requests.map(r => r[0]),status === 'paid' ? ['/api/buyer/orders/id/confirm-card'] : []);
});
