// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/ui/kinan_actions.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/ui/password_field.dart';
import 'package:kinan_core/core/preferences/app_preferences.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:kinan_core/core/ui/sign_in_card.dart';
import 'package:kinan_core/l10n/app_localizations.dart';
import 'package:kinan_device/browser_sign_in.dart';
import 'package:kinan_device/site_links.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/warehouse_errors.dart';
import '../../../core/warehouse_ui.dart';
import '../../../l10n/server_text.dart';
import '../../../l10n/warehouse_localizations.dart';
import '../access_module.dart';
import '../domain/warehouse_account.dart';

/// Sign-in: staff with email and password, the owner with Google (their address opens with Google only).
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

  String _text(Object error) {
    final language = ref.read(appLanguageProvider);
    if (error is NoWarehouseAccess) return WarehouseLocalizations.of(context).noWarehouseAccess;
    if (error is String) return error.isEmpty ? AppLocalizations.of(context).errorGeneric : serverText(error, language);
    return warehouseErrorText(AppLocalizations.of(context), language, error);
  }

  Future<void> _submit() async {
    if (_busy || _email.text.trim().isEmpty || _password.text.isEmpty) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await ref.read(warehouseAccountProvider.notifier).signIn(_email.text, _password.text);
    } catch (e) {
      if (mounted) setState(() => _error = _text(e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = WarehouseLocalizations.of(context);
    final type = KinanType.of(context);
    final k = context.k;
    final google = ref.watch(browserSignInProvider);
    return Scaffold(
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
                      const WarehouseBrand(onNav: false),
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
                      WhButton(key: const Key('signin.submit'), label: t.signIn, block: true, busy: _busy, onPressed: _submit),
                      if (_error != null) KErrorText(_error!, key: const Key('signin.error')),
                      Align(
                        alignment: AlignmentDirectional.centerStart,
                        child: TextButton(
                          key: const Key('signin.forgot'),
                          onPressed: () => ref.read(openSitePageProvider)('/reset?app=warehouse'),
                          child: KActionLabel(t.forgotPassword),
                        ),
                      ),
                      const Divider(),
                      KButton(
                        key: const Key('signin.google'),
                        label: t.continueWithGoogle,
                        variant: KButtonVariant.google,
                        block: true,
                        onPressed: () => ref.read(browserSignInProvider.notifier).start(),
                      ),
                      Text(
                        google is BrowserSignInWaiting ? t.googleWaiting : t.googleOwner,
                        key: const Key('signin.googleHint'),
                        style: type.body(size: 13, color: k.muted),
                      ),
                      if (google case BrowserSignInFailed(:final error)) KErrorText(_text(error), key: const Key('signin.googleError')),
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
