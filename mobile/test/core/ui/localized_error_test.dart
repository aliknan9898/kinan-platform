// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_core/core/error/api_exception.dart';
import 'package:kinan_core/core/ui/widgets.dart' show localizedError;

ApiException _answer(int status, Map<String, Object?> body) {
  final options = RequestOptions(path: '/api/orders');
  return ApiException.fromDio(
    DioException(
      requestOptions: options,
      type: DioExceptionType.badResponse,
      response: Response<Object?>(requestOptions: options, statusCode: status, data: body),
    ),
  );
}

void main() {
  // The owner's maintenance or pause notice (admin → App control) comes with an Arabic copy in `error_ar`.
  final paused = _answer(503, {'error': 'Checkout is paused for a moment.', 'error_ar': 'الدفع متوقف مؤقتًا.', 'code': 'CHECKOUT_PAUSED'});

  test('error_ar is read from the answer', () {
    expect(paused.messageAr, 'الدفع متوقف مؤقتًا.');
    expect(paused.kind, ApiErrorKind.server);
  });

  test('Arabic shows the Arabic notice, English the English one', () {
    expect(localizedError('net', 'generic', paused, language: 'ar'), 'الدفع متوقف مؤقتًا.');
    expect(localizedError('net', 'generic', paused), 'Checkout is paused for a moment.');
  });

  test('without error_ar the Arabic screen keeps the server message', () {
    final plain = _answer(409, {'error': 'Out of stock'});
    expect(plain.messageAr, isNull);
    expect(localizedError('net', 'generic', plain, language: 'ar'), 'Out of stock');
  });
}
