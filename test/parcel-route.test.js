const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('public/assets/route-orders.js','utf8');
const context = { KinanLang:{ t:key=>key }, esc:value=>String(value).replaceAll('<','&lt;').replaceAll('"','&quot;') };
vm.runInNewContext(source.slice(source.indexOf('function parcelRoute'),source.indexOf('function trackResult')), context);

test('a stale location never stands in for a missing carrier scan', () => {
  assert.equal(context.parcelRoute(null), '');
  assert.equal(context.parcelRoute({events:[{text:'Now'},{place:'Earlier'}]}),'');
  const html = context.parcelRoute({events:[{place:'<City>',text:'<b>Departed</b>'}]});
  assert.match(html,/Illustrative route/);
  assert.match(html,/&lt;City/);
  assert.doesNotMatch(html,/<b>Departed/);
  assert.equal(context.copyParcel(''), '');
  assert.match(context.copyParcel('KN"42'),/KN&quot;42/);
});

test('app and website share a local illustration with no remote resources', () => {
  const svg = fs.readFileSync('public/assets/parcel-route.svg','utf8');
  assert.equal(svg,fs.readFileSync('mobile/assets/images/parcel-route.svg','utf8'));
  assert.doesNotMatch(svg,/href=|<script|<image/);
});

test('the floating card uses the previous distinct scan and no invented stop', () => {
  const events = [{place:'Manchester',text:'At sorting centre'}, {place:' Manchester '}, {text:'Processing'}];
  assert.doesNotMatch(context.parcelRoute({events}), /Previous stop/);
  events.push({place:'<London>'}, {place:'Bristol'});
  const html = context.parcelRoute({events});
  assert.match(html,/Previous stop/);
  assert.match(html,/&lt;London/);
  assert.doesNotMatch(html,/Bristol|<London>/);
});
