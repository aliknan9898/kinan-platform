// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:async';
import 'dart:convert';
import 'dart:math';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_shop/core/config/app_config.dart';
import 'package:kinan_shop/core/error/api_exception.dart';
import 'package:kinan_shop/core/network/api_client.dart';
import 'package:kinan_shop/core/network/interceptors/auth_interceptor.dart';
import 'package:kinan_shop/core/network/interceptors/retry_interceptor.dart';
import 'package:kinan_shop/core/storage/token_store.dart';

/// Records every attempt (with a snapshot of its headers) and answers from [handler].
class FakeAdapter implements HttpClientAdapter {
  FakeAdapter(this.handler);
  final FutureOr<ResponseBody> Function(RequestOptions o, int call) handler;
  final List<({String method, String path, Map<String, dynamic> headers})> calls = [];

  @override
  Future<ResponseBody> fetch(RequestOptions o, Stream<Uint8List>? body, Future<void>? cancel) async {
    calls.add((method: o.method, path: o.uri.path, headers: Map.of(o.headers)));
    return handler(o, calls.length);
  }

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

class FakeRefresher implements SessionRefresher {
  FakeRefresher(this.answer);
  final Future<AuthTokens?> Function() answer;
  int calls = 0;
  @override
  Future<AuthTokens?> refresh(String refreshToken) {
    calls++;
    return answer();
  }
}

void main() {
  final config = AppConfig.parse(flavor: 'prod', apiBaseUrl: 'https://kinan.shop');
  late List<Duration> slept;
  setUp(() => slept = []);

  ({ApiClient api, FakeAdapter adapter, InMemoryTokenStore tokens, List<String> events}) build(
    FutureOr<ResponseBody> Function(RequestOptions o, int call) handler, {
    AuthTokens? session,
    SessionRefresher? refresher,
  }) {
    final adapter = FakeAdapter(handler);
    final tokens = InMemoryTokenStore(session);
    final events = <String>[];
    final dio = createDio(
      config: config,
      tokens: tokens,
      refresher: refresher ?? FakeRefresher(() async => null),
      onSessionExpired: () => events.add('expired'),
      adapter: adapter,
      sleep: (d) async => slept.add(d),
    );
    return (api: ApiClient(dio), adapter: adapter, tokens: tokens, events: events);
  }

  test('base URL, client header, bearer token for a session, none for guests or skipAuth', () async {
    final s = build((o, _) => json(200, {'ok': true}), session: const AuthTokens(accessToken: 'tok_A'));
    await s.api.get<Map<String, dynamic>>('me');
    expect(s.adapter.calls.single.path, '/api/me');
    expect(s.adapter.calls.single.headers['Authorization'], 'Bearer tok_A');
    expect(s.adapter.calls.single.headers['X-Kinan-Client'], 'mobile/prod');
    await s.api.get<Map<String, dynamic>>('catalog', options: Options(extra: {AuthInterceptor.skipAuth: true}));
    expect(s.adapter.calls.last.headers.containsKey('Authorization'), isFalse);
    final guest = build((o, _) => json(200, {'ok': true}));
    await guest.api.get<Map<String, dynamic>>('catalog');
    expect(guest.adapter.calls.single.headers.containsKey('Authorization'), isFalse);
  });

  test('state-changing requests get one Idempotency-Key; GET none; a caller key is kept', () async {
    final s = build((o, _) => json(200, {'ok': true}));
    await s.api.post<Map<String, dynamic>>('buyer/checkout', data: {'items': []});
    await s.api.get<Map<String, dynamic>>('catalog');
    await s.api.post<Map<String, dynamic>>('buyer/checkout', options: Options(headers: {'Idempotency-Key': 'checkout_retry_0001'}));
    final key = s.adapter.calls[0].headers['Idempotency-Key'] as String;
    expect(RegExp(r'^[A-Za-z0-9_-]{8,100}$').hasMatch(key), isTrue); // the backend's accepted format
    expect(s.adapter.calls[1].headers.containsKey('Idempotency-Key'), isFalse);
    expect(s.adapter.calls[2].headers['Idempotency-Key'], 'checkout_retry_0001');
  });

  test('connection failure: POST retried with the SAME Idempotency-Key, with backoff', () async {
    final s = build(
      (o, call) => call == 1 ? throw DioException.connectionError(requestOptions: o, reason: 'offline') : json(200, {'id': 'ord_1'}),
    );
    final out = await s.api.post<Map<String, dynamic>>('buyer/checkout', data: {'items': []});
    expect(out['id'], 'ord_1');
    expect(s.adapter.calls, hasLength(2));
    expect(s.adapter.calls[1].headers['Idempotency-Key'], s.adapter.calls[0].headers['Idempotency-Key']);
    expect(slept, hasLength(1));
  });

  test('server may have acted (503): POST not repeated unless marked retry-safe; GET retried up to 3 times', () async {
    final post = build((o, _) => json(503, {'error': 'busy'}));
    await expectLater(
      post.api.post<dynamic>('buyer/account/delete'),
      throwsA(isA<ApiException>().having((e) => e.kind, 'kind', ApiErrorKind.server)),
    );
    expect(post.adapter.calls, hasLength(1));

    final safe = build((o, call) => call < 3 ? json(503, {'error': 'busy'}) : json(200, {'id': 'ord_2'}));
    final out = await safe.api.post<Map<String, dynamic>>('buyer/checkout', options: Options(extra: {RetryInterceptor.retrySafe: true}));
    expect(out['id'], 'ord_2');
    expect(safe.adapter.calls.map((c) => c.headers['Idempotency-Key']).toSet(), hasLength(1));

    final get = build((o, _) => json(502, {'error': 'bad gateway'}));
    await expectLater(get.api.get<dynamic>('catalog'), throwsA(isA<ApiException>()));
    expect(get.adapter.calls, hasLength(4)); // 1 + 3 retries
    expect(slept.take(3).every((d) => d >= const Duration(milliseconds: 400) && d <= const Duration(seconds: 8)), isTrue);
  });

  test('401: concurrent requests share ONE refresh, then each is retried once with the new token', () async {
    final gate = Completer<void>();
    final refresher = FakeRefresher(() async {
      await gate.future;
      return const AuthTokens(accessToken: 'tok_NEW', refreshToken: 'ref_NEW');
    });
    final s = build(
      (o, _) =>
          o.headers['Authorization'] == 'Bearer tok_NEW' ? json(200, {'ok': o.uri.path}) : json(401, {'error': 'Please sign in first'}),
      session: const AuthTokens(accessToken: 'tok_OLD', refreshToken: 'ref_OLD'),
      refresher: refresher,
    );
    final all = Future.wait([
      for (final p in ['a', 'b', 'c']) s.api.get<Map<String, dynamic>>('buyer/$p'),
    ]);
    await Future<void>.delayed(const Duration(milliseconds: 20));
    gate.complete();
    final out = await all;
    expect(out.map((m) => m['ok']), ['/api/buyer/a', '/api/buyer/b', '/api/buyer/c']);
    expect(refresher.calls, 1);
    expect((await s.tokens.read())!.accessToken, 'tok_NEW');
    expect(s.events, isEmpty);
  });

  test('401 without a refresh token (today\'s backend): session cleared once, app back to guest', () async {
    final s = build((o, _) => json(401, {'error': 'Please sign in first'}), session: const AuthTokens(accessToken: 'tok_OLD'));
    await expectLater(
      s.api.get<dynamic>('buyer/orders'),
      throwsA(isA<ApiException>().having((e) => e.kind, 'kind', ApiErrorKind.unauthorized)),
    );
    expect(await s.tokens.read(), isNull);
    expect(s.events, ['expired']);
    expect(s.adapter.calls, hasLength(1));
  });

  test('refresh outcome unknown (offline): the customer stays signed in', () async {
    final refresher = FakeRefresher(() async => throw DioException.connectionError(requestOptions: RequestOptions(), reason: 'offline'));
    final s = build(
      (o, _) => json(401, {'error': 'expired'}),
      session: const AuthTokens(accessToken: 'tok_OLD', refreshToken: 'ref_OLD'),
      refresher: refresher,
    );
    await expectLater(s.api.get<dynamic>('buyer/orders'), throwsA(isA<ApiException>()));
    expect((await s.tokens.read())!.accessToken, 'tok_OLD');
    expect(s.events, isEmpty);
  });

  test('401 after another sign-in already replaced the token: retried with it, no refresh, nothing cleared', () async {
    final refresher = FakeRefresher(() async => null);
    late InMemoryTokenStore store;
    final s = build(
      (o, call) {
        if (call == 1) {
          unawaited(store.write(const AuthTokens(accessToken: 'tok_FRESH'))); // a concurrent sign-in
          return json(401, {'error': 'expired'});
        }
        return json(200, {'auth': o.headers['Authorization']});
      },
      session: const AuthTokens(accessToken: 'tok_OLD'),
      refresher: refresher,
    );
    store = s.tokens;
    final out = await s.api.get<Map<String, dynamic>>('buyer/orders');
    expect(out['auth'], 'Bearer tok_FRESH');
    expect(refresher.calls, 0);
    expect(s.events, isEmpty);
  });

  test('backend error body → ApiException with code, message, details', () async {
    final s = build(
      (o, _) => json(409, {
        'error': 'The total changed',
        'code': 'TOTAL_CHANGED',
        'details': {'total': 12.5},
      }),
    );
    await expectLater(
      s.api.post<dynamic>('buyer/checkout'),
      throwsA(
        isA<ApiException>()
            .having((e) => e.kind, 'kind', ApiErrorKind.conflict)
            .having((e) => e.code, 'code', 'TOTAL_CHANGED')
            .having((e) => e.message, 'message', 'The total changed'),
      ),
    );
  });

  test('Retry-After is honoured (capped at 30 s); backoff grows and is capped', () {
    final r = RetryInterceptor(dio: Dio.new, random: Random(1));
    DioException err(int status, [String? retryAfter]) => DioException.badResponse(
      statusCode: status,
      requestOptions: RequestOptions(),
      response: Response<dynamic>(
        requestOptions: RequestOptions(),
        statusCode: status,
        headers: Headers.fromMap({
          if (retryAfter != null) 'retry-after': [retryAfter],
        }),
      ),
    );
    expect(r.delayFor(err(429, '7'), 0), const Duration(seconds: 7));
    expect(r.delayFor(err(503, '600'), 0), const Duration(seconds: 30));
    expect(r.delayFor(err(503), 1).inMilliseconds, inInclusiveRange(800, 1200));
    expect(r.delayFor(err(503), 10), const Duration(seconds: 8));
  });
}
