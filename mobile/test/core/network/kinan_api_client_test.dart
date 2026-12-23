// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_shop/core/error/api_exception.dart';
import 'package:kinan_shop/core/network/kinan_api_client.dart';

import '../../support/api_fixture.dart';
import '../../support/fake_http.dart';

void main() {
  test('JsonReader: wrong types are a contract break (BAD_RESPONSE), optional fields are lenient', () {
    const r = JsonReader({
      's': 'x',
      'n': 3,
      'f': 2.5,
      'z': '',
      'o': {'a': 1},
      'l': [
        {'k': 'v'},
        7,
      ],
      't': 1700000000000,
    });
    expect(r.str('s'), 'x');
    expect(r.integer('n'), 3);
    expect(r.intOrNull('f'), isNull);
    expect(r.strOrNull('z'), isNull);
    expect(r.objOrNull('o')!.integer('a'), 1);
    expect(r.objects('l').single.str('k'), 'v');
    expect(r.objects('missing'), isEmpty);
    expect(r.timeOrNull('t'), DateTime.utc(2023, 11, 14, 22, 13, 20));
    for (final f in [() => r.str('n'), () => r.integer('f'), () => r.objects('s'), () => r.money('s', 'USD')]) {
      expect(f, throwsA(isA<ApiException>().having((e) => e.code, 'code', 'BAD_RESPONSE')));
    }
  });

  test('postObject: a user-repeated action sends the same Idempotency-Key; a non-object answer is BAD_RESPONSE', () async {
    final a = FakeAdapter((o, n) => n == 3 ? json(200, [1]) : json(200, {'ok': true}));
    final api = kinanClient(a);
    await api.postObject('v1/rma', {'x': 1}, (r) => r.flag('ok'), idempotencyKey: 'attempt-1');
    await api.postObject('v1/rma', {'x': 1}, (r) => r.flag('ok'), idempotencyKey: 'attempt-1');
    expect(a.calls.map((c) => c.headers['Idempotency-Key']), ['attempt-1', 'attempt-1']);
    expect(a.calls.first.path, '/api/v1/rma');
    await expectLater(api.getObject('v1/x', (r) => r), throwsA(isA<ApiException>().having((e) => e.code, 'code', 'BAD_RESPONSE')));
  });

  test('paths are URL-encoded ids under the API prefix', () {
    expect(KinanPaths.orderTracking('ord/1'), 'v1/orders/ord%2F1/tracking');
    expect(KinanPaths.cardPayment('o1'), 'buyer/orders/o1/card-payment');
  });
}
