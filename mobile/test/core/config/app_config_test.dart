// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_shop/core/config/app_config.dart';

void main() {
  AppConfig parse(String flavor, String url, {String prefix = '/api', String? native, bool logs = false}) =>
      AppConfig.parse(flavor: flavor, apiBaseUrl: url, apiPrefix: prefix, nativeFlavor: native, enableHttpLogs: logs);

  test('prod: kinan.shop over https only, logs forced off', () {
    final c = parse('prod', 'https://kinan.shop', logs: true, native: 'prod');
    expect(c.apiBaseUri.toString(), 'https://kinan.shop/api/');
    expect(c.enableHttpLogs, isFalse);
    expect(c.flavor.applicationId, 'shop.kinan.app');
    expect(() => parse('prod', 'http://kinan.shop'), throwsA(isA<AppConfigException>()));
    expect(() => parse('prod', 'https://evil.example'), throwsA(isA<AppConfigException>()));
    expect(() => parse('prod', 'https://user:pw@kinan.shop'), throwsA(isA<AppConfigException>()));
  });

  test('a versioned prefix is one define away', () {
    expect(parse('prod', 'https://kinan.shop/', prefix: '/api/v1').apiBaseUri.toString(), 'https://kinan.shop/api/v1/');
    expect(() => parse('prod', 'https://kinan.shop', prefix: 'api'), throwsA(isA<AppConfigException>()));
  });

  test('dev may use plain http to this computer only; staging/prod never local', () {
    expect(parse('dev', 'http://10.0.2.2:3000').apiBaseUri.toString(), 'http://10.0.2.2:3000/api/');
    expect(() => parse('dev', 'http://192.168.1.5:3000'), throwsA(isA<AppConfigException>()));
    expect(() => parse('staging', 'https://localhost'), throwsA(isA<AppConfigException>()));
    expect(parse('staging', 'https://staging.example.test').flavor, Flavor.staging);
  });

  test('flavor must be known, set, and match the native build', () {
    expect(() => parse('', 'https://kinan.shop'), throwsA(isA<AppConfigException>()));
    expect(() => parse('qa', 'https://kinan.shop'), throwsA(isA<AppConfigException>()));
    expect(() => parse('prod', 'https://kinan.shop', native: 'dev'), throwsA(isA<AppConfigException>()));
    expect(() => parse('staging', ''), throwsA(isA<AppConfigException>()));
  });

  test('config/*.json: dev and prod valid; staging waits for its URL', () {
    Map<String, dynamic> read(String f) => jsonDecode(File('config/$f.json').readAsStringSync()) as Map<String, dynamic>;
    for (final f in ['dev', 'prod']) {
      final j = read(f);
      final c = AppConfig.parse(
        flavor: j['FLAVOR'] as String,
        apiBaseUrl: j['API_BASE_URL'] as String,
        apiPrefix: j['API_PREFIX'] as String,
      );
      expect(c.flavor.name, f);
    }
    final s = read('staging');
    expect(() => AppConfig.parse(flavor: 'staging', apiBaseUrl: s['API_BASE_URL'] as String), throwsA(isA<AppConfigException>()));
    for (final f in ['dev', 'staging', 'prod']) {
      final text = File('config/$f.json').readAsStringSync().toLowerCase();
      for (final secret in ['sk_live', 'sk_test', 'secret', 'token', 'password', 'database_url']) {
        expect(text.contains(secret), isFalse, reason: '$f.json must not hold $secret');
      }
    }
  });
}
