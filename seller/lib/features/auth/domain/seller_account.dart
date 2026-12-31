// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/session/auth_state.dart';

/// The signed-in seller account (`/api/me`, `/api/auth/login` → `user`).
class SellerAccount {
  const SellerAccount({required this.user, required this.isSeller, this.mustChangePassword = false});

  final SessionUser user;

  /// A seller, the platform owner or Kinan-store staff (the website's `asMe`: they run the Kinan store).
  final bool isSeller;

  /// Shops created by the company start with a temporary password: the first sign-in asks for a new one.
  final bool mustChangePassword;
}

enum ShopStatus { active, pending, paused, suspended, other }

/// The seller's shop (`GET /api/seller/me`).
class SellerShop {
  const SellerShop({
    required this.id,
    required this.name,
    required this.status,
    required this.termsOk,
    this.termsVersion,
    this.verificationState,
    this.verificationReason,
    this.description = '',
    this.returnPolicy = '',
    this.defaultMarkupPct = 30,
    this.profitCommissionPct,
    this.commissionPct,
    this.connected = false,
    this.renew = false,
    this.statusLabel = '',
    this.supplierImports = true,
    this.unavailableSources = const {},
  });

  final String id;
  final String name;
  final ShopStatus status;
  final bool connected;
  final bool renew;

  /// False when the current Seller Terms are not accepted yet.
  final bool termsOk;
  final String? termsVersion;
  final String? verificationState;
  final String? verificationReason;

  /// Shop settings (`settings()` on the website).
  final String description;
  final String returnPolicy;

  /// Default markup on supplier cost, 0–500 %.
  final num defaultMarkupPct;

  /// For the markup box: `30`, not `30.0`.
  String get defaultMarkupText => '$defaultMarkupPct'.replaceFirst(RegExp(r'\.0$'), '');
  final num? profitCommissionPct;
  final num? commissionPct;

  /// The server's status word (`status`), shown as on the website.
  final String statusLabel;

  /// False: this shop adds products from Kinan's catalogue only (the server refuses supplier links).
  final bool supplierImports;

  /// Suppliers Kinan is not connected to now (`product_sources`: `taobao`, `aliexpress`, `cj`, `banggood`).
  final Set<String> unavailableSources;

  /// New shops verify the owner's identity before Kinan approves them.
  bool get needsVerification => status == ShopStatus.pending;
}

/// The fields the app edits; the logo, cover and sections stay on the website (they need image upload).
class ShopSettings {
  const ShopSettings({required this.shopName, required this.description, required this.returnPolicy, required this.defaultMarkupPct});
  final String shopName;
  final String description;
  final String returnPolicy;
  final num defaultMarkupPct;

  Map<String, Object> toJson() => {
    'shop_name': shopName.trim(),
    'description': description,
    'return_policy': returnPolicy,
    'default_markup_pct': defaultMarkupPct,
  };
}

/// The account signed in is a customer account: the Seller Center refuses it (the website does the same).
class NotASellerAccount implements Exception {
  const NotASellerAccount();
}

abstract interface class SellerAuthRepository {
  /// `POST /api/auth/login` with `app: seller`. Throws [NotASellerAccount] (and signs that session out again).
  Future<SellerAccount> signIn(String email, String password);

  /// Ends "Continue with Google": the one-time code from the kinanseller://signin link + this app's PKCE verifier
  /// (`POST /api/auth/google/handoff`). Throws [NotASellerAccount] like [signIn].
  Future<SellerAccount> signInWithGoogleCode(String code, String verifier);

  /// The stored session, if any (`GET /api/me`). Null when signed out or the session is no longer valid.
  Future<SellerAccount?> restore();

  Future<SellerShop> shop();

  /// `PATCH /api/seller/me` with the website form's text fields; returns the updated shop.
  Future<SellerShop> updateShop(ShopSettings settings);

  /// `POST /api/seller/password` (current = the temporary password). 401 when it is wrong.
  Future<void> changePassword({required String current, required String password});

  Future<void> acceptTerms();

  /// Ends the session on the server (best effort) and erases every local trace.
  Future<void> signOut();
}
