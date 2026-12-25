// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/ui/kinan_actions.dart';
import 'package:flutter/services.dart';

import '../../../core/push/push_providers.dart';

import 'package:flutter_riverpod/flutter_riverpod.dart';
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
/// physical-goods app are not shown: see docs/archive/reports/02_PWA_TO_NATIVE_COMPARISON.md.
class AccountScreen extends ConsumerWidget {
  const AccountScreen({super.key});

  static const routeName = '/account';

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final user = ref.watch(sessionProvider).user;
    final type = KinanType.of(context);
    return StorePage(
      child: ListView(
        padding: const EdgeInsetsDirectional.fromSTEB(AppSpacing.page, 0, AppSpacing.page, AppSpacing.xxl),
        children: [
          if (user == null) ...[
            const SignInPanel(),
            const _Preferences(),
            const SizedBox(height: 12),
            const _Legal(),
          ] else ...[
            Padding(
              padding: const EdgeInsetsDirectional.only(top: 22, bottom: 12),
              child: Text(t.accountTitle, style: type.h1),
            ),
            Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              spacing: 12,
              children: [
                _ProfileCard(user: user),
                _ProfileSecurity(user: user),
                const _Addresses(),
                KButton(
                  key: const Key('account.request'),
                  label: t.reqTitle,
                  variant: KButtonVariant.ghost,
                  onPressed: () => Navigator.pushNamed(context, '/request'),
                ),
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
          ],
          Wrap(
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
          ),
        ],
      ),
    );
  }
}

/// `.acct-profile`: name, e-mail, "Your orders".
class _ProfileCard extends ConsumerWidget {
  const _ProfileCard({required this.user});
  final SessionUser user;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final type = KinanType.of(context);
    return KBand(
      art: KArt.parcel,
      children: [
        Row(
          spacing: 12,
          children: [
            KAvatar(key: const Key('account.avatar'), name: user.name.isEmpty ? user.email : user.name, url: user.avatar, size: 56),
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
                    style: type.body(size: 14, color: KBand.onBandSoft),
                  ),
                ],
              ),
            ),
          ],
        ),
        const SizedBox(height: 14),
        KButton(
          key: const Key('account.orders'),
          label: t.acYourOrders,
          variant: KButtonVariant.gold,
          onPressed: () => ref.read(shellTabProvider.notifier).show(ShellTab.orders),
        ),
      ],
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
    final lang = ref.watch(appLanguageProvider);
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
      Text(t.acLanguage, style: type.body(weight: FontWeight.w700)),
      Text(t.acLanguageSub, style: type.body(size: 13, color: k.muted)),
      KSegmented<String>(
        key: const Key('account.language'),
        values: const ['en', 'ar'],
        labels: const ['English', 'العربية'],
        selected: lang,
        onChanged: (v) {
          HapticFeedback.selectionClick();
          ref.read(appLanguageProvider.notifier).set(v);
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
