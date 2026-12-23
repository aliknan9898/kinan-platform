// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_apple/apple_sign_in.dart';
import 'package:kinan_core/core/preferences/app_preferences.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:kinan_core/l10n/app_localizations.dart';
import 'package:kinan_device/browser_sign_in.dart';
import 'package:kinan_device/site_links.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/reels_errors.dart';
import '../../../core/reels_paths.dart';
import '../../../l10n/server_text.dart';
import '../../../l10n/reels_localizations.dart';
import '../access_module.dart';
import '../domain/customer_auth.dart';

/// Sign-in with the Kinan Shop account. Pushed over the reels; it closes itself once signed in. Accounts made with
/// Facebook or a phone number (and Apple, on Android) set a password on the website first ("Forgot your password?").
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
    final language = ref.read(appLanguageProvider);
    if (error is NotACustomer) return ReelsLocalizations.of(context).customerOnly;
    if (error is String) return error.isEmpty ? AppLocalizations.of(context).errorGeneric : serverText(error, language);
    return reelsErrorText(AppLocalizations.of(context), language, error);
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

  @override
  Widget build(BuildContext context) {
    final t = ReelsLocalizations.of(context);
    final type = KinanType.of(context);
    final k = context.k;
    final google = ref.watch(browserSignInProvider);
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
              child: KPanel(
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
                      TextField(
                        key: const Key('signin.password'),
                        controller: _password,
                        decoration: InputDecoration(hintText: t.password),
                        obscureText: true,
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
                          child: Text(t.forgotPassword),
                        ),
                      ),
                      const Divider(),
                      AppleSignInButton(
                        label: t.continueWithApple,
                        variant: KButtonVariant.google,
                        signIn: ref.read(customerProvider.notifier).signInWithApple,
                        onError: (e) => setState(() => _appleError = e == null ? null : _text(e)),
                      ),
                      if (_appleError != null) KErrorText(_appleError!, key: const Key('signin.appleError')),
                      KButton(
                        key: const Key('signin.google'),
                        label: t.continueWithGoogle,
                        variant: KButtonVariant.google,
                        block: true,
                        onPressed: () => ref.read(browserSignInProvider.notifier).start(),
                      ),
                      if (google is BrowserSignInWaiting)
                        Text(
                          t.googleWaiting,
                          key: const Key('signin.googleHint'),
                          style: type.body(size: 13, color: k.muted),
                        ),
                      if (google case BrowserSignInFailed(:final error)) KErrorText(_text(error), key: const Key('signin.googleError')),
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
                          TextButton(onPressed: () => ref.read(openSitePageProvider)('/terms'), child: Text(t.terms)),
                          TextButton(onPressed: () => ref.read(openSitePageProvider)('/privacy'), child: Text(t.privacy)),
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
