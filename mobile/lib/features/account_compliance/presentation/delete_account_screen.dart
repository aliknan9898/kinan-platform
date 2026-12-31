// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/ui/kinan_actions.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/ui/password_field.dart';
import 'package:kinan_account/account_deletion.dart' show identityConfirmedProvider;
import 'package:kinan_account/l10n/account_localizations.dart';
import 'package:kinan_account/l10n/sign_in_server_text.dart';
import 'package:kinan_account/sign_in_options.dart';
import 'package:kinan_account/social_icons_row.dart';
import 'package:kinan_device/browser_sign_in.dart';
import 'package:material_ui/material_ui.dart';

import '../../../l10n/app_localizations.dart';
import '../../auth/domain/auth_failure.dart';
import '../../auth/domain/reauth_proof.dart';
import '../../catalog/catalog_module.dart' show storeConfigProvider;
import '../domain/account_deletion_repository.dart';
import '../domain/account_deletion_service.dart';
import 'delete_account_controller.dart';

/// Account → Delete account (App Store 5.1.1(v), Google Play account deletion).
/// Explains what is deleted and what UK law keeps, shows what blocks deletion, asks for re-authentication, deletes,
/// wipes the phone and returns to the guest home screen.
class DeleteAccountScreen extends ConsumerStatefulWidget {
  const DeleteAccountScreen({super.key});
  static const routeName = '/account/delete';

  @override
  ConsumerState<DeleteAccountScreen> createState() => _DeleteAccountScreenState();
}

class _DeleteAccountScreenState extends ConsumerState<DeleteAccountScreen> {
  final _password = TextEditingController();
  final _phone = TextEditingController();
  final _code = TextEditingController();
  bool _understood = false;
  bool _forfeit = false;

  /// The browser is open to confirm; the deletion follows when the customer comes back.
  bool _waiting = false;
  Object? _browserError;

  @override
  void dispose() {
    _password.dispose();
    _phone.dispose();
    _code.dispose();
    super.dispose();
  }

  void _browse(SignInProvider provider) {
    setState(() {
      _waiting = true;
      _browserError = null;
    });
    ref.read(browserSignInProvider.notifier).start(provider: provider);
  }

  String _browserText(AppLocalizations t, Object error) => switch (error) {
    AuthFailure(kind: AuthFailureKind.accountMismatch) => t.deleteErrMismatch,
    AuthFailure(:final message?) => signInServerText(message, Localizations.localeOf(context).languageCode),
    final String message when message.isNotEmpty => signInServerText(message, Localizations.localeOf(context).languageCode),
    _ => t.deleteErrFailed,
  };

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    ref.listen(identityConfirmedProvider, (_, _) {
      if (!_waiting) return;
      setState(() => _waiting = false);
      if (_understood) {
        ref.read(deleteAccountControllerProvider.notifier).delete(const FreshSessionProof(), forfeitRefundBalance: _forfeit);
      }
    });
    ref.listen(browserSignInProvider, (_, next) {
      if (!_waiting || next is! BrowserSignInFailed) return;
      setState(() {
        _waiting = false;
        _browserError = next.error;
      });
    });
    ref.listen(deleteAccountControllerProvider.select((s) => s.outcome), (_, outcome) {
      if (outcome is DeletionSucceeded || outcome is DeletionSessionEnded) {
        final text = outcome is DeletionSucceeded ? t.deleteDone : t.deleteSessionEnded;
        final messenger = ScaffoldMessenger.maybeOf(context);
        Navigator.of(context).popUntil((r) => r.isFirst); // the guest home state
        messenger?.showSnackBar(SnackBar(content: Text(text)));
      }
    });
    final eligibility = ref.watch(deletionEligibilityProvider);
    return Scaffold(
      appBar: AppBar(title: Text(t.deleteTitle)),
      body: SafeArea(
        child: eligibility.when(
          loading: () => _Centered(child: Text(t.deleteChecking, key: const Key('delete.checking'))),
          error: (_, _) => _Centered(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(t.deleteCheckFailed, textAlign: TextAlign.center),
                const SizedBox(height: 12),
                OutlinedButton(onPressed: () => ref.invalidate(deletionEligibilityProvider), child: KActionLabel(t.retry)),
              ],
            ),
          ),
          data: (e) => _body(context, t, e),
        ),
      ),
    );
  }

  Widget _body(BuildContext context, AppLocalizations t, DeletionEligibility e) {
    final ui = ref.watch(deleteAccountControllerProvider);
    final theme = Theme.of(context);
    final balance = e.refundBalanceMinor > 0;
    final ready = e.canDelete && _understood && (!balance || _forfeit) && !ui.busy;
    final ctrl = ref.read(deleteAccountControllerProvider.notifier);
    void go(ReauthProof p) {
      setState(() => _browserError = null);
      ctrl.delete(p, forfeitRefundBalance: balance && _forfeit);
    }

    final error = _browserError == null ? _refusalText(t, ui.outcome) : _browserText(t, _browserError!);
    final offers = e.needsPassword ? null : ref.watch(signInOptionsProvider).value;
    final appleSheet = ref.watch(appleAvailableProvider).value ?? false;
    final googleInBrowser = (offers?.google ?? false) && ref.watch(storeConfigProvider).value?.googleSignIn == false;

    return ListView(
      padding: const EdgeInsetsDirectional.all(20),
      children: [
        Text(t.deleteIntro, style: theme.textTheme.titleMedium),
        const SizedBox(height: 16),
        _Section(
          title: t.deleteRemovedHeading,
          items: [
            t.deleteRemovedProfile,
            t.deleteRemovedAddresses,
            t.deleteRemovedSignIn,
            t.deleteRemovedCards,
            t.deleteRemovedOther,
            t.deleteRemovedReviews,
          ],
        ),
        _Section(title: t.deleteKeptHeading, body: t.deleteKeptBody),
        if (e.openOrders > 0) _Blocker(key: const Key('delete.blocked.orders'), text: t.deleteBlockedOrders(e.openOrders)),
        if (e.openReturns > 0) _Blocker(key: const Key('delete.blocked.returns'), text: t.deleteBlockedReturns),
        if (balance) ...[
          Text(t.deleteRefundBalanceNotice((e.refundBalanceMinor / 100).toStringAsFixed(2))),
          CheckboxListTile(
            key: const Key('delete.forfeit'),
            contentPadding: EdgeInsetsDirectional.zero,
            value: _forfeit,
            onChanged: e.canDelete ? (v) => setState(() => _forfeit = v ?? false) : null,
            title: Text(t.deleteRefundBalanceForfeit),
          ),
        ],
        CheckboxListTile(
          key: const Key('delete.understand'),
          contentPadding: EdgeInsetsDirectional.zero,
          value: _understood,
          onChanged: e.canDelete ? (v) => setState(() => _understood = v ?? false) : null,
          title: Text(t.deleteUnderstand),
        ),
        const SizedBox(height: 8),
        if (error != null)
          Padding(
            padding: const EdgeInsetsDirectional.only(bottom: 12),
            child: Text(
              error,
              key: const Key('delete.error'),
              style: TextStyle(color: theme.colorScheme.error),
            ),
          ),
        if (ui.busy) Padding(padding: const EdgeInsetsDirectional.only(bottom: 12), child: Text(t.deleteInProgress)),
        if (e.needsPassword) ...[
          Text(t.deletePasswordHelp),
          const SizedBox(height: 8),
          KPasswordField(
            key: const Key('delete.password'),
            controller: _password,
            autofillHints: const [AutofillHints.password],
            decoration: InputDecoration(labelText: t.deletePasswordLabel, border: const OutlineInputBorder()),
            onChanged: (_) => setState(() {}),
          ),
          const SizedBox(height: 12),
          _DangerButton(
            key: const Key('delete.submit.password'),
            label: t.deleteWithPassword,
            onPressed: ready && _password.text.isNotEmpty ? () => go(PasswordProof(_password.text)) : null,
          ),
        ] else ...[
          Text(t.deleteReauthHelp),
          const SizedBox(height: 12),
          if (appleSheet || (offers?.apple ?? false))
            _DangerButton(
              key: const Key('delete.submit.apple'),
              label: t.deleteWithApple,
              onPressed: ready ? () => appleSheet ? go(const AppleProof()) : _browse(SignInProvider.apple) : null,
            ),
          _DangerButton(
            key: const Key('delete.submit.google'),
            label: t.deleteWithGoogle,
            onPressed: ready ? () => googleInBrowser ? _browse(SignInProvider.google) : go(const GoogleProof()) : null,
          ),
          // WhatsApp customers use the phone field below: it is the same number and account.
          SocialIconsRow(enabled: ready, onFacebook: offers?.facebook ?? false ? () => _browse(SignInProvider.facebook) : null),
          if (_waiting) Text(AccountLocalizations.of(context).googleWaiting, key: const Key('delete.waiting')),
          const SizedBox(height: 12),
          TextField(
            key: const Key('delete.phone'),
            controller: _phone,
            keyboardType: TextInputType.phone,
            decoration: InputDecoration(labelText: t.deletePhoneLabel, border: const OutlineInputBorder()),
          ),
          Align(
            alignment: AlignmentDirectional.centerEnd,
            child: TextButton(
              onPressed: e.canDelete && !ui.busy ? () => ctrl.sendCode(_phone.text) : null,
              child: KActionLabel(t.deleteSendCode),
            ),
          ),
          if (ui.codeError != null && ui.codeError!.isNotEmpty) Text(ui.codeError!, style: TextStyle(color: theme.colorScheme.error)),
          if (ui.codeSent) ...[
            TextField(
              key: const Key('delete.code'),
              controller: _code,
              keyboardType: TextInputType.number,
              maxLength: 6,
              decoration: InputDecoration(labelText: t.deleteCodeLabel, border: const OutlineInputBorder()),
              onChanged: (_) => setState(() {}),
            ),
            _DangerButton(
              key: const Key('delete.submit.code'),
              label: t.deleteWithCode,
              onPressed: ready && _code.text.trim().length == 6 ? () => go(PhoneCodeProof(phone: _phone.text, code: _code.text)) : null,
            ),
          ],
        ],
        const SizedBox(height: 24),
        Text(t.deleteWebLink, style: theme.textTheme.bodySmall),
      ],
    );
  }

  String? _refusalText(AppLocalizations t, DeletionOutcome? o) {
    if (o is! DeletionRefused) return null;
    return switch (o.reason) {
      DeletionRefusal.cancelled => null,
      DeletionRefusal.wrongPassword => t.deleteErrWrongPassword,
      DeletionRefusal.reauthRequired => t.deleteErrReauth,
      DeletionRefusal.accountMismatch => t.deleteErrMismatch,
      DeletionRefusal.notAllowed => t.deleteErrNotAllowed,
      DeletionRefusal.notSignedIn => t.deleteErrNotSignedIn,
      DeletionRefusal.failed => t.deleteErrFailed,
      // Server-side blockers that appeared after the check: the backend's own text explains them.
      DeletionRefusal.openOrders || DeletionRefusal.openReturns || DeletionRefusal.refundBalance => o.message ?? t.deleteErrFailed,
    };
  }
}

class _Centered extends StatelessWidget {
  const _Centered({required this.child});
  final Widget child;
  @override
  Widget build(BuildContext context) => Center(
    child: Padding(padding: const EdgeInsetsDirectional.all(24), child: child),
  );
}

class _Section extends StatelessWidget {
  const _Section({required this.title, this.items = const [], this.body});
  final String title;
  final List<String> items;
  final String? body;
  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsetsDirectional.only(bottom: 16),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(title, style: Theme.of(context).textTheme.titleSmall),
        const SizedBox(height: 6),
        for (final i in items) Padding(padding: const EdgeInsetsDirectional.only(start: 8, bottom: 4), child: Text('•  $i')),
        if (body != null) Text(body!),
      ],
    ),
  );
}

class _Blocker extends StatelessWidget {
  const _Blocker({super.key, required this.text});
  final String text;
  @override
  Widget build(BuildContext context) => Card(
    color: Theme.of(context).colorScheme.errorContainer,
    child: Padding(padding: const EdgeInsetsDirectional.all(12), child: Text(text)),
  );
}

class _DangerButton extends StatelessWidget {
  const _DangerButton({super.key, required this.label, required this.onPressed});
  final String label;
  final VoidCallback? onPressed;
  @override
  Widget build(BuildContext context) {
    final c = Theme.of(context).colorScheme;
    return Padding(
      padding: const EdgeInsetsDirectional.only(bottom: 8),
      child: FilledButton(
        style: FilledButton.styleFrom(backgroundColor: c.error, foregroundColor: c.onError, minimumSize: const Size.fromHeight(48)),
        onPressed: onPressed,
        child: KActionLabel(label, filled: true),
      ),
    );
  }
}
