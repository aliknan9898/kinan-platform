// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/ui/kinan_actions.dart';
import 'package:flutter/services.dart';

import '../../../core/push/push_providers.dart';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/ui/language_picker.dart';
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../core/money/money.dart';
import '../../../core/preferences/app_preferences.dart';
import '../../../core/session/auth_state.dart';
import '../../../core/session/session_controller.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/ui/kinan_icons.dart';
import '../../../core/ui/kinan_ui.dart';
import '../../../core/ui/shell_tab.dart';
import '../../../core/ui/site_links.dart';
import '../../../core/ui/widgets.dart';
import '../../../l10n/app_localizations.dart';
import '../../auth/auth_module.dart';
import '../../catalog/catalog_module.dart';
import '../../catalog/domain/product.dart';
import '../account_compliance_module.dart';
import '../domain/account_profile.dart';
import 'delete_account_screen.dart';
import 'saved_screen.dart';

/// The website's Account page (`account()` in public/shop.html). A guest gets the sign-in card, then the preferences
/// and legal links the website keeps in its footer. Website sections that App Store guideline 3.1.3 keeps out of a
/// physical-goods app are not shown: see reports/02_PWA_TO_NATIVE_COMPARISON.md.
class AccountScreen extends ConsumerWidget {
  const AccountScreen({super.key});

  static const routeName = '/account';

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final user = ref.watch(sessionProvider).user;
    final type = KinanType.of(context);
    final links = Wrap(
      children: [
        for (final link in [
          (t.guestTrack, '/#/track'),
          (t.footerCatalog, '/catalogue'),
          (t.footerAbout, '/'),
          (t.termsOfService, '/terms'),
          (t.footerSeller, '/seller-terms'),
          (t.privacyPolicy, '/privacy'),
          (t.acLegalNotice, '/legal'),
        ])
          TextButton(onPressed: () => ref.read(openSitePageProvider)(link.$2), child: KActionLabel(link.$1)),
      ],
    );
    if (user == null) {
      return StorePage(
        child: ListView(
          padding: const EdgeInsetsDirectional.fromSTEB(AppSpacing.page, 0, AppSpacing.page, AppSpacing.xxl),
          children: [const SignInPanel(), const _Preferences(), const SizedBox(height: 12), const _Legal(), links],
        ),
      );
    }
    // Signed in (owner decision): no store header and no page title. The green card starts at the top of the screen and
    // holds the cart; the logo, search, the delivery bar and the Seller Center button are not shown here. The
    // strip behind the status bar keeps its colour, so the white status icons stay readable while the page scrolls.
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle.light.copyWith(
        statusBarColor: Colors.transparent,
        systemNavigationBarColor: Colors.transparent,
        systemNavigationBarContrastEnforced: false,
      ),
      child: Scaffold(
        body: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            ColoredBox(
              color: context.k.jade,
              child: SizedBox(height: MediaQuery.paddingOf(context).top),
            ),
            Expanded(
              child: ListView(
                padding: const EdgeInsetsDirectional.only(bottom: AppSpacing.xxl),
                children: [
                  _ProfileCard(user: user),
                  Padding(
                    padding: const EdgeInsetsDirectional.fromSTEB(AppSpacing.page, 20, AppSpacing.page, 0),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      spacing: 12,
                      children: [
                        _ProfileSecurity(user: user),
                        const _Addresses(),
                        KDisclosure(key: const Key('account.request'), title: t.reqTitle, children: const [RequestsBody()]),
                        KDisclosure(
                          title: t.acSavedShops,
                          children: [
                            KLinkRow(
                              leading: const KIcon(KinanIcon.shop, size: 20),
                              title: t.acShops,
                              subtitle: t.acAllShops,
                              onTap: () => Navigator.of(context).push(CatalogRoutes.shops()),
                            ),
                            KLinkRow(
                              key: const Key('account.saved'),
                              leading: const KIcon(KinanIcon.heart, size: 20),
                              title: t.acSavedItems,
                              subtitle: t.acSavedItemsSub,
                              onTap: () => Navigator.of(context).push(SavedScreen.route()),
                            ),
                          ],
                        ),
                        const _Preferences(folded: true),
                        const _Help(),
                        const _Legal(),
                        KButton(
                          key: const Key('account.signout'),
                          label: t.signOut,
                          block: true,
                          variant: KButtonVariant.danger,
                          onPressed: () async {
                            await ref.read(authControllerProvider).signOut();
                            if (context.mounted) Navigator.of(context).popUntil((r) => r.isFirst);
                          },
                        ),
                        Wrap(
                          crossAxisAlignment: WrapCrossAlignment.center,
                          children: [
                            Text('${t.acWantToSell} ', style: type.body(color: context.k.muted)),
                            InkWell(
                              onTap: () => ref.read(openSitePageProvider)('/seller'),
                              child: Text(
                                t.acOpenSellerCenter,
                                style: type.body(color: context.k.jadeText).copyWith(decoration: TextDecoration.underline),
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                  Padding(
                    padding: const EdgeInsetsDirectional.symmetric(horizontal: AppSpacing.page),
                    child: links,
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// `.acct-profile`: picture, name, e-mail and cart; Kinan ID (tap to copy) and delivery country (tap to change) as two
/// glass tiles; "Your orders" with the parcel.
class _ProfileCard extends ConsumerWidget {
  const _ProfileCard({required this.user});
  final SessionUser user;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final type = KinanType.of(context);
    final lang = Localizations.localeOf(context).languageCode;
    final code = ref.watch(deliveryCountryProvider);
    final countries = ref.watch(storeConfigProvider).value?.countries ?? const <Country>[];
    final country = code == null ? null : (countries.where((c) => c.code == code).firstOrNull?.nameFor(lang) ?? code);
    final idState = ref.watch(kinanIdProvider);
    final kinanId = idState.value;
    // An ID that cannot be loaded is left out: the rest of the account works without it.
    final showId = kinanId != null || (idState.isLoading && !idState.hasError);
    // Large text needs the whole width: the tiles stack and the parcel gives way, as on every band.
    final roomy = MediaQuery.textScalerOf(context).scale(16) / 16 < 1.6;
    final tiles = [
      if (showId)
        _GlassTile(
          key: const Key('account.kinanId'),
          icon: KinanIcon.user,
          label: t.acKinanId,
          value: kinanId ?? '…',
          ltr: true,
          trailing: const Icon(Icons.copy_rounded, size: 15, color: KBand.onBandSoft),
          onTap: kinanId == null
              ? null
              : () async {
                  await Clipboard.setData(ClipboardData(text: kinanId));
                  if (context.mounted) showKToast(context, t.acKinanIdCopied);
                },
        ),
      _GlassTile(
        key: const Key('account.country'),
        icon: KinanIcon.pin,
        label: t.deliverTo,
        value: country ?? t.deliveryCountry,
        trailing: const KIcon(KinanIcon.chevronDown, size: 14, color: KBand.onBandSoft),
        onTap: () => showCountrySelector(context),
      ),
    ];
    return KBand(
      flush: true,
      children: [
        const SizedBox(height: 4),
        Row(
          spacing: 12,
          children: [
            Container(
              padding: const EdgeInsetsDirectional.all(2),
              decoration: const BoxDecoration(color: KBand.onBand, shape: BoxShape.circle),
              child: KAvatar(
                key: const Key('account.avatar'),
                name: user.name.isEmpty ? user.email : user.name,
                url: user.avatar,
                size: 56,
              ),
            ),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    user.name.isEmpty ? t.acKinanCustomer : user.name,
                    key: const Key('account.name'),
                    style: type.display(size: 20, color: KBand.onBand),
                  ),
                  Text(
                    user.email,
                    textDirection: TextDirection.ltr,
                    style: type.body(size: 13, color: KBand.onBandSoft),
                  ),
                ],
              ),
            ),
            KIconButton(
              key: const Key('account.cart'),
              icon: KinanIcon.cart,
              size: 48,
              color: KBand.onBand,
              badge: ref.watch(cartCountProvider),
              tooltip: t.navCart,
              onPressed: () => ref.read(shellTabProvider.notifier).show(ShellTab.cart),
            ),
          ],
        ),
        const SizedBox(height: 12),
        if (roomy)
          Row(spacing: 10, children: [for (final tile in tiles) Expanded(child: tile)])
        else
          Column(crossAxisAlignment: CrossAxisAlignment.stretch, spacing: 8, children: tiles),
        const SizedBox(height: 10),
        Row(
          spacing: 12,
          children: [
            Expanded(
              child: KButton(
                key: const Key('account.orders'),
                label: t.acYourOrders,
                block: true,
                variant: KButtonVariant.gold,
                onPressed: () => ref.read(shellTabProvider.notifier).show(ShellTab.orders),
              ),
            ),
            if (roomy) const KObject(KArt.parcel, size: 52),
          ],
        ),
      ],
    );
  }
}

/// A see-through tile on the green card: icon, small label over a bold value, and what a tap does.
class _GlassTile extends StatelessWidget {
  const _GlassTile({
    super.key,
    required this.icon,
    required this.label,
    required this.value,
    required this.trailing,
    this.onTap,
    this.ltr = false,
  });
  final KinanIcon icon;
  final String label;
  final String value;
  final Widget trailing;
  final VoidCallback? onTap;

  /// Codes read left to right in Arabic too.
  final bool ltr;

  @override
  Widget build(BuildContext context) {
    final type = KinanType.of(context);
    final strong = type.body(size: 13, weight: FontWeight.w700, height: 1.3, color: KBand.onBand);
    return Semantics(
      button: onTap != null,
      child: Material(
        // 10% white: white text on it stays above 4.5:1.
        color: KBand.onBand.withValues(alpha: .10),
        shape: RoundedRectangleBorder(
          borderRadius: AppRadius.md,
          side: BorderSide(color: KBand.onBand.withValues(alpha: .18)),
        ),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onTap,
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: 52),
            child: Padding(
              padding: const EdgeInsetsDirectional.symmetric(horizontal: 10, vertical: 6),
              child: Row(
                spacing: 8,
                children: [
                  KIcon(icon, size: 18, color: KBand.onBandSoft),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(label, style: type.body(size: 11, height: 1.3, color: KBand.onBandSoft)),
                        // A code is never cut or broken over two lines: it shrinks a little instead.
                        if (ltr)
                          FittedBox(
                            fit: BoxFit.scaleDown,
                            alignment: AlignmentDirectional.centerStart,
                            child: Text(value, maxLines: 1, textDirection: TextDirection.ltr, style: strong),
                          )
                        else
                          Text(value, maxLines: 2, overflow: TextOverflow.ellipsis, style: strong),
                      ],
                    ),
                  ),
                  trailing,
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Profile and security: rename, change password, delete the account (its own full in-app flow, 5.1.1(v)).
class _ProfileSecurity extends ConsumerStatefulWidget {
  const _ProfileSecurity({required this.user});
  final SessionUser user;

  @override
  ConsumerState<_ProfileSecurity> createState() => _ProfileSecurityState();
}

class _ProfileSecurityState extends ConsumerState<_ProfileSecurity> {
  late final _name = TextEditingController(text: widget.user.name);
  final _current = TextEditingController();
  final _next = TextEditingController();
  final _nameForm = GlobalKey<FormState>();
  final _passForm = GlobalKey<FormState>();
  bool _savingName = false;
  bool _savingPass = false;

  @override
  void dispose() {
    _name.dispose();
    _current.dispose();
    _next.dispose();
    super.dispose();
  }

  Future<void> _saveName() async {
    if (!_nameForm.currentState!.validate()) return;
    final t = AppLocalizations.of(context);
    setState(() => _savingName = true);
    try {
      final name = _name.text.trim();
      await ref.read(accountProfileRepositoryProvider).rename(name);
      await ref.read(sessionProvider.notifier).signedIn(widget.user.copyWith(name: name));
      if (mounted) showKToast(context, t.acSaved);
    } catch (e) {
      if (mounted) showKToast(context, errorText(t, e));
    } finally {
      if (mounted) setState(() => _savingName = false);
    }
  }

  Future<void> _changePassword() async {
    if (!_passForm.currentState!.validate()) return;
    final t = AppLocalizations.of(context);
    setState(() => _savingPass = true);
    try {
      await ref.read(accountProfileRepositoryProvider).changePassword(current: _current.text, next: _next.text);
      _current.clear();
      _next.clear();
      if (mounted) showKToast(context, t.acPasswordChanged);
    } catch (e) {
      if (mounted) showKToast(context, errorText(t, e));
    } finally {
      if (mounted) setState(() => _savingPass = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    return KDisclosure(
      key: const Key('account.profile'),
      title: t.acProfileSecurity,
      children: [
        Form(
          key: _nameForm,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            spacing: 8,
            children: [
              KField(
                label: t.acYourName,
                child: TextFormField(
                  key: const Key('account.nameField'),
                  controller: _name,
                  maxLength: 80,
                  autofillHints: const [AutofillHints.name],
                  validator: (v) => (v ?? '').trim().isEmpty ? t.fieldRequired : null,
                  decoration: const InputDecoration(counterText: ''),
                ),
              ),
              Text.rich(
                TextSpan(
                  children: [
                    TextSpan(text: '${t.acEmail}: '),
                    TextSpan(text: widget.user.email),
                  ],
                ),
                style: type.body(size: 13, color: k.muted),
              ),
              Align(
                alignment: AlignmentDirectional.centerStart,
                child: KButton(
                  key: const Key('account.saveName'),
                  label: t.acSaveName,
                  small: true,
                  busy: _savingName,
                  onPressed: _saveName,
                ),
              ),
            ],
          ),
        ),
        KPanel(
          padding: EdgeInsetsDirectional.zero,
          child: Theme(
            data: Theme.of(context).copyWith(dividerColor: Colors.transparent),
            child: Material(
              type: MaterialType.transparency,
              child: ExpansionTile(
                key: const Key('account.password'),
                title: Text(t.acChangePassword, style: type.body(size: 14, weight: FontWeight.w700)),
                childrenPadding: const EdgeInsetsDirectional.fromSTEB(16, 0, 16, 16),
                children: [
                  Form(
                    key: _passForm,
                    child: AutofillGroup(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        spacing: 10,
                        children: [
                          KField(
                            label: t.acCurrentPassword,
                            child: TextFormField(
                              key: const Key('account.currentPassword'),
                              controller: _current,
                              obscureText: true,
                              autofillHints: const [AutofillHints.password],
                              validator: (v) => (v ?? '').isEmpty ? t.fieldRequired : null,
                            ),
                          ),
                          KField(
                            label: t.acNewPassword,
                            child: TextFormField(
                              key: const Key('account.newPassword'),
                              controller: _next,
                              obscureText: true,
                              autofillHints: const [AutofillHints.newPassword],
                              validator: (v) => (v ?? '').length < 8 ? t.signInPasswordRule : null,
                            ),
                          ),
                          Text(t.acPasswordHint, style: type.body(size: 13, color: k.muted)),
                          Align(
                            alignment: AlignmentDirectional.centerStart,
                            child: KButton(
                              key: const Key('account.changePassword'),
                              label: t.acChangePassword,
                              small: true,
                              busy: _savingPass,
                              onPressed: _changePassword,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
        KLinkRow(
          key: const Key('account.delete'),
          leading: KIcon(KinanIcon.trash, size: 20, color: k.bad),
          title: t.acDeleteMyAccount,
          onTap: () => Navigator.of(context).pushNamed(DeleteAccountScreen.routeName),
        ),
      ],
    );
  }
}

/// Delivery addresses: the server-side address book; the chosen one is where orders ship.
class _Addresses extends ConsumerWidget {
  const _Addresses();

  Future<void> _save(BuildContext context, WidgetRef ref, List<SavedAddress> list, String? selected, {String? toast}) async {
    final t = AppLocalizations.of(context);
    try {
      await ref.read(accountProfileRepositoryProvider).saveAddresses(list, selected: selected);
      ref.invalidate(addressBookProvider);
      if (context.mounted && toast != null) showKToast(context, toast);
    } catch (e) {
      if (context.mounted) showKToast(context, errorText(t, e));
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final lang = Localizations.localeOf(context).languageCode;
    final countries = ref.watch(storeConfigProvider).value?.countries ?? const <Country>[];
    String countryName(String code) => countries.where((c) => c.code == code).firstOrNull?.nameFor(lang) ?? code;
    final book = ref.watch(addressBookProvider);
    return KDisclosure(
      key: const Key('account.addresses'),
      title: t.acDeliveryAddresses,
      children: [
        Text(t.acAddressesIntro, style: type.body(size: 13, color: k.muted)),
        ...switch (book) {
          AsyncData(:final value) => [
            if (value.addresses.isEmpty) Text(t.acNoAddress, style: type.body(size: 13, color: k.muted)),
            for (final a in value.addresses)
              _AddressTile(
                address: a,
                selected: a.id == value.selected,
                country: countryName(a.countryCode),
                onSelect: () => _save(context, ref, value.addresses, a.id, toast: t.acShipsHereToast),
                onEdit: () async {
                  final edited = await showAddressSheet(context, initial: a);
                  if (edited == null || !context.mounted) return;
                  await _save(context, ref, [for (final x in value.addresses) x.id == a.id ? edited : x], value.selected);
                },
                onRemove: () async {
                  final ok = await showDialog<bool>(
                    context: context,
                    builder: (c) => AlertDialog(
                      content: Text(t.acRemoveAddress),
                      actions: [
                        TextButton(onPressed: () => Navigator.pop(c, false), child: KActionLabel(t.acCancel)),
                        TextButton(onPressed: () => Navigator.pop(c, true), child: KActionLabel(t.cartRemove)),
                      ],
                    ),
                  );
                  if (ok != true || !context.mounted) return;
                  final rest = value.addresses.where((x) => x.id != a.id).toList();
                  await _save(context, ref, rest, value.selected == a.id ? rest.firstOrNull?.id : value.selected);
                },
              ),
            if (value.addresses.length < AddressBook.max)
              Align(
                alignment: AlignmentDirectional.centerStart,
                child: KButton(
                  key: const Key('account.addAddress'),
                  label: t.acAddAddress,
                  variant: KButtonVariant.ghost,
                  onPressed: () async {
                    final added = await showAddressSheet(context);
                    if (added == null || !context.mounted) return;
                    await _save(context, ref, [...value.addresses, added], value.selected);
                  },
                ),
              ),
          ],
          AsyncError(:final error) => [ErrorView(error: error, onRetry: () => ref.invalidate(addressBookProvider))],
          _ => [const KSkeleton(height: 48)],
        },
      ],
    );
  }
}

/// `.addr`: radio dot + label or name, "Shipping here" when chosen, the address and phone; Edit / Remove.
class _AddressTile extends StatelessWidget {
  const _AddressTile({
    required this.address,
    required this.selected,
    required this.country,
    required this.onSelect,
    required this.onEdit,
    required this.onRemove,
  });
  final SavedAddress address;
  final bool selected;
  final String country;
  final VoidCallback onSelect;
  final VoidCallback onEdit;
  final VoidCallback onRemove;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final a = address;
    final line = [a.line1, a.line2, a.city, a.state, a.postalCode, country].where((x) => x.trim().isNotEmpty).join(', ');
    return Container(
      key: Key('address.${a.id}'),
      decoration: BoxDecoration(
        borderRadius: AppRadius.md,
        border: Border.all(color: selected ? k.jadeText : k.line),
        color: selected ? k.jadeSoft : null,
      ),
      padding: const EdgeInsetsDirectional.all(12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: 8,
        children: [
          Semantics(
            button: true,
            selected: selected,
            child: InkWell(
              onTap: selected ? null : onSelect,
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                spacing: 10,
                children: [
                  Icon(
                    selected ? Icons.radio_button_checked : Icons.radio_button_unchecked,
                    size: 20,
                    color: selected ? k.jadeText : k.muted,
                  ),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      spacing: 2,
                      children: [
                        Wrap(
                          spacing: 6,
                          crossAxisAlignment: WrapCrossAlignment.center,
                          children: [
                            Text(a.label.isNotEmpty ? a.label : a.name, style: type.body(weight: FontWeight.w700)),
                            if (selected) KPill(t.acShippingHere, tone: PillTone.ok),
                          ],
                        ),
                        Text('${a.label.isNotEmpty ? '${a.name} · ' : ''}$line', style: type.body(size: 13, color: k.muted)),
                        Text(
                          a.phone,
                          textDirection: TextDirection.ltr,
                          style: type.body(size: 13, color: k.muted),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
          Wrap(
            spacing: 6,
            children: [
              KButton(label: t.acEdit, small: true, variant: KButtonVariant.ghost, onPressed: onEdit),
              KButton(label: t.cartRemove, small: true, variant: KButtonVariant.quiet, onPressed: onRemove),
            ],
          ),
        ],
      ),
    );
  }
}

/// Preferences: language, currency, light / dark. For guests it stands on its own (the website's footer choices).
class _Preferences extends ConsumerWidget {
  const _Preferences({this.folded = false});
  final bool folded;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final chosen = ref.watch(chosenCurrencyProvider);
    final auto = ref.watch(displayPricesProvider).value?.currency;
    final dark = Theme.of(context).brightness == Brightness.dark;
    final children = [
      if (folded)
        Row(
          children: [
            Expanded(child: Text(t.pushChoice)),
            Switch(
              key: const Key('preferences.push'),
              value: ref.watch(pushNotificationServiceProvider) != null && ref.watch(pushChoiceProvider),
              onChanged: ref.watch(pushNotificationServiceProvider) == null
                  ? null
                  : (v) async {
                      try {
                        await ref.read(pushChoiceProvider.notifier).change(v);
                      } catch (_) {
                        if (context.mounted) showKToast(context, t.errorGeneric);
                      }
                    },
            ),
          ],
        ),
      if (folded) const _WeeklyOffersSwitch(),
      Text(t.acLanguage, style: type.body(weight: FontWeight.w700)),
      Text(t.acLanguageSub, style: type.body(size: 13, color: k.muted)),
      KLanguagePicker(
        key: const Key('account.language'),
        onChanged: (v) {
          HapticFeedback.selectionClick();
          if (ref.read(sessionProvider).isSignedIn) {
            ref.read(accountProfileRepositoryProvider).setLanguage(v).ignore(); // the shop's e-mails follow it
          }
        },
      ),
      Text(t.acCurrency, style: type.body(weight: FontWeight.w700)),
      Text(t.acCurrencySub, style: type.body(size: 13, color: k.muted)),
      KSegmented<String?>(
        key: const Key('account.currency'),
        values: const [null, 'USD', 'EUR', 'GBP'],
        labels: [chosen == null && auto != null ? '${t.acAuto} ($auto)' : t.acAuto, r'$ USD', '€ EUR', '£ GBP'],
        selected: chosen,
        onChanged: (v) => ref.read(chosenCurrencyProvider.notifier).choose(v == null || Money.supported.contains(v) ? v : null),
      ),
      Align(
        alignment: AlignmentDirectional.centerStart,
        child: KButton(
          key: const Key('account.theme'),
          label: dark ? t.themeLight : t.themeDark,
          icon: dark ? KinanIcon.sun : KinanIcon.moon,
          variant: KButtonVariant.ghost,
          onPressed: () => ref.read(themeModeProvider.notifier).toggle(),
        ),
      ),
    ];
    if (folded) return KDisclosure(title: t.acPreferences, children: children);
    return KPanel(
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, spacing: 10, children: children),
    );
  }
}

/// Stops or allows the weekly offers message. Left out while the choice is not known (loading, offline).
class _WeeklyOffersSwitch extends ConsumerWidget {
  const _WeeklyOffersSwitch();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final on = ref.watch(weeklyOffersProvider).value;
    if (on == null) return const SizedBox.shrink();
    return MergeSemantics(
      child: Row(
        children: [
          Expanded(child: Text(t.weeklyOffersChoice)),
          Switch(
            key: const Key('preferences.weeklyOffers'),
            value: on,
            onChanged: (v) async {
              try {
                await ref.read(weeklyOffersProvider.notifier).change(v);
              } catch (e) {
                if (context.mounted) showKToast(context, errorText(t, e));
              }
            },
          ),
        ],
      ),
    );
  }
}

class _Help extends ConsumerWidget {
  const _Help();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    return KDisclosure(
      title: t.acHelp,
      children: [
        KLinkRow(
          leading: const Icon(Icons.local_shipping_outlined),
          title: t.guestTrack,
          onTap: () => Navigator.pushNamed(context, "/track"),
        ),
        KLinkRow(
          leading: const KIcon(KinanIcon.box, size: 20),
          title: t.acTrackOrReturn,
          subtitle: t.acTrackOrReturnSub,
          onTap: () => ref.read(shellTabProvider.notifier).show(ShellTab.orders),
        ),
        KLinkRow(
          leading: const Text('✉️'),
          title: t.acEmailSupport,
          subtitle: 'support@kinan.shop',
          onTap: () => launchUrl(Uri(scheme: 'mailto', path: 'support@kinan.shop')),
        ),
      ],
    );
  }
}

class _Legal extends ConsumerWidget {
  const _Legal();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final open = ref.read(openSitePageProvider);
    return KDisclosure(
      title: t.acLegal,
      children: [
        KLinkRow(leading: const Text('📄'), title: t.termsOfService, subtitle: t.acTermsSub, onTap: () => open('/terms')),
        KLinkRow(leading: const Text('🔒'), title: t.privacyPolicy, subtitle: t.acPrivacySub, onTap: () => open('/privacy')),
        KLinkRow(leading: const Text('🏢'), title: t.acLegalNotice, subtitle: t.acLegalNoticeSub, onTap: () => open('/legal')),
      ],
    );
  }
}
