// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:dio/dio.dart';
import 'package:uuid/uuid.dart';

/// Gives every state-changing request (POST / PUT / PATCH / DELETE) an `Idempotency-Key` once. The key is stored in the
/// request's headers, so every retry of that request (retry interceptor, token refresh) sends the same key and the
/// backend can return the first result instead of acting twice (it does so for checkout today).
///
/// A caller that repeats a user action after showing an error should pass the SAME key again via
/// `Options(headers: {'Idempotency-Key': key})`, e.g. a checkout retried from the payment screen.
class IdempotencyInterceptor extends Interceptor {
  IdempotencyInterceptor({String Function()? newKey}) : _newKey = newKey ?? (() => const Uuid().v4());

  static const header = 'Idempotency-Key';
  static const _methods = {'POST', 'PUT', 'PATCH', 'DELETE'};
  final String Function() _newKey;

  @override
  void onRequest(RequestOptions options, RequestInterceptorHandler handler) {
    final has = options.headers.keys.any((k) => k.toLowerCase() == header.toLowerCase());
    if (_methods.contains(options.method.toUpperCase()) && !has) options.headers[header] = _newKey();
    handler.next(options);
  }
}
