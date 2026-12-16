// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/preferences/app_preferences.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:kinan_core/l10n/app_localizations.dart';
import 'package:kinan_device/site_links.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/ship_ui.dart';
import '../../../core/ship_errors.dart';
import '../../../l10n/ship_localizations.dart';
import '../access_module.dart';

/// Staff sign-in with a Kinan email and password (`POST /api/auth/login`). The app creates no accounts.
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
    final shared = AppLocalizations.of(context);
    final language = ref.read(appLanguageProvider);
    if (_busy || _email.text.trim().isEmpty || _password.text.isEmpty) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await ref.read(staffAccountProvider.notifier).signIn(_email.text, _password.text);
      if (mounted) Navigator.of(context).pop();
    } catch (e) {
      if (mounted) setState(() => _error = shipErrorText(shared, language, e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = ShipLocalizations.of(context);
    final type = KinanType.of(context);
    final k = context.k;
    return Scaffold(
      appBar: AppBar(title: const ShipBrand()),
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsetsDirectional.all(AppSpacing.page),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 440),
              child: KPanel(
                child: AutofillGroup(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Text(t.staffSignIn, style: type.h2),
                      const SizedBox(height: AppSpacing.sm),
                      Text(t.staffOnly, style: type.body(size: 13, color: k.muted)),
                      const SizedBox(height: AppSpacing.lg),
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
                        child: TextField(
                          key: const Key('signin.password'),
                          controller: _password,
                          obscureText: true,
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
                      Text(t.googleNote, style: type.body(size: 12, color: k.muted)),
                      TextButton(onPressed: () => ref.read(openSitePageProvider)('/ship'), child: Text(t.appTitle)),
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
