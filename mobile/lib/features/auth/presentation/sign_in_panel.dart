// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter/gestures.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/session/session_controller.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/ui/kinan_ui.dart';
import '../../../core/ui/site_links.dart';
import '../../../l10n/app_localizations.dart';
import '../../catalog/catalog_module.dart' show storeConfigProvider;
import '../auth_module.dart';
import '../domain/auth_failure.dart';

final _appleAvailableProvider = FutureProvider.autoDispose<bool>((ref) => ref.watch(authRepositoryProvider).appleAvailable());

/// Shows [child] to a signed-in customer and the sign-in panel to a guest. Used by checkout, orders and returns only:
/// browsing never asks for an account (Guideline 5.1.1).
class SignInGate extends ConsumerWidget {
  const SignInGate({super.key, required this.child, this.guestHeader});
  final Widget child;

  /// Optional explanation shown to guests above the sign-in choices.
  final Widget? guestHeader;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    if (ref.watch(sessionProvider).isSignedIn) return child;
    final header = guestHeader;
    return SingleChildScrollView(child: Column(children: [?header, const SignInPanel()]));
  }
}

enum _Busy { none, apple, google, email }

const _googleLogo =
    '<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.9 6.1C12.5 13.6 17.8 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.6c0-1.6-.1-3.1-.4-4.6H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17z"/><path fill="#FBBC05" d="M10.6 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.2-8.5 2.2-6.2 0-11.5-4.1-13.4-9.8l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg>';

/// The website's sign-in card (`signin()` in public/shop.html): "Sign in to Kinan", Sign in / Create account, the
/// provider buttons, "or with email", e-mail and password, Forgot your password?. Sign in with Apple is offered on
/// iOS next to Google with the same size and weight (Guideline 4.8).
class SignInPanel extends ConsumerStatefulWidget {
  const SignInPanel({super.key});

  @override
  ConsumerState<SignInPanel> createState() => _SignInPanelState();
}

class _SignInPanelState extends ConsumerState<SignInPanel> {
  final _form = GlobalKey<FormState>();
  final _name = TextEditingController();
  final _email = TextEditingController();
  final _password = TextEditingController();
  bool _register = false;
  _Busy _busy = _Busy.none;
  String? _error;
  late final _terms = TapGestureRecognizer()..onTap = () => ref.read(openSitePageProvider)('/terms');
  late final _privacy = TapGestureRecognizer()..onTap = () => ref.read(openSitePageProvider)('/privacy');

  @override
  void dispose() {
    _terms.dispose();
    _privacy.dispose();
    _name.dispose();
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _run(_Busy which, Future<void> Function() action, {String? done}) async {
    final t = AppLocalizations.of(context);
    setState(() {
      _busy = which;
      _error = null;
    });
    try {
      await action();
      if (mounted && done != null) showKToast(context, done);
    } on AuthFailure catch (e) {
      if (!mounted) return;
      setState(
        () => _error = switch (e.kind) {
          AuthFailureKind.cancelled => null,
          AuthFailureKind.invalidCredentials => t.signInWrongPassword,
          AuthFailureKind.network => t.errorNetwork,
          _ => (e.message ?? '').isNotEmpty ? e.message : t.signInFailed,
        },
      );
    } catch (_) {
      if (mounted) setState(() => _error = t.signInFailed);
    } finally {
      if (mounted) setState(() => _busy = _Busy.none);
    }
  }

  void _submitEmail() {
    if (!_form.currentState!.validate()) return;
    final t = AppLocalizations.of(context);
    final auth = ref.read(authControllerProvider);
    _run(
      _Busy.email,
      () => _register
          ? auth.register(email: _email.text.trim(), password: _password.text, name: _name.text.trim())
          : auth.signInWithEmail(_email.text.trim(), _password.text),
      done: _register ? t.welcomeToast : t.signedInToast,
    );
  }

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final lang = Localizations.localeOf(context).languageCode;
    final auth = ref.read(authControllerProvider);
    // Offered only when the phone can do it and the server can check it (admin settings / server keys)
    final cfg = ref.watch(storeConfigProvider).value;
    final apple = (ref.watch(_appleAvailableProvider).value ?? false) && (cfg?.appleSignIn ?? true);
    final google = cfg?.googleSignIn ?? true;
    final openSite = ref.read(openSitePageProvider);
    final busy = _busy != _Busy.none;
    String? need(String? v) => (v ?? '').trim().isEmpty ? t.fieldRequired : null;
    final link = TextStyle(color: k.jadeText, decoration: TextDecoration.underline);

    // .auth: a centred 420px card.
    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 420),
        child: Padding(
          padding: const EdgeInsetsDirectional.symmetric(horizontal: AppSpacing.page, vertical: 24),
          child: KPanel(
            child: Form(
              key: _form,
              child: AutofillGroup(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  spacing: 12,
                  children: [
                    Text(_register ? t.createKinanAccount : t.signInToKinan, key: const Key('signin.title'), style: type.h2),
                    KSegmented<bool>(
                      values: const [false, true],
                      labels: [t.signInTab, t.createAccountTab],
                      selected: _register,
                      onChanged: busy
                          ? (_) {}
                          : (v) => setState(() {
                              _register = v;
                              _error = null;
                            }),
                    ),
                    if (apple)
                      KButton(
                        key: const Key('signin.apple'),
                        label: t.signInApple,
                        block: true,
                        variant: KButtonVariant.google,
                        leading: const Icon(Icons.apple, size: 20, color: Color(0xFF1F1F1F)),
                        busy: _busy == _Busy.apple,
                        onPressed: busy ? null : () => _run(_Busy.apple, () => auth.signInWithApple(lang), done: t.signedInToast),
                      ),
                    if (google)
                      KButton(
                        key: const Key('signin.google'),
                        label: t.signInGoogle,
                        block: true,
                        variant: KButtonVariant.google,
                        leading: SvgPicture.string(_googleLogo, width: 18, height: 18),
                        busy: _busy == _Busy.google,
                        onPressed: busy ? null : () => _run(_Busy.google, () => auth.signInWithGoogle(lang), done: t.signedInToast),
                      ),
                    // .ordiv (only between provider buttons and the e-mail form)
                    if (google || apple)
                      Row(
                        spacing: 10,
                        children: [
                          Expanded(child: Divider(color: k.line, height: 1)),
                          Text(t.orWithEmail, style: type.body(size: 13, color: k.muted)),
                          Expanded(child: Divider(color: k.line, height: 1)),
                        ],
                      ),
                    if (_register)
                      KField(
                        label: t.fieldNameShort,
                        child: TextFormField(
                          key: const Key('signin.name'),
                          controller: _name,
                          autofillHints: const [AutofillHints.name],
                          textInputAction: TextInputAction.next,
                          validator: need,
                        ),
                      ),
                    KField(
                      label: t.fieldEmail,
                      child: TextFormField(
                        key: const Key('signin.email'),
                        controller: _email,
                        keyboardType: TextInputType.emailAddress,
                        autofillHints: const [AutofillHints.username, AutofillHints.email],
                        textDirection: TextDirection.ltr,
                        textInputAction: TextInputAction.next,
                        validator: (v) => RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$').hasMatch((v ?? '').trim()) ? null : t.fieldRequired,
                      ),
                    ),
                    KField(
                      label: t.fieldPassword,
                      child: TextFormField(
                        key: const Key('signin.password'),
                        controller: _password,
                        obscureText: true,
                        autofillHints: [_register ? AutofillHints.newPassword : AutofillHints.password],
                        // Like the website: 8+ characters for a new account; any password to sign in.
                        validator: (v) =>
                            _register ? ((v ?? '').length < 8 ? t.signInPasswordRule : null) : ((v ?? '').isEmpty ? t.fieldRequired : null),
                        onFieldSubmitted: (_) => _submitEmail(),
                      ),
                    ),
                    if (_register)
                      Text.rich(
                        TextSpan(
                          children: [
                            TextSpan(text: '${t.registerAgree} '),
                            TextSpan(text: t.termsOfService, style: link, recognizer: _terms),
                            TextSpan(text: ' ${t.andWord} '),
                            TextSpan(text: t.privacyPolicy, style: link, recognizer: _privacy),
                            const TextSpan(text: '.'),
                          ],
                        ),
                        style: type.body(size: 14, color: k.muted),
                      ),
                    if (_error != null)
                      Semantics(
                        liveRegion: true,
                        child: Text(
                          _error!,
                          key: const Key('signin.error'),
                          style: type.body(size: 14, color: k.bad),
                        ),
                      ),
                    KButton(
                      key: const Key('signin.submit'),
                      label: _register ? t.registerSubmit : t.signInSubmit,
                      block: true,
                      busy: _busy == _Busy.email,
                      onPressed: busy ? null : _submitEmail,
                    ),
                    if (!_register)
                      Align(
                        alignment: AlignmentDirectional.centerStart,
                        child: InkWell(
                          key: const Key('signin.forgot'),
                          onTap: () => openSite('/reset?app=shop'),
                          child: Text(
                            t.forgotPassword,
                            style: type.body(size: 13, color: k.muted).copyWith(decoration: TextDecoration.underline),
                          ),
                        ),
                      ),
                    // A19: a guest can follow an order with its number and e-mail, no account needed.
                    TextButton(
                      key: const Key('signin.guestTrack'),
                      style: TextButton.styleFrom(minimumSize: const Size.fromHeight(48), foregroundColor: k.jadeText),
                      onPressed: () => Navigator.of(context).pushNamed('/track'),
                      child: Text(t.signInGuestTrack),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
