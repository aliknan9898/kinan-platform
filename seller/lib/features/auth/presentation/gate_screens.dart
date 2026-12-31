// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/ui/kinan_actions.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/ui/password_field.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:kinan_device/site_links.dart';
import 'package:kinan_core/core/ui/widgets.dart';
import 'package:kinan_core/l10n/app_localizations.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/seller_ui.dart';
import '../../../l10n/seller_localizations.dart';
import '../domain/seller_account.dart';
import '../seller_auth_module.dart';

/// A centred card with the brand and a sign-out link: the screens a seller must pass before the Seller Center.
class _GateCard extends ConsumerWidget {
  const _GateCard({required this.art, required this.children});
  final KArt art;
  final List<Widget> children;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = SellerLocalizations.of(context);
    return Scaffold(
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsetsDirectional.all(AppSpacing.page),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 480),
              child: KPanel(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(
                      children: [
                        const Expanded(
                          child: Align(alignment: AlignmentDirectional.centerStart, child: SellerBrand()),
                        ),
                        TextButton(
                          key: const Key('gate.signout'),
                          onPressed: () => ref.read(sellerAccountProvider.notifier).signOut(),
                          child: KActionLabel(t.signOut),
                        ),
                      ],
                    ),
                    const SizedBox(height: AppSpacing.md),
                    Center(child: KObject(art)),
                    const SizedBox(height: AppSpacing.md),
                    ...children,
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

/// `newPasswordScreen()`: shops created by the company sign in with a temporary password first.
class NewPasswordScreen extends ConsumerStatefulWidget {
  const NewPasswordScreen({super.key});

  @override
  ConsumerState<NewPasswordScreen> createState() => _NewPasswordScreenState();
}

class _NewPasswordScreenState extends ConsumerState<NewPasswordScreen> {
  final _current = TextEditingController();
  final _next = TextEditingController();
  final _again = TextEditingController();
  String? _error;
  bool _busy = false;

  @override
  void dispose() {
    _current.dispose();
    _next.dispose();
    _again.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    final t = SellerLocalizations.of(context);
    if (_next.text.length < 10) return setState(() => _error = t.npShort);
    if (_next.text != _again.text) return setState(() => _error = t.npMismatch);
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await ref.read(sellerAccountProvider.notifier).changePassword(current: _current.text, password: _next.text);
      if (mounted) showKToast(context, t.npSaved);
    } catch (e) {
      if (mounted) setState(() => _error = errorText(AppLocalizations.of(context), e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = SellerLocalizations.of(context);
    final type = KinanType.of(context);
    Widget field(String label, TextEditingController c, String key, List<String> hints) => Padding(
      padding: const EdgeInsetsDirectional.only(bottom: AppSpacing.md),
      child: KField(
        label: label,
        child: KPasswordField(key: Key(key), controller: c, autofillHints: hints),
      ),
    );
    return _GateCard(
      art: KArt.security,
      children: [
        Text(t.npTitle, style: type.h2),
        const SizedBox(height: AppSpacing.sm),
        Text(t.npBody, style: type.body(color: context.k.muted)),
        const SizedBox(height: AppSpacing.lg),
        field(t.npCurrent, _current, 'np.current', const [AutofillHints.password]),
        field(t.npNew, _next, 'np.new', const [AutofillHints.newPassword]),
        field(t.npAgain, _again, 'np.again', const [AutofillHints.newPassword]),
        if (_error != null) ...[KErrorText(_error!, key: const Key('np.error')), const SizedBox(height: AppSpacing.md)],
        KButton(key: const Key('np.save'), label: t.npSave, block: true, busy: _busy, onPressed: _busy ? null : _save),
      ],
    );
  }
}

/// `termsScreen()`: the current Seller Terms must be accepted once before selling continues.
class TermsScreen extends ConsumerStatefulWidget {
  const TermsScreen({super.key, required this.shop});
  final SellerShop shop;

  @override
  ConsumerState<TermsScreen> createState() => _TermsScreenState();
}

class _TermsScreenState extends ConsumerState<TermsScreen> {
  bool _accepted = false;
  bool _busy = false;
  String? _error;

  Future<void> _accept() async {
    final t = SellerLocalizations.of(context);
    if (!_accepted) return setState(() => _error = t.termsTick);
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await ref.read(sellerAuthRepositoryProvider).acceptTerms();
      if (!mounted) return;
      ref.invalidate(sellerShopProvider);
    } catch (e) {
      if (mounted) setState(() => _error = errorText(AppLocalizations.of(context), e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = SellerLocalizations.of(context);
    final type = KinanType.of(context);
    final open = ref.read(openSitePageProvider);
    return _GateCard(
      art: KArt.neworder,
      children: [
        Text(t.termsTitle, style: type.h2),
        const SizedBox(height: AppSpacing.sm),
        Text(t.termsBody(widget.shop.termsVersion ?? ''), style: type.body(color: context.k.muted)),
        const SizedBox(height: AppSpacing.sm),
        Wrap(
          spacing: AppSpacing.sm,
          children: [
            TextButton(onPressed: () => open('/seller-terms'), child: KActionLabel(t.termsRead)),
            TextButton(onPressed: () => open('/privacy'), child: KActionLabel(t.privacyRead)),
          ],
        ),
        // Own transparent Material: the tile's ink shows above the card's background.
        Material(
          type: MaterialType.transparency,
          child: CheckboxListTile(
            key: const Key('terms.check'),
            value: _accepted,
            onChanged: (v) => setState(() => _accepted = v ?? false),
            controlAffinity: ListTileControlAffinity.leading,
            contentPadding: EdgeInsetsDirectional.zero,
            title: Text(t.termsCheck, style: type.body(size: 14)),
          ),
        ),
        if (_error != null) ...[KErrorText(_error!), const SizedBox(height: AppSpacing.md)],
        KButton(key: const Key('terms.accept'), label: t.termsAccept, block: true, busy: _busy, onPressed: _busy ? null : _accept),
      ],
    );
  }
}

/// A shop waiting for approval (`verifyScreen()`). The identity check (document photo and live selfie) runs on the
/// website for now; once sent, this screen shows that the application is being reviewed.
class VerificationScreen extends ConsumerWidget {
  const VerificationScreen({super.key, required this.shop});
  final SellerShop shop;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = SellerLocalizations.of(context);
    final type = KinanType.of(context);
    final k = context.k;
    final submitted = shop.verificationState == 'submitted';
    return _GateCard(
      art: submitted ? KArt.waiting : KArt.identity,
      children: [
        Text(submitted ? t.verifyReviewTitle : t.verifyTitle, key: const Key('verify.title'), style: type.h2),
        const SizedBox(height: AppSpacing.sm),
        if (shop.verificationState == 'rejected') SellerBanner(title: t.verifyRejected, body: shop.verificationReason ?? '', tone: k.bad),
        Text(submitted ? t.verifyReviewBody : t.verifyBody, style: type.body(color: k.muted)),
        const SizedBox(height: AppSpacing.lg),
        if (!submitted) ...[
          KButton(
            key: const Key('verify.web'),
            label: t.verifyOnWeb,
            block: true,
            onPressed: () => ref.read(openSitePageProvider)('/seller'),
          ),
          const SizedBox(height: AppSpacing.sm),
        ],
        KButton(
          key: const Key('verify.refresh'),
          label: t.checkAgain,
          variant: KButtonVariant.ghost,
          block: true,
          onPressed: () => ref.invalidate(sellerShopProvider),
        ),
      ],
    );
  }
}
