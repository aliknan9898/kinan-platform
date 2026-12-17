// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/ui/widgets.dart';
import 'package:material_ui/material_ui.dart';

import '../features/auth/presentation/gate_screens.dart';
import '../features/auth/presentation/sign_in_screen.dart';
import '../features/auth/seller_auth_module.dart';
import 'seller_shell.dart';

/// The website's start-up gates in the same order: signed in → new password → Seller Terms → verification → app.
class SellerRoot extends ConsumerWidget {
  const SellerRoot({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    // A pushed editor or modal must not outlive its seller session.
    ref.listen(sellerAccountProvider, (previous, next) {
      if (previous?.value != null && next.value == null) {
        Navigator.of(context).popUntil((route) => route.isFirst);
      }
    });
    ref.watch(googleSignInProvider); // listens for the link back from Google from the first frame
    final account = ref.watch(sellerAccountProvider);
    if (account.isLoading && !account.hasValue) return const Scaffold(body: LoadingView());
    final a = account.value;
    if (a == null) return const SignInScreen();
    if (a.mustChangePassword) return const NewPasswordScreen();
    return ref
        .watch(sellerShopProvider)
        .when(
          loading: () => const Scaffold(body: LoadingView()),
          error: (e, _) => Scaffold(
            body: SafeArea(
              child: ErrorView(error: e, onRetry: () => ref.invalidate(sellerShopProvider)),
            ),
          ),
          data: (shop) {
            if (!shop.termsOk) return TermsScreen(shop: shop);
            if (shop.needsVerification) return VerificationScreen(shop: shop);
            return const SellerShell();
          },
        );
  }
}
