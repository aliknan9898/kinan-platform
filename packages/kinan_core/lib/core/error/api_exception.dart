// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:dio/dio.dart';

enum ApiErrorKind { network, timeout, unauthorized, forbidden, notFound, conflict, validation, rateLimited, server, cancelled, unknown }

/// The single error type the data layer throws. The backend answers `{ error, code?, details?, error_id? }`.
class ApiException implements Exception {
  const ApiException(this.kind, {this.statusCode, this.code, this.message, this.messageAr, this.details, this.errorId});

  final ApiErrorKind kind;
  final int? statusCode;

  /// Machine-readable backend code (e.g. `RMA_ALREADY_CLAIMED`, `TOTAL_CHANGED`), when the backend sent one.
  final String? code;

  /// Backend message, already written for customers (English or the request's Accept-Language).
  final String? message;

  /// The same message in Arabic, when the backend sent one (`error_ar`: maintenance and pauses set by the owner).
  final String? messageAr;
  final Object? details;

  /// Support reference for 5xx errors.
  final String? errorId;

  factory ApiException.fromDio(DioException e) {
    switch (e.type) {
      case DioExceptionType.connectionTimeout:
      case DioExceptionType.sendTimeout:
      case DioExceptionType.receiveTimeout:
      case DioExceptionType.transformTimeout:
        return const ApiException(ApiErrorKind.timeout);
      case DioExceptionType.connectionError:
        return const ApiException(ApiErrorKind.network);
      case DioExceptionType.cancel:
        return const ApiException(ApiErrorKind.cancelled);
      case DioExceptionType.badCertificate:
        return const ApiException(ApiErrorKind.network, message: 'The secure connection could not be verified.');
      case DioExceptionType.badResponse:
      case DioExceptionType.unknown:
        break;
    }
    final status = e.response?.statusCode;
    if (status == null) return ApiException(ApiErrorKind.unknown, message: e.message);
    final body = e.response?.data;
    final map = body is Map ? body : const {};
    String? str(Object? v) => v is String && v.isNotEmpty ? v : null;
    final kind = switch (status) {
      401 => ApiErrorKind.unauthorized,
      403 => ApiErrorKind.forbidden,
      404 => ApiErrorKind.notFound,
      409 => ApiErrorKind.conflict,
      400 || 422 => ApiErrorKind.validation,
      429 => ApiErrorKind.rateLimited,
      >= 500 => ApiErrorKind.server,
      _ => ApiErrorKind.unknown,
    };
    return ApiException(
      kind,
      statusCode: status,
      code: str(map['code']),
      message: str(map['error']),
      messageAr: str(map['error_ar']),
      details: map['details'],
      errorId: str(map['error_id']),
    );
  }

  @override
  String toString() => 'ApiException($kind, status: $statusCode, code: $code)';
}
