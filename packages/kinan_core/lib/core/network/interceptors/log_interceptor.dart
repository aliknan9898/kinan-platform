// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';

/// dev / staging only: method, path, status and time. Never bodies, query strings, headers or tokens (personal data).
class SafeLogInterceptor extends Interceptor {
  SafeLogInterceptor([void Function(String)? print]) : _print = print ?? debugPrint;
  final void Function(String) _print;
  static const _start = 'kinan.log_start';

  @override
  void onRequest(RequestOptions options, RequestInterceptorHandler handler) {
    options.extra[_start] = DateTime.now().millisecondsSinceEpoch;
    handler.next(options);
  }

  @override
  void onResponse(Response<dynamic> response, ResponseInterceptorHandler handler) {
    _line(response.requestOptions, '${response.statusCode}');
    handler.next(response);
  }

  @override
  void onError(DioException err, ErrorInterceptorHandler handler) {
    _line(err.requestOptions, '${err.response?.statusCode ?? err.type.name}');
    handler.next(err);
  }

  void _line(RequestOptions o, String outcome) {
    final ms = DateTime.now().millisecondsSinceEpoch - ((o.extra[_start] as int?) ?? 0);
    _print('[api] ${o.method} ${o.uri.path} → $outcome (${ms}ms)');
  }
}
