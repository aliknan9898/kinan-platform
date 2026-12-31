// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/ui/password_field.dart';
import 'package:kinan_account/sign_in_options.dart';
import 'package:kinan_account/social_icons_row.dart';
import 'package:kinan_account/whatsapp_sign_in_screen.dart';
import 'package:kinan_apple/apple_sign_in.dart';
import 'package:kinan_core/core/preferences/app_preferences.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:kinan_core/core/ui/sign_in_card.dart';
import 'package:kinan_core/l10n/app_localizations.dart';
import 'package:kinan_device/browser_sign_in.dart' show SignInProvider;
import 'package:material_ui/material_ui.dart';

import '../../../core/ship_ui.dart';
import '../../../core/ship_errors.dart';
import '../../../l10n/ship_localizations.dart';
import '../access_module.dart';

/// Sign-in: "Continue with Apple" (customers), "Continue with Google" in the browser (the owner's accounts sign in with
/// Google only), Facebook and WhatsApp as small icons (customers), each where the server has it set up, or a Kinan email and password (`POST /api/auth/login`).
class SignInScreen extends ConsumerStatefulWidget {
  const SignInScreen({super.key});

  @override
  ConsumerState<SignInScreen> createState() => _SignInScreenState();
}

class _SignInScreenState extends ConsumerState<SignInScreen> {
  final _email = TextEditingController();
  final _password = TextEditingController();
  String? _error, _appleError;
  bool _busy = false;

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final shared = AppLocalizations.of(context);
    final language = ref.read(appLanguageProvider);
    if (_busy || _email.text.trim().isEmpty || _password.text.isEmpty) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await ref.read(staffAccountProvider.notifier).signIn(_email.text, _password.text); // the listener in build() closes this screen
    } catch (e) {
      if (mounted) setState(() => _error = shipErrorText(shared, language, e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  String _browserError(Object error) => signInErrorText(AppLocalizations.of(context), ref.read(appLanguageProvider), error);

  Future<void> _whatsApp() async {
    final done = await WhatsAppSignInScreen.open(
      context,
      signIn: ref.read(staffAccountProvider.notifier).signInWithPhoneCode,
      errorText: (_, e) => _browserError(e),
    );
    if (done && mounted && Navigator.of(context).canPop()) Navigator.of(context).pop();
  }

  @override
  Widget build(BuildContext context) {
    final t = ShipLocalizations.of(context);
    final type = KinanType.of(context);
    final k = context.k;
    final browser = ref.watch(browserSignInProvider);
    final browse = ref.read(browserSignInProvider.notifier).start;
    final offers = ref.watch(signInOptionsProvider).value;
    final social = ref.watch(socialSignInAllowedProvider);
    ref.listen(staffAccountProvider, (_, next) {
      if (next.value != null && (ModalRoute.of(context)?.isCurrent ?? false) && Navigator.of(context).canPop()) Navigator.of(context).pop();
    });
    return Scaffold(
      appBar: AppBar(title: const ShipBrand()),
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
                      Text(t.staffSignIn, style: type.h2),
                      const SizedBox(height: AppSpacing.sm),
                      Text(t.staffOnly, style: type.body(size: 13, color: k.muted)),
                      const SizedBox(height: AppSpacing.lg),
                      AppleSignInButton(
                        label: t.continueWithApple,
                        variant: KButtonVariant.ghost,
                        padding: const EdgeInsetsDirectional.only(bottom: AppSpacing.md),
                        signIn: ref.read(staffAccountProvider.notifier).signInWithApple,
                        onError: (e) => setState(
                          () => _appleError = e == null
                              ? null
                              : shipErrorText(AppLocalizations.of(context), ref.read(appLanguageProvider), e),
                        ),
                        inBrowser: offers?.apple ?? false ? () => browse(provider: SignInProvider.apple) : null,
                      ),
                      if (_appleError != null) ...[
                        KErrorText(_appleError!, key: const Key('signin.appleError')),
                        const SizedBox(height: AppSpacing.md),
                      ],
                      if (social)
                        KButton(
                          key: const Key('signin.google'),
                          label: t.continueWithGoogle,
                          variant: KButtonVariant.google,
                          block: true,
                          onPressed: browse,
                        ),
                      SocialIconsRow(
                        padding: const EdgeInsetsDirectional.only(top: AppSpacing.md),
                        onFacebook: social && (offers?.facebook ?? false) ? () => browse(provider: SignInProvider.facebook) : null,
                        onWhatsApp: offers?.whatsApp ?? false ? _whatsApp : null,
                      ),
                      if (browser is BrowserWaiting) ...[
                        const SizedBox(height: AppSpacing.sm),
                        Text(
                          t.browserWaiting,
                          key: const Key('signin.googleWaiting'),
                          style: type.body(size: 13, color: k.muted),
                        ),
                      ],
                      if (browser case BrowserFailed(:final error)) ...[
                        const SizedBox(height: AppSpacing.sm),
                        KErrorText(_browserError(error), key: const Key('signin.googleError')),
                      ],
                      if (social || (offers?.whatsApp ?? false)) ...[
                        const SizedBox(height: AppSpacing.lg),
                        Text(
                          t.orEmail,
                          style: type.body(size: 13, color: k.muted),
                          textAlign: TextAlign.center,
                        ),
                      ],
                      const SizedBox(height: AppSpacing.md),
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
