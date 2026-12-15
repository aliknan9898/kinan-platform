// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:dio/dio.dart';

/// Adds the same context headers the website sends with every API call (`public/assets/common.js` → `api()`):
/// `X-Kinan-Lang` (backend texts in the customer's language) and `X-Kinan-Country` (prices, delivery and availability
/// for the confirmed delivery country). Read on each request, so a language or country change applies immediately.
class ContextHeadersInterceptor extends Interceptor {
  ContextHeadersInterceptor(this.headers);
  final Map<String, String> Function() headers;

  @override
  void onRequest(RequestOptions options, RequestInterceptorHandler handler) {
    try {
      for (final e in headers().entries) {
        if (e.value.isNotEmpty) options.headers[e.key] = e.value;
      }
    } catch (_) {
      // Context is optional: a request never fails because of it.
    }
    handler.next(options);
  }
}
