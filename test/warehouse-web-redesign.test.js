'use strict';
/* Warehouse web redesign (phase E5): Admin graphite artwork and tokens, glove-sized controls, and the Libya
   receiving page as a full page that keeps its scan → receive → label flow. Static checks; no network. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

test('the China warehouse uses its own royal blue, artwork and large controls', () => {
  const wh = read('public/warehouse.html');
  assert.match(wh, /--accent:#1d4ed8;/); assert.match(wh, /--nav:#1d4ed8;/); assert.deepStrictEqual(wh.match(/--bg:#\w+/g), ['--bg:#e8eefd', '--bg:#0a1022'], 'one background per theme'); assert.match(wh, /--bad:#c0261d;/);
  assert.doesNotMatch(wh, /#205f70|#1a3740|logo-main\.png/);
  assert.match(wh, /input, select \{ min-height:56px;/);
  assert.match(wh, /button\.btn, button\.ghost, \.btn \{ min-height:56px;/);
  for (const queue of ['received', 'unmatched', 'ready_to_ship', 'awaiting_parcels', 'in_transit']) assert.match(wh, new RegExp(`\\['${queue}', '`), queue);
  assert.match(wh, /Camera scanning isn’t available here/, 'manual entry when the camera cannot scan');
});

test('the Libya receiving page is a full page with the same flow', () => {
  const ly = read('public/warehouse-libya.html');
  for (const id of ['scan', 'code', 'status', 'receipt', 'items', 'label', 'reference', 'print']) assert.match(ly, new RegExp(`id="${id}"`), id);
  assert.match(ly, /<meta name="robots" content="noindex">/);
  assert.match(ly, /logo-admin\.png/);
  assert.match(ly, /min-height:56px/);
  assert.match(ly, /\[hidden\] \{ display:none !important; \}/, 'hidden cards stay hidden');
  assert.match(ly, /\/api\/admin\/ly\/inbound\//);
  assert.match(ly, /dataset\.tone = 'bad'/, 'errors stand out');
});
