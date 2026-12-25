// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/ui/kinan_actions.dart';
import 'package:dio/dio.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/di/providers.dart';
import 'package:kinan_core/core/network/interceptors/auth_interceptor.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:material_ui/material_ui.dart';

import 'account_deletion.dart' show DifferentAccount;
import 'l10n/account_localizations.dart';

/// Checks the code and opens the session (`POST auth/phone/verify`). [name] is empty when the person typed none. While
/// someone is signed in it must refuse another account with [DifferentAccount].
typedef PhoneCodeSignIn = Future<void> Function(String phone, String code, String name);

/// "Continue with WhatsApp": the phone number, then the 6-digit code that arrives on WhatsApp. Pops with true once signed in.
class WhatsAppSignInScreen extends ConsumerStatefulWidget {
  const WhatsAppSignInScreen({super.key, required this.signIn, required this.errorText, this.confirming = false});

  final PhoneCodeSignIn signIn;

  /// The app's text for a server error.
  final String Function(BuildContext context, Object error) errorText;

  /// A signed-in customer confirms who they are: no name is asked.
  final bool confirming;

  static Future<bool> open(
    BuildContext context, {
    required PhoneCodeSignIn signIn,
    required String Function(BuildContext context, Object error) errorText,
    bool confirming = false,
  }) async =>
      // Over the app's tabs: it belongs to none of them.
      await Navigator.of(context, rootNavigator: true).push(
        MaterialPageRoute<bool>(
          builder: (_) => WhatsAppSignInScreen(signIn: signIn, errorText: errorText, confirming: confirming),
        ),
      ) ??
      false;

  @override
  ConsumerState<WhatsAppSignInScreen> createState() => _WhatsAppSignInScreenState();
}

class _WhatsAppSignInScreenState extends ConsumerState<WhatsAppSignInScreen> {
  final _phone = TextEditingController(), _code = TextEditingController(), _name = TextEditingController();

  /// The number the code went to, as the server shows it (`+356 •••• 56`); null before that.
  String? _sentTo;
  String? _error;
  bool _busy = false;

  @override
  void dispose() {
    _phone.dispose();
    _code.dispose();
    _name.dispose();
    super.dispose();
  }

  Future<void> _run(Future<void> Function() step) async {
    if (_busy) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await step();
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = e is DifferentAccount ? AccountLocalizations.of(context).otherAccount : widget.errorText(context, e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _send() => _run(() async {
    final phone = _phone.text.trim();
    if (phone.isEmpty) return;
    final r = await ref
        .read(apiClientProvider)
        .post<Map<String, dynamic>>(
          'auth/phone/start',
          data: {'phone': phone, 'channel': 'whatsapp', 'lang': ref.read(appLanguageProvider)},
          options: Options(extra: {AuthInterceptor.skipAuth: true}),
        );
    if (!mounted) return;
    final shown = r['phone'];
    setState(() {
      _sentTo = shown is String ? shown : phone;
      _code.clear();
    });
  });

  Future<void> _verify() => _run(() async {
    if (_code.text.length != 6) return;
    await widget.signIn(_phone.text.trim(), _code.text, _name.text.trim());
    if (!mounted) return;
    // A page the app opened on sign-in may already be on top of this one.
    final route = ModalRoute.of(context)!;
    final navigator = Navigator.of(context);
    route.isCurrent ? navigator.pop(true) : navigator.removeRoute(route, true);
  });

  @override
  Widget build(BuildContext context) {
    final t = AccountLocalizations.of(context);
    final type = KinanType.of(context);
    final muted = type.body(size: 13, color: context.k.muted);
    final sentTo = _sentTo;
    return Scaffold(
      appBar: AppBar(title: Text(t.whatsAppTitle)),
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsetsDirectional.all(AppSpacing.page),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 420),
              child: KPanel(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  spacing: AppSpacing.md,
                  children: [
                    if (sentTo == null) ...[
                      KField(
                        label: t.mobileNumber,
                        child: TextField(
                          key: const Key('whatsapp.phone'),
                          controller: _phone,
                          autofocus: true,
                          keyboardType: TextInputType.phone,
                          textDirection: TextDirection.ltr,
                          autofillHints: const [AutofillHints.telephoneNumber],
                          decoration: const InputDecoration(hintText: '+356 7912 3456', hintTextDirection: TextDirection.ltr),
                          onSubmitted: (_) => _send(),
                        ),
                      ),
                      Text(t.whatsAppHelp, style: muted),
                    ] else ...[
                      Text(t.codeSentTo('\u2066$sentTo\u2069'), key: const Key('whatsapp.sent'), style: type.body(size: 14)),
                      KField(
                        label: t.sixDigitCode,
                        child: TextField(
                          key: const Key('whatsapp.code'),
                          controller: _code,
                          autofocus: true,
                          keyboardType: TextInputType.number,
                          textDirection: TextDirection.ltr,
                          autofillHints: const [AutofillHints.oneTimeCode],
                          inputFormatters: [FilteringTextInputFormatter.digitsOnly, LengthLimitingTextInputFormatter(6)],
                          onSubmitted: (_) => _verify(),
                        ),
                      ),
                      if (!widget.confirming)
                        KField(
                          label: t.nameForNew,
                          child: TextField(key: const Key('whatsapp.name'), controller: _name, autofillHints: const [AutofillHints.name]),
                        ),
                    ],
                    if (_error case final error?) KErrorText(error, key: const Key('whatsapp.error')),
                    KButton(
                      key: const Key('whatsapp.submit'),
                      label: sentTo == null ? t.sendCode : (widget.confirming ? t.confirmCode : t.signInWithCode),
                      block: true,
                      busy: _busy,
                      onPressed: sentTo == null ? _send : _verify,
                    ),
                    if (sentTo != null)
                      TextButton(
                        key: const Key('whatsapp.again'),
                        onPressed: _busy
                            ? null
                            : () => setState(() {
                                _sentTo = null;
                                _error = null;
                              }),
                        child: KActionLabel(t.newCode),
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
