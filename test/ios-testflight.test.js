// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
// The signed iPhone build: manual, approved, internal testers only, and never sent with a capability missing.
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync, writeFileSync, mkdtempSync, rmSync } = require('node:fs');
const { spawnSync } = require('node:child_process');
const { tmpdir } = require('node:os');
const { join } = require('node:path');

const yml = readFileSync(join(__dirname, '../.github/workflows/mobile-ci.yml'), 'utf8');
const job = yml.split(/\n {2}ios-testflight:\n/)[1].split(/\n {2}(?:#|[a-z][\w-]*:)/)[0];

test('the signed iPhone build runs only by hand, in the protected environment, for internal testers', () => {
  assert.match(job, /if: github\.event_name == 'workflow_dispatch' && inputs\.signed_ios\n/);
  assert.match(job, /environment: release\n/);
  assert.match(job, /testFlightInternalTestingOnly -bool true/);
  assert.match(yml, /signed_ios:\n[^\n]+\n\s+type: boolean\n\s+default: false/);
  assert.doesNotMatch(job, /upload-artifact/);
  // The key's text is given to one step only, and the check comes before the upload.
  assert.equal(job.match(/ASC_PRIVATE_KEY: \$\{\{ secrets\.ASC_PRIVATE_KEY \}\}/g).length, 1);
  assert.ok(job.indexOf('check_signed_entitlements.py') < job.indexOf('export_archive "$RUNNER_TEMP/upload.plist"'));
});

test('the signed app must carry every capability', () => {
  const dir = mkdtempSync(join(tmpdir(), 'kinan-ent-'));
  const tool = join(__dirname, '../mobile/tool/check_signed_entitlements.py');
  const check = (over = {}) => {
    const v = { aps: 'production', team: 'ABCDE12345', apple: '<key>com.apple.developer.applesignin</key><array><string>Default</string></array>', debug: 'false', ...over };
    const f = join(dir, 'signed.plist');
    writeFileSync(f, `<?xml version="1.0" encoding="UTF-8"?><plist version="1.0"><dict>
<key>application-identifier</key><string>${v.team}.shop.kinan.app</string>
<key>com.apple.developer.team-identifier</key><string>${v.team}</string>
<key>aps-environment</key><string>${v.aps}</string>${v.apple}
<key>com.apple.developer.associated-domains</key><array><string>applinks:kinan.shop</string></array>
<key>com.apple.developer.in-app-payments</key><array><string>merchant.shop.kinan.app</string></array>
<key>get-task-allow</key><${v.debug}/></dict></plist>`);
    return spawnSync('python3', ['-I', tool, f, 'ABCDE12345'], { encoding: 'utf8' });
  };
  try {
    const good = check();
    assert.equal(good.status, 0, good.stdout + good.stderr);
    assert.match(check({ aps: 'development' }).stdout, /aps-environment/);
    assert.match(check({ apple: '' }).stdout, /applesignin/);
    assert.match(check({ team: 'ZZZZZ99999' }).stdout, /team-identifier/);
    assert.match(check({ debug: 'true' }).stdout, /development build/);
    assert.equal(check({ apple: '' }).status, 1);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
