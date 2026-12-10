// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:math';

import 'package:dio/dio.dart';

/// Retries transient failures with exponential backoff and jitter (default: 3 retries, 0.4 s → 0.8 s → 1.6 s, + jitter).
///
/// Never charges or orders twice:
///  * the request never reached the server (connection failed / connect timeout) → every method is retried;
///  * the server may have acted (send / receive timeout, 502 / 503 / 504, 429) → only safe methods
///    (GET, HEAD, OPTIONS, PUT, DELETE) or requests marked `Options(extra: {RetryInterceptor.retrySafe: true})` —
///    mark only endpoints the backend de-duplicates by `Idempotency-Key` (today: checkout).
/// Every retry re-sends the same `Idempotency-Key` (it is in the reused request headers).
class RetryInterceptor extends Interceptor {
  RetryInterceptor({
    required this._dio,
    this.maxRetries = 3,
    this.baseDelay = const Duration(milliseconds: 400),
    this.maxDelay = const Duration(seconds: 8),
    Future<void> Function(Duration)? sleep,
    Random? random,
  }) : _sleep = sleep ?? Future<void>.delayed,
       _random = random ?? Random();

  static const retrySafe = 'kinan.retry_safe';
  static const _attempt = 'kinan.retry_attempt';
  static const _safeMethods = {'GET', 'HEAD', 'OPTIONS', 'PUT', 'DELETE'};

  final Dio Function() _dio;
  final int maxRetries;
  final Duration baseDelay;
  final Duration maxDelay;
  final Future<void> Function(Duration) _sleep;
  final Random _random;

  @override
  Future<void> onError(DioException err, ErrorInterceptorHandler handler) async {
    final o = err.requestOptions;
    final attempt = (o.extra[_attempt] as int?) ?? 0;
    if (attempt >= maxRetries || !shouldRetry(err)) return handler.next(err);
    await _sleep(delayFor(err, attempt));
    o.extra[_attempt] = attempt + 1;
    try {
      handler.resolve(await _dio().fetch<dynamic>(o));
    } on DioException catch (e) {
      handler.next(e);
    }
  }

  /// Exposed for tests.
  bool shouldRetry(DioException err) {
    switch (err.type) {
      case DioExceptionType.connectionError:
      case DioExceptionType.connectionTimeout:
        return true;
      case DioExceptionType.cancel:
      case DioExceptionType.badCertificate:
      case DioExceptionType.transformTimeout: // the response arrived; decoding was slow
        return false;
      case DioExceptionType.sendTimeout:
      case DioExceptionType.receiveTimeout:
        return _mayRepeat(err.requestOptions);
      case DioExceptionType.badResponse:
      case DioExceptionType.unknown:
        final s = err.response?.statusCode;
        return (s == 429 || s == 502 || s == 503 || s == 504) && _mayRepeat(err.requestOptions);
    }
  }

  bool _mayRepeat(RequestOptions o) => _safeMethods.contains(o.method.toUpperCase()) || o.extra[retrySafe] == true;

  /// Exposed for tests. Honours `Retry-After` (seconds) on 429 / 503, capped at 30 s.
  Duration delayFor(DioException err, int attempt) {
    final retryAfter = int.tryParse(err.response?.headers.value('retry-after') ?? '');
    if (retryAfter != null && retryAfter >= 0) return Duration(seconds: min(retryAfter, 30));
    final exp = baseDelay * pow(2, attempt).toInt();
    final jitter = Duration(milliseconds: _random.nextInt(baseDelay.inMilliseconds + 1));
    final d = exp + jitter;
    return d > maxDelay ? maxDelay : d;
  }
}
