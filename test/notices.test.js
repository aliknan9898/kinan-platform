'use strict';
/* One-off seller notice: preview counts, sent once per seller (Kinan store and deleted accounts skipped),
   Arabic for Arabic sellers, owner only. Email is not set up in tests, so nothing leaves. */
const test = require('node:test');
const assert = require('node:assert');
const os = require('os'); const fs = require('fs'); const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'notices-'));
delete process.env.BREVO_API_KEY;
const db = require('../src/db');
const notices = require('../src/services/admin/notices');

for (const [i, status, extra] of [[1, 'active'], [2, 'paused'], [3, 'pending'], [4, 'active', { official: true }]]) {
  db.users.insert({ id: `u${i}`, email: `s${i}@x.com`, role: 'seller', status: 'active' });
  db.sellers.insert({ id: `s${i}`, user_id: `u${i}`, status, shop_name: `Shop ${i}`, ...(extra || {}) });
}
db.users.insert({ id: 'u5', email: 'gone@deleted.invalid', role: 'seller', status: 'deleted' });
db.sellers.insert({ id: 's5', user_id: 'u5', status: 'active', shop_name: 'Gone' });

test('company notice: preview, once per seller, company details in the text', async () => {
  const p = notices.preview('company-uk-2026-12');
  assert.strictEqual(p.total, 3, 'three shops, not the Kinan store nor the deleted account');
  assert.strictEqual(p.to_send, 3);
  assert.ok(p.lines.join(' ').includes('KINAN COMMERCE LTD') && p.lines.join(' ').includes('17613327'));
  assert.ok(p.ar.lines.join(' ').includes('إنجلترا وويلز'));
  const r1 = await notices.send('company-uk-2026-12');
  assert.deepStrictEqual([r1.sent, r1.skipped], [3, 0]);
  const r2 = await notices.send('company-uk-2026-12');
  assert.deepStrictEqual([r2.sent, r2.skipped], [0, 3], 'never twice');
  assert.strictEqual(notices.preview('company-uk-2026-12').to_send, 0);
  assert.strictEqual(db.mail.all((m) => /^notice:company-uk-2026-12:/.test(m.key)).length, 3);
  assert.strictEqual(notices.preview('nope'), null);
});
