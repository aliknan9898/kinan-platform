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
  });

  final String id;
  final String name;
  final ShopStatus status;

  /// False when the current Seller Terms are not accepted yet.
  final bool termsOk;
  final String? termsVersion;
  final String? verificationState;
  final String? verificationReason;

  /// New shops verify the owner's identity before Kinan approves them.
  bool get needsVerification => status == ShopStatus.pending;
}

/// The account signed in is a customer account: the Seller Center refuses it (the website does the same).
class NotASellerAccount implements Exception {
  const NotASellerAccount();
}

abstract interface class SellerAuthRepository {
  /// `POST /api/auth/login` with `app: seller`. Throws [NotASellerAccount] (and signs that session out again).
  Future<SellerAccount> signIn(String email, String password);

  /// The stored session, if any (`GET /api/me`). Null when signed out or the session is no longer valid.
  Future<SellerAccount?> restore();

  Future<SellerShop> shop();

  /// `POST /api/seller/password` (current = the temporary password). 401 when it is wrong.
  Future<void> changePassword({required String current, required String password});

  Future<void> acceptTerms();

  /// Ends the session on the server (best effort) and erases every local trace.
  Future<void> signOut();
}
