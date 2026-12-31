// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/ui/password_field.dart';
import 'package:flutter_riverpod/misc.dart' show ProviderListenable;
import 'package:kinan_apple/apple_sign_in.dart';
import 'package:kinan_core/core/error/api_exception.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:kinan_core/core/ui/widgets.dart';
import 'package:kinan_device/browser_sign_in.dart' show SignInProvider;
import 'package:material_ui/material_ui.dart';

import 'account_deletion.dart';
import 'l10n/account_localizations.dart';
import 'sign_in_options.dart';
import 'social_icons_row.dart';
import 'whatsapp_sign_in_screen.dart';

/// Delete account, inside the app (App Store 5.1.1(v), Google Play account deletion). Says what goes and what stays, what
/// blocks it, asks for the password or a new sign-in to the SAME account, deletes, and wipes the phone. The server
/// enforces every rule again; on any refusal the session and the phone stay as they were.
class DeleteAccountScreen extends ConsumerStatefulWidget {
  const DeleteAccountScreen({
    super.key,
    required this.signInWithApple,
    required this.signInWithPhoneCode,
    required this.startBrowser,
    required this.browserError,
    required this.errorText,
    required this.wipe,
    this.note,
  });

  /// All must refuse another account with [DifferentAccount]; the browser ends with [IdentityConfirmed.confirmed].
  final Future<void> Function(AppleCredential credential) signInWithApple;
  final PhoneCodeSignIn signInWithPhoneCode;
  final Future<void> Function({SignInProvider provider}) startBrowser;

  /// Why the browser sign-in failed, or null.
  final ProviderListenable<Object?> browserError;

  /// The app's text for a server error.
  final String Function(BuildContext context, Object error) errorText;

  /// The app's sign-out: erases everything it keeps on the phone.
  final Future<void> Function() wipe;

  /// Something to know before deleting that only this app has.
  final String? note;

  @override
  ConsumerState<DeleteAccountScreen> createState() => _DeleteAccountScreenState();
}

class _DeleteAccountScreenState extends ConsumerState<DeleteAccountScreen> {
  final _password = TextEditingController();
  bool _understood = false, _forfeit = false, _busy = false;

  /// The browser is open to confirm; the deletion follows when the person comes back.
  bool _waiting = false;
  Object? _error;

  @override
  void dispose() {
    _password.dispose();
    super.dispose();
  }

  Future<void> _delete({String? password}) async {
    if (_busy) return;
    // Read now: the phone is wiped even if the person leaves this screen before the server answers.
    final delete = ref.read(deleteAccountProvider);
    final wipe = widget.wipe;
    final navigator = Navigator.of(context);
    final messenger = ScaffoldMessenger.maybeOf(context);
    final t = AccountLocalizations.of(context);
    setState(() {
      _busy = true;
      _waiting = false;
      _error = null;
    });
    var message = t.done;
    try {
      await delete(password: password, forfeitRefund: _forfeit);
    } catch (e) {
      final ended = e is ApiException && e.statusCode == 401 && e.code != 'bad_password' && e.code != 'reauth';
      if (!ended) {
        if (!mounted) return;
        if (e is ApiException && e.statusCode == 409) ref.invalidate(deletionCheckProvider); // something new blocks it
        return setState(() {
          _busy = false;
          _error = e;
        });
      }
      message = t.sessionEnded; // perhaps deleted already, after a lost answer
    }
    await wipe();
    if (navigator.mounted) navigator.popUntil((r) => r.isFirst);
    messenger?.showSnackBar(SnackBar(content: Text(message)));
  }

  Future<void> _browser(SignInProvider provider) async {
    setState(() {
      _waiting = true;
      _error = null;
    });
    await widget.startBrowser(provider: provider);
  }

  Future<void> _whatsApp() async {
    final confirmed = await WhatsAppSignInScreen.open(
      context,
      signIn: widget.signInWithPhoneCode,
      errorText: widget.errorText,
      confirming: true,
    );
    if (confirmed && mounted) await _delete();
  }

  String _text(AccountLocalizations t, Object error) {
    if (error is DifferentAccount) return t.otherAccount;
    if (error is ApiException) {
      if (error.code == 'bad_password') return t.wrongPassword;
      if (error.code == 'reauth') return t.confirmAgain;
      if (error.statusCode == 403) return t.notAllowed;
      if ((error.statusCode ?? 500) >= 500) return t.failed;
    }
    return widget.errorText(context, error);
  }

  @override
  Widget build(BuildContext context) {
    final t = AccountLocalizations.of(context);
    ref
      ..listen(identityConfirmedProvider, (_, _) {
        if (_waiting && _understood) _delete();
      })
      ..listen(widget.browserError, (_, error) {
        if (!_waiting || error == null) return;
        setState(() {
          _waiting = false;
          _error = error;
        });
      });
    final check = ref.watch(deletionCheckProvider);
    return Scaffold(
      appBar: AppBar(title: Text(t.title)),
      body: SafeArea(
        child: switch (check) {
          AsyncValue(:final value?) => _body(t, value),
          AsyncError(:final error) when !check.isLoading => Center(
            child: Padding(
              padding: const EdgeInsetsDirectional.all(AppSpacing.page),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                spacing: AppSpacing.md,
                children: [
                  KErrorText(
                    error is ApiException && error.statusCode == 403 ? t.notAllowed : t.checkFailed,
                    key: const Key('delete.checkFailed'),
                  ),
                  KButton(label: t.retry, variant: KButtonVariant.ghost, onPressed: () => ref.invalidate(deletionCheckProvider)),
                ],
              ),
            ),
          ),
          _ => const LoadingView(),
        },
      ),
    );
  }

  Widget _body(AccountLocalizations t, DeletionCheck c) {
    final type = KinanType.of(context);
    final refund = c.refund.minor > 0;
    final offers = c.needsPassword ? null : ref.watch(signInOptionsProvider).value;
    final ready = c.canDelete && _understood && (!refund || _forfeit) && !_busy;
    Widget tick(String key, String label, {required bool value, required ValueChanged<bool> set}) => CheckboxListTile(
      key: Key(key),
      contentPadding: EdgeInsetsDirectional.zero,
      controlAffinity: ListTileControlAffinity.leading,
      value: value,
      onChanged: c.canDelete && !_busy ? (v) => setState(() => set(v ?? false)) : null,
      title: Text(label, style: type.body(size: 14)),
    );
    return ListView(
      padding: const EdgeInsetsDirectional.all(AppSpacing.page),
      children: [
        Text(t.intro, style: type.body(weight: FontWeight.w600)),
        const SizedBox(height: AppSpacing.lg),
        Text(t.removedHeading, style: type.h2),
        for (final item in [t.removedProfile, t.removedSignIn, t.removedCards, t.removedOther, t.removedReviews])
          Padding(
            padding: const EdgeInsetsDirectional.only(top: 6),
            child: Text('•  $item', style: type.body(size: 14)),
          ),
        const SizedBox(height: AppSpacing.lg),
        Text(t.keptHeading, style: type.h2),
        const SizedBox(height: 6),
        Text(t.keptBody, style: type.body(size: 14)),
        const SizedBox(height: AppSpacing.lg),
        if (widget.note case final note?) ...[
          KNextStep(child: Text(note, key: const Key('delete.note'))),
          const SizedBox(height: AppSpacing.md),
        ],
        if (c.openOrders) KErrorText(t.blockedOrders, key: const Key('delete.blocked.orders')),
        if (c.openReturns) KErrorText(t.blockedReturns, key: const Key('delete.blocked.returns')),
        if (refund) ...[
          Text(t.refundBalance('${c.refund}'.trim()), style: type.body(size: 14)),
          tick('delete.forfeit', t.refundForfeit, value: _forfeit, set: (v) => _forfeit = v),
        ],
        tick('delete.understand', t.understand, value: _understood, set: (v) => _understood = v),
        const SizedBox(height: AppSpacing.md),
        Text(c.needsPassword ? t.passwordHelp : t.reauthHelp, style: type.body(size: 14)),
        const SizedBox(height: AppSpacing.md),
        if (_error case final error?) ...[
          KErrorText(_text(t, error), key: const Key('delete.error')),
          const SizedBox(height: AppSpacing.md),
        ],
        if (c.needsPassword) ...[
          KPasswordField(
            key: const Key('delete.password'),
            controller: _password,
            decoration: InputDecoration(hintText: t.password),
            autofillHints: const [AutofillHints.password],
            onChanged: (_) => setState(() {}),
          ),
          const SizedBox(height: AppSpacing.md),
          KButton(
            key: const Key('delete.submit'),
            label: t.deleteWithPassword,
            variant: KButtonVariant.danger,
            block: true,
            busy: _busy,
            onPressed: ready && _password.text.isNotEmpty ? () => _delete(password: _password.text) : null,
          ),
        ] else ...[
          AppleSignInButton(
            label: t.deleteWithApple,
            variant: KButtonVariant.danger,
            enabled: ready,
            padding: const EdgeInsetsDirectional.only(bottom: AppSpacing.md),
            signIn: (credential) async {
              await widget.signInWithApple(credential);
              if (mounted) await _delete();
            },
            onError: (e) => setState(() => _error = e),
            inBrowser: offers?.apple ?? false ? () => _browser(SignInProvider.apple) : null,
          ),
          KButton(
            key: const Key('delete.google'),
            label: t.deleteWithGoogle,
            variant: KButtonVariant.danger,
            block: true,
            busy: _busy,
            onPressed: ready ? () => _browser(SignInProvider.google) : null,
          ),
          SocialIconsRow(
            padding: const EdgeInsetsDirectional.only(top: AppSpacing.md),
            enabled: ready,
            onFacebook: offers?.facebook ?? false ? () => _browser(SignInProvider.facebook) : null,
            onWhatsApp: offers?.whatsApp ?? false ? _whatsApp : null,
          ),
          if (_waiting) ...[
            const SizedBox(height: AppSpacing.md),
            Text(t.googleWaiting, key: const Key('delete.waiting'), style: type.body(size: 14)),
          ],
        ],
      ],
    );
  }
}
