// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/ui/kinan_actions.dart';
import 'package:flutter/foundation.dart' show TargetPlatform, defaultTargetPlatform;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/ui/password_field.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:kinan_core/core/ui/sign_in_card.dart';
import 'package:kinan_device/site_links.dart';
import 'package:kinan_core/core/ui/widgets.dart';
import 'package:kinan_core/l10n/app_localizations.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/seller_ui.dart';
import '../../../l10n/seller_localizations.dart';
import '../domain/seller_account.dart';
import '../seller_auth_module.dart';

/// The website's seller sign-in card (`authScreen('in')` in public/seller.html). Opening a new shop happens on the
/// website (identity checks, terms); this app never creates accounts. "Continue with Google" (the owner's accounts sign
/// in with Google only) needs the Android link hand-over (MainActivity.kt); iOS has only email for now.
class SignInScreen extends ConsumerStatefulWidget {
  const SignInScreen({super.key});

  @override
  ConsumerState<SignInScreen> createState() => _SignInScreenState();
}

class _SignInScreenState extends ConsumerState<SignInScreen> {
  final _email = TextEditingController();
  final _password = TextEditingController();
  String? _error;
  bool _busy = false;

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final t = SellerLocalizations.of(context);
    final shared = AppLocalizations.of(context);
    if (_busy || _email.text.trim().isEmpty || _password.text.isEmpty) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await ref.read(sellerAccountProvider.notifier).signIn(_email.text, _password.text);
    } on NotASellerAccount {
      if (mounted) setState(() => _error = t.notSeller);
    } catch (e) {
      if (mounted) setState(() => _error = errorText(shared, e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  String _googleError(SellerLocalizations t, Object error) => switch (error) {
    NotASellerAccount() => t.notSeller,
    '' => AppLocalizations.of(context).errorGeneric,
    GoogleSignInController.expired => t.googleExpired,
    String s when s.contains('no seller account yet') => t.googleNoSeller,
    String s => s,
    _ => errorText(AppLocalizations.of(context), error),
  };

  @override
  Widget build(BuildContext context) {
    final t = SellerLocalizations.of(context);
    final type = KinanType.of(context);
    final k = context.k;
    final open = ref.read(openSitePageProvider);
    final google = ref.watch(googleSignInProvider);
    return Scaffold(
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsetsDirectional.all(AppSpacing.page),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 440),
              child: SignInCard(
                child: AutofillGroup(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      const Align(alignment: AlignmentDirectional.centerStart, child: SellerBrand()),
                      const SizedBox(height: AppSpacing.lg),
                      Text(t.signInTitle, style: type.h2),
                      const SizedBox(height: AppSpacing.sm),
                      Text(t.signInHint, style: type.body(size: 13, color: k.muted)),
                      const SizedBox(height: AppSpacing.lg),
                      // App Store 4.8: no Google on iOS while this app has no Sign in with Apple; sellers use their email there.
                      if (defaultTargetPlatform != TargetPlatform.iOS) ...[
                        KButton(
                          key: const Key('signin.google'),
                          label: t.continueWithGoogle,
                          variant: KButtonVariant.google,
                          block: true,
                          onPressed: google is GoogleWaiting ? null : () => ref.read(googleSignInProvider.notifier).start(),
                        ),
                        if (google is GoogleWaiting) ...[
                          const SizedBox(height: AppSpacing.sm),
                          Text(
                            t.googleWaiting,
                            key: const Key('signin.googleWaiting'),
                            style: type.body(size: 13, color: k.muted),
                          ),
                        ],
                        if (google case GoogleFailed(:final error)) ...[
                          const SizedBox(height: AppSpacing.sm),
                          KErrorText(_googleError(t, error), key: const Key('signin.googleError')),
                        ],
                        const SizedBox(height: AppSpacing.lg),
                        Text(
                          t.orEmail,
                          style: type.body(size: 13, color: k.muted),
                          textAlign: TextAlign.center,
                        ),
                        const SizedBox(height: AppSpacing.md),
                      ],
                      KField(
                        label: t.email,
                        child: TextField(
                          key: const Key('signin.email'),
                          controller: _email,
                          keyboardType: TextInputType.emailAddress,
                          autofillHints: const [AutofillHints.username, AutofillHints.email],
                          textInputAction: TextInputAction.next,
                          autocorrect: false,
                        ),
                      ),
                      const SizedBox(height: AppSpacing.md),
                      KField(
                        label: t.password,
                        child: KPasswordField(
                          key: const Key('signin.password'),
                          controller: _password,
                          autofillHints: const [AutofillHints.password],
                          onSubmitted: (_) => _submit(),
                        ),
                      ),
                      if (_error != null) ...[const SizedBox(height: AppSpacing.md), KErrorText(_error!, key: const Key('signin.error'))],
                      const SizedBox(height: AppSpacing.lg),
                      KButton(
                        key: const Key('signin.submit'),
                        label: t.signIn,
                        block: true,
                        busy: _busy,
                        onPressed: _busy ? null : _submit,
                      ),
                      const SizedBox(height: AppSpacing.md),
                      TextButton(onPressed: () => open('/reset?app=seller'), child: KActionLabel(t.forgotPassword)),
                      Divider(color: k.line),
                      Text(t.openShopHint, style: type.body(size: 13, color: k.muted)),
                      const SizedBox(height: AppSpacing.sm),
                      KButton(
                        key: const Key('signin.openShop'),
                        label: t.openShop,
                        variant: KButtonVariant.ghost,
                        block: true,
                        onPressed: () => open('/seller'),
                      ),
                      TextButton(onPressed: () => open('/'), child: KActionLabel(t.goToStore)),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
