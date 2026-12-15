// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';

/// Records every attempt (with a snapshot of its headers and body) and answers from [handler]. No real network.
class FakeAdapter implements HttpClientAdapter {
  FakeAdapter(this.handler);
  final FutureOr<ResponseBody> Function(RequestOptions o, int call) handler;
  final List<({String method, String path, Map<String, dynamic> headers, Object? data, Map<String, String> query})> calls = [];

  @override
  Future<ResponseBody> fetch(RequestOptions o, Stream<Uint8List>? body, Future<void>? cancel) async {
    calls.add((method: o.method, path: o.uri.path, headers: Map.of(o.headers), data: o.data, query: o.uri.queryParameters));
    return handler(o, calls.length);
  }

  /// Calls to [path] (e.g. `/api/auth/logout`).
  Iterable<({String method, String path, Map<String, dynamic> headers, Object? data, Map<String, String> query})> to(String path) =>
      calls.where((c) => c.path == path);

  @override
  void close({bool force = false}) {}
}

ResponseBody json(int status, Object body, {Map<String, List<String>> headers = const {}}) => ResponseBody.fromString(
  jsonEncode(body),
  status,
  headers: {
    Headers.contentTypeHeader: [Headers.jsonContentType],
    ...headers,
  },
);

/// A request that never reached the server (offline).
Never offline(RequestOptions o) => throw DioException(requestOptions: o, type: DioExceptionType.connectionError, error: 'offline (test)');
