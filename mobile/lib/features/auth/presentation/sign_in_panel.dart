// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/session/session_controller.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_theme.dart';
import '../../../l10n/app_localizations.dart';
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

/// Sign in with Apple, Google or e-mail. The three choices have the same size and weight (Guideline 4.8); Apple is
/// offered wherever the device supports it.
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
  bool _showEmail = false;
  bool _register = false;
  _Busy _busy = _Busy.none;
  String? _error;

  @override
  void dispose() {
    _name.dispose();
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _run(_Busy which, Future<void> Function() action) async {
    final t = AppLocalizations.of(context);
    setState(() {
      _busy = which;
      _error = null;
    });
    try {
      await action();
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
    final auth = ref.read(authControllerProvider);
    _run(
      _Busy.email,
      () => _register
          ? auth.register(email: _email.text.trim(), password: _password.text, name: _name.text.trim())
          : auth.signInWithEmail(_email.text.trim(), _password.text),
    );
  }

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final lang = Localizations.localeOf(context).languageCode;
    final auth = ref.read(authControllerProvider);
    final apple = ref.watch(_appleAvailableProvider).value ?? false;
    final busy = _busy != _Busy.none;
    String? need(String? v) => (v ?? '').trim().isEmpty ? t.fieldRequired : null;

    return Padding(
      padding: const EdgeInsetsDirectional.all(AppSpacing.xl),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(t.signInTitle, style: theme.textTheme.headlineSmall),
          const SizedBox(height: AppSpacing.sm),
          Text(t.signInSubtitle, style: theme.textTheme.bodyMedium),
          const SizedBox(height: AppSpacing.xl),
          if (apple) ...[
            _ProviderButton(
              key: const Key('signin.apple'),
              label: t.signInApple,
              icon: Icons.apple,
              dark: true,
              busy: _busy == _Busy.apple,
              onPressed: busy ? null : () => _run(_Busy.apple, () => auth.signInWithApple(lang)),
            ),
            const SizedBox(height: AppSpacing.md),
          ],
          _ProviderButton(
            key: const Key('signin.google'),
            label: t.signInGoogle,
            icon: Icons.account_circle_outlined,
            busy: _busy == _Busy.google,
            onPressed: busy ? null : () => _run(_Busy.google, () => auth.signInWithGoogle(lang)),
          ),
          const SizedBox(height: AppSpacing.md),
          if (!_showEmail)
            _ProviderButton(
              key: const Key('signin.email'),
              label: t.signInEmail,
              icon: Icons.mail_outline,
              busy: false,
              onPressed: busy ? null : () => setState(() => _showEmail = true),
            )
          else
            Form(
              key: _form,
              child: AutofillGroup(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    if (_register) ...[
                      TextFormField(
                        key: const Key('signin.name'),
                        controller: _name,
                        autofillHints: const [AutofillHints.name],
                        validator: need,
                        decoration: InputDecoration(labelText: t.fieldName),
                      ),
                      const SizedBox(height: AppSpacing.md),
                    ],
                    TextFormField(
                      key: const Key('signin.emailField'),
                      controller: _email,
                      keyboardType: TextInputType.emailAddress,
                      autofillHints: const [AutofillHints.email],
                      textDirection: TextDirection.ltr,
                      validator: (v) => RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$').hasMatch((v ?? '').trim()) ? null : t.fieldRequired,
                      decoration: InputDecoration(labelText: t.fieldEmail),
                    ),
                    const SizedBox(height: AppSpacing.md),
                    TextFormField(
                      key: const Key('signin.password'),
                      controller: _password,
                      obscureText: true,
                      autofillHints: [_register ? AutofillHints.newPassword : AutofillHints.password],
                      validator: (v) => (v ?? '').length < 8 ? t.signInPasswordRule : null,
                      decoration: InputDecoration(labelText: t.fieldPassword, helperText: _register ? t.signInPasswordRule : null),
                      onFieldSubmitted: (_) => _submitEmail(),
                    ),
                    const SizedBox(height: AppSpacing.lg),
                    FilledButton(
                      key: const Key('signin.submit'),
                      onPressed: busy ? null : _submitEmail,
                      child: _busy == _Busy.email
                          ? const SizedBox.square(dimension: 20, child: CircularProgressIndicator(strokeWidth: 2))
                          : Text(_register ? t.registerSubmit : t.signInSubmit),
                    ),
                    TextButton(
                      onPressed: busy ? null : () => setState(() => _register = !_register),
                      child: Text(_register ? t.signInShowLogin : t.signInShowRegister),
                    ),
                  ],
                ),
              ),
            ),
          if (_error != null) ...[
            const SizedBox(height: AppSpacing.md),
            Text(
              _error!,
              key: const Key('signin.error'),
              style: theme.textTheme.bodyMedium?.copyWith(color: AppColors.error),
            ),
          ],
        ],
      ),
    );
  }
}

/// Identical size, shape and type for every sign-in provider.
class _ProviderButton extends StatelessWidget {
  const _ProviderButton({
    super.key,
    required this.label,
    required this.icon,
    required this.busy,
    required this.onPressed,
    this.dark = false,
  });
  final String label;
  final IconData icon;
  final bool busy;
  final bool dark;
  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) {
    final fg = dark ? AppColors.surface : AppColors.navy;
    return OutlinedButton.icon(
      onPressed: onPressed,
      style: OutlinedButton.styleFrom(
        backgroundColor: dark ? Colors.black : AppColors.surface,
        foregroundColor: fg,
        side: BorderSide(color: dark ? Colors.black : AppColors.border),
      ),
      icon: busy ? SizedBox.square(dimension: 18, child: CircularProgressIndicator(strokeWidth: 2, color: fg)) : Icon(icon, color: fg),
      label: Text(label),
    );
  }
}
