// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:dio/dio.dart';
import 'package:kinan_core/core/network/api_client.dart';
import 'package:kinan_core/core/network/interceptors/auth_interceptor.dart';
import 'package:kinan_core/core/network/kinan_api_client.dart';
import 'package:kinan_core/core/session/auth_state.dart';
import 'package:kinan_core/core/storage/local_data_eraser.dart';
import 'package:kinan_core/core/storage/token_store.dart';

import '../../../core/seller_paths.dart';
import '../domain/seller_account.dart';

class SellerAuthRepositoryImpl implements SellerAuthRepository {
  SellerAuthRepositoryImpl({required this.raw, required this.api, required this.tokens, required this.erasers});

  final ApiClient raw;
  final KinanApiClient api;
  final TokenStore tokens;
  final List<LocalDataEraser> erasers;

  /// Sign-in goes without the stored token: a 401 there means "wrong credentials", not "session expired".
  static final _anonymous = Options(extra: {AuthInterceptor.skipAuth: true});

  static SellerAccount account(Map<String, dynamic> u) => SellerAccount(
    user: SessionUser.fromJson(u),
    isSeller: u['role'] == 'seller' || u['role'] == 'kinan_store' || u['owner'] == true,
    mustChangePassword: u['must_change_password'] == true,
  );

  @override
  Future<SellerAccount> signIn(String email, String password) async {
    final r = await raw.post<Map<String, dynamic>>(
      SellerPaths.login,
      data: {'email': email.trim(), 'password': password, 'app': 'seller'},
      options: _anonymous,
    );
    return _session(r);
  }

  @override
  Future<SellerAccount> signInWithGoogleCode(String code, String verifier) async {
    final r = await raw.post<Map<String, dynamic>>(
      SellerPaths.googleHandoff,
      data: {'code': code, 'verifier': verifier},
      options: _anonymous,
    );
    return _session(r);
  }

  Future<SellerAccount> _session(Map<String, dynamic> r) async {
    final token = r['token'];
    final user = r['user'];
    if (token is! String || token.isEmpty || user is! Map<String, dynamic>) {
      throw const FormatException('The sign-in answer has no session');
    }
    final a = account(user);
    if (!a.isSeller) {
      // Never keep a customer session in the Seller Center.
      await raw
          .post<dynamic>(
            SellerPaths.logout,
            options: Options(extra: {AuthInterceptor.skipAuth: true}, headers: {'Authorization': 'Bearer $token'}),
          )
          .catchError((Object _) => null);
      throw const NotASellerAccount();
    }
    await tokens.write(AuthTokens(accessToken: token));
    return a;
  }

  @override
  Future<SellerAccount?> restore() async {
    if (await tokens.read() == null) return null;
    final r = await raw.get<Map<String, dynamic>>(SellerPaths.me);
    final u = r['user'] is Map<String, dynamic> ? r['user'] as Map<String, dynamic> : r;
    final a = account(u);
    if (a.isSeller) return a;
    await signOut();
    return null;
  }

  @override
  Future<SellerShop> shop() => api.getObject(SellerPaths.shop, decodeShop);

  @override
  Future<SellerShop> updateShop(ShopSettings settings) => api.patchObject(SellerPaths.shop, settings.toJson(), decodeShop);

  static SellerShop decodeShop(JsonReader r) {
    final v = r.objOrNull('verification');
    return SellerShop(
      id: r.str('id'),
      name: r.strOrNull('shop_name') ?? '',
      status: switch (r.strOrNull('status')) {
        'active' => ShopStatus.active,
        'pending' => ShopStatus.pending,
        'paused' => ShopStatus.paused,
        'suspended' => ShopStatus.suspended,
        _ => ShopStatus.other,
      },
      termsOk: r.json['terms_ok'] != false,
      termsVersion: r.strOrNull('terms_version'),
      verificationState: v?.strOrNull('state'),
      verificationReason: v?.strOrNull('reason'),
      description: r.strOrNull('description') ?? '',
      returnPolicy: r.strOrNull('return_policy') ?? '',
      defaultMarkupPct: r.numOrNull('default_markup_pct') ?? 30,
      profitCommissionPct: r.numOrNull('profit_commission_pct'),
      commissionPct: r.numOrNull('commission_pct'),
      connected: r.objOrNull('taobao')?.flag('connected') ?? false,
      renew: r.objOrNull('taobao')?.flag('needs_reauth_soon') ?? false,
      statusLabel: r.strOrNull('status') ?? '',
      supplierImports: r.json['supplier_imports'] != false,
      unavailableSources: {
        for (final s in r.objects('product_sources'))
          if (s.json['available'] == false) s.str('id'),
      },
    );
  }

  @override
  Future<void> changePassword({required String current, required String password}) =>
      api.postObject(SellerPaths.password, {'current': current, 'password': password}, (_) {}, credentialCheck: true);

  @override
  Future<void> acceptTerms() => api.postObject(SellerPaths.terms, {'accept': true}, (_) {});

  @override
  Future<void> signOut() async {
    try {
      await raw.post<dynamic>(SellerPaths.logout, options: Options(extra: {AuthInterceptor.authIsCredentialCheck: true}));
    } catch (_) {
      // Offline or already expired: the local wipe below still signs the seller out.
    }
    for (final e in erasers) {
      try {
        await e.erase();
      } catch (_) {
        // Keep erasing the rest.
      }
    }
  }
}
