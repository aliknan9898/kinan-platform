const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const source = require('node:fs').readFileSync('public/assets/common.js', 'utf8');
function shop(native, orderStatus = 'paid') {
  const events = [], requests = [], values = new Map(), listeners = {};
  const window = { KinanNative: native, addEventListener: (name, fn) => { events.push(name); listeners[name] = fn; } };
  const K = vm.runInNewContext(source + '\nK', {
    window, URLSearchParams, document: { addEventListener() {} }, location: { pathname: '/shop' },
    localStorage: { getItem: k => values.get(k), setItem: (k,v) => values.set(k,v), removeItem: k => values.delete(k) },
    fetch: async (path, opts) => {
      requests.push([path, opts.method, opts.body && JSON.parse(opts.body)]);
      return { ok: true, json: async () => ({ status: orderStatus }) };
    }
  });
  return { K, events, requests, listeners };
}
test('only browsers offer install and native push is registered and removed', async () => {
  assert.ok(shop().events.includes('beforeinstallprompt'));
  const { K, events, requests } = shop({ version:'1', call:async name => {
    if (name === 'appInfo') return { pushAvailable:true };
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

test('unconfigured Firebase does not offer a broken notification switch', async () => {
  const { K, requests } = shop({ call: async () => ({pushAvailable:false}) });
  const panel = {};
  await K.pushPanel(panel,'shop');
  assert.equal(panel.textContent,'Notifications unavailable');
  assert.equal(requests.length,0);
});
for (const state of ['cancelled','refunded','pending_payment','attention','unknown']) {
  test('native sheet success cannot override server state ' + state, async () => {
    const { K } = shop({call:async () => ({status:'paid'})},state);
    await assert.rejects(K.payNative('id',{}, { total:12.34, currency:'usd' }),/Payment/);
  });
}

test('rotation replaces a registered token and respects opt-out', async () => {
  let token = 'first';
  const { K, requests, listeners } = shop({version:'1', call:async () => ({token, platform:'android'})});
  const refresh = () => listeners['kinan-native']({ detail:{ type:'pushTokenChanged' } });
  await refresh();
  assert.equal(requests.length,0);
  await K.enablePush('shop');
  token = 'second';
  await refresh();
  await K.disablePush();
  await refresh();
  assert.deepEqual(requests.map(([,method,body]) => [method,body.token]), [
    ['POST','first'], ['POST','second'], ['DELETE','first'], ['DELETE','second']
  ]);
});
