// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:dio/dio.dart';

import '../config/app_config.dart';
import '../error/api_exception.dart';
import '../storage/token_store.dart';
import 'interceptors/auth_interceptor.dart';
import 'interceptors/context_headers_interceptor.dart';
import 'interceptors/idempotency_interceptor.dart';
import 'interceptors/log_interceptor.dart';
import 'interceptors/retry_interceptor.dart';

/// Builds the app's single [Dio]. Interceptor order matters:
///   0. context headers (language, delivery country — as the website sends them)
///   1. idempotency key (once per request, kept on every retry)
///   2. auth (current token on every attempt; 401 → refresh / sign-out)
///   3. retry (transient failures)
///   4. safe logging (dev / staging)
Dio createDio({
  required AppConfig config,
  required TokenStore tokens,
  SessionRefresher? refresher,
  void Function()? onSessionExpired,
  HttpClientAdapter? adapter,
  Future<void> Function(Duration)? sleep,
  Map<String, String> Function()? contextHeaders,
}) {
  final options = BaseOptions(
    baseUrl: config.apiBaseUri.toString(),
    connectTimeout: AppConfig.connectTimeout,
    receiveTimeout: AppConfig.receiveTimeout,
    sendTimeout: AppConfig.sendTimeout,
    responseType: ResponseType.json,
    contentType: Headers.jsonContentType,
    headers: {'Accept': 'application/json', 'X-Kinan-Client': 'mobile/${config.flavor.name}'},
  );
  final dio = Dio(options);
  if (adapter != null) dio.httpClientAdapter = adapter;
  // The refresh call has its own client: no auth interceptor (no loops), same base URL and timeouts.
  final refreshDio = Dio(options.copyWith());
  if (adapter != null) refreshDio.httpClientAdapter = adapter;
  dio.interceptors.addAll([
    if (contextHeaders != null) ContextHeadersInterceptor(contextHeaders),
    IdempotencyInterceptor(),
    AuthInterceptor(
      tokens: tokens,
      dio: () => dio,
      refresher: refresher ?? HttpSessionRefresher(refreshDio),
      onSessionExpired: onSessionExpired,
    ),
    RetryInterceptor(dio: () => dio, sleep: sleep),
    if (config.enableHttpLogs) SafeLogInterceptor(),
  ]);
  return dio;
}

/// Thin typed wrapper used by the feature data sources. Every failure surfaces as [ApiException].
class ApiClient {
  ApiClient(this.dio);
  final Dio dio;

  Future<T> get<T>(String path, {Map<String, dynamic>? query, Options? options, CancelToken? cancel}) =>
      _call(() => dio.get<T>(path, queryParameters: query, options: options, cancelToken: cancel));

  Future<T> post<T>(String path, {Object? data, Options? options, CancelToken? cancel}) =>
      _call(() => dio.post<T>(path, data: data, options: options, cancelToken: cancel));

  Future<T> put<T>(String path, {Object? data, Options? options, CancelToken? cancel}) =>
      _call(() => dio.put<T>(path, data: data, options: options, cancelToken: cancel));

  Future<T> patch<T>(String path, {Object? data, Options? options, CancelToken? cancel}) =>
      _call(() => dio.patch<T>(path, data: data, options: options, cancelToken: cancel));

  Future<T> delete<T>(String path, {Object? data, Options? options, CancelToken? cancel}) =>
      _call(() => dio.delete<T>(path, data: data, options: options, cancelToken: cancel));

  Future<T> _call<T>(Future<Response<T>> Function() send) async {
    try {
      return (await send()).data as T;
    } on DioException catch (e) {
      throw ApiException.fromDio(e);
    }
  }
}

/// The second, deliberately bare client: direct uploads to pre-signed storage URLs (return evidence on R2).
/// No base URL and NO interceptors — the customer's Bearer token, idempotency keys and retries must never reach a
/// third-party storage host. Only https URLs are accepted (see `HttpEvidenceUploader`).
Dio createUploadDio({HttpClientAdapter? adapter}) {
  final dio = Dio(
    BaseOptions(
      connectTimeout: AppConfig.connectTimeout,
      // A 50 MB video on a slow mobile connection: generous send timeout, short answer timeout.
      sendTimeout: const Duration(minutes: 10),
      receiveTimeout: AppConfig.receiveTimeout,
      responseType: ResponseType.plain,
    ),
  );
  if (adapter != null) dio.httpClientAdapter = adapter;
  return dio;
}
