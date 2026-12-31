// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/ui/kinan_actions.dart';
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
import 'package:kinan_device/browser_sign_in.dart';
import 'package:kinan_device/site_links.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/reels_errors.dart';
import '../../../core/reels_paths.dart';
import '../../../l10n/reels_localizations.dart';
import '../access_module.dart';
import '../domain/customer_auth.dart';

/// Sign-in with the Kinan Shop account: password, Apple, Google, or the small Facebook and WhatsApp icons, each shown where the
/// server has it set up. Pushed over the reels; it closes itself once signed in.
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

  String _text(Object error) {
    if (error is NotACustomer) return ReelsLocalizations.of(context).customerOnly;
    return signInErrorText(AppLocalizations.of(context), ref.read(appLanguageProvider), error);
  }

  Future<void> _submit() async {
    if (_busy || _email.text.trim().isEmpty || _password.text.isEmpty) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await ref.read(customerProvider.notifier).signIn(_email.text, _password.text);
    } catch (e) {
      if (mounted) setState(() => _error = _text(e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _whatsApp() async {
    final done = await WhatsAppSignInScreen.open(
      context,
      signIn: ref.read(customerProvider.notifier).signInWithPhoneCode,
      errorText: (_, e) => _text(e),
    );
    if (done && mounted) Navigator.of(context).pop();
  }

  @override
  Widget build(BuildContext context) {
    final t = ReelsLocalizations.of(context);
    final type = KinanType.of(context);
    final k = context.k;
    final browser = ref.watch(browserSignInProvider);
    final browse = ref.read(browserSignInProvider.notifier).start;
    final offers = ref.watch(signInOptionsProvider).value;
    final social = ref.watch(socialSignInAllowedProvider);
    ref.listen(customerProvider, (_, next) {
      if (next.value != null && (ModalRoute.of(context)?.isCurrent ?? false)) Navigator.of(context).pop();
    });
    return Scaffold(
      appBar: AppBar(title: Text(t.appTitle)),
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsetsDirectional.all(AppSpacing.page),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 400),
              child: SignInCard(
                child: AutofillGroup(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    spacing: 12,
                    children: [
                      Text(t.signInTitle, style: type.h2),
                      Text(t.signInHint, style: type.body(size: 13, color: k.muted)),
                      TextField(
                        key: const Key('signin.email'),
                        controller: _email,
                        decoration: InputDecoration(hintText: t.email),
                        keyboardType: TextInputType.emailAddress,
                        autofillHints: const [AutofillHints.username, AutofillHints.email],
                        textInputAction: TextInputAction.next,
                        autocorrect: false,
                      ),
                      KPasswordField(
                        key: const Key('signin.password'),
                        controller: _password,
                        decoration: InputDecoration(hintText: t.password),
                        autofillHints: const [AutofillHints.password],
                        onSubmitted: (_) => _submit(),
                      ),
                      KButton(key: const Key('signin.submit'), label: t.signIn, block: true, busy: _busy, onPressed: _submit),
                      if (_error != null) KErrorText(_error!, key: const Key('signin.error')),
                      Align(
                        alignment: AlignmentDirectional.centerStart,
                        child: TextButton(
                          key: const Key('signin.forgot'),
                          onPressed: () => ref.read(openSitePageProvider)(SitePages.reset),
                          child: KActionLabel(t.forgotPassword),
                        ),
                      ),
                      const Divider(),
                      AppleSignInButton(
                        label: t.continueWithApple,
                        variant: KButtonVariant.google,
                        signIn: ref.read(customerProvider.notifier).signInWithApple,
                        onError: (e) => setState(() => _appleError = e == null ? null : _text(e)),
                        inBrowser: offers?.apple ?? false ? () => browse(provider: SignInProvider.apple) : null,
                      ),
                      if (_appleError != null) KErrorText(_appleError!, key: const Key('signin.appleError')),
                      if (social)
                        KButton(
                          key: const Key('signin.google'),
                          label: t.continueWithGoogle,
                          variant: KButtonVariant.google,
                          block: true,
                          onPressed: browse,
                        ),
                      SocialIconsRow(
                        onFacebook: social && (offers?.facebook ?? false) ? () => browse(provider: SignInProvider.facebook) : null,
                        onWhatsApp: offers?.whatsApp ?? false ? _whatsApp : null,
                      ),
                      if (browser is BrowserSignInWaiting)
                        Text(
                          t.browserWaiting,
                          key: const Key('signin.googleHint'),
                          style: type.body(size: 13, color: k.muted),
                        ),
                      if (browser case BrowserSignInFailed(:final error)) KErrorText(_text(error), key: const Key('signin.googleError')),
                      KButton(
                        key: const Key('signin.create'),
                        label: t.createAccount,
                        variant: KButtonVariant.ghost,
                        block: true,
                        onPressed: () => ref.read(openSitePageProvider)(SitePages.signUp),
                      ),
                      Text(t.acceptTerms, style: type.body(size: 13, color: k.muted)),
                      Wrap(
                        spacing: 8,
                        children: [
                          TextButton(onPressed: () => ref.read(openSitePageProvider)('/terms'), child: KActionLabel(t.terms)),
                          TextButton(onPressed: () => ref.read(openSitePageProvider)('/privacy'), child: KActionLabel(t.privacy)),
                        ],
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
