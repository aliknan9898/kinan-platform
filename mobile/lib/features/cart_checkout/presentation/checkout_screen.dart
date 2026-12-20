// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:uuid/uuid.dart';

import '../../../core/deep_link/app_route.dart';
import '../../../core/deep_link/deep_link_providers.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/ui/widgets.dart';
import '../../../l10n/app_localizations.dart';
import '../../auth/auth_module.dart';
import '../../catalog/catalog_module.dart';
import '../../../core/ui/duty_badge.dart';
import '../../../core/ui/kinan_ui.dart';
import '../../account_compliance/account_compliance_module.dart';
import '../../account_compliance/domain/account_profile.dart';
import '../cart_module.dart';
import '../domain/checkout.dart';
import '../domain/delivery_estimate.dart';
import '../domain/payment.dart';

/// UK + EU delivery countries offered at checkout: (English, Arabic).
const shippingCountries = <String, (String, String)>{
  'GB': ('United Kingdom', 'المملكة المتحدة'),
  'IE': ('Ireland', 'أيرلندا'),
  'FR': ('France', 'فرنسا'),
  'DE': ('Germany', 'ألمانيا'),
  'NL': ('Netherlands', 'هولندا'),
  'BE': ('Belgium', 'بلجيكا'),
  'LU': ('Luxembourg', 'لوكسمبورغ'),
  'ES': ('Spain', 'إسبانيا'),
  'PT': ('Portugal', 'البرتغال'),
  'IT': ('Italy', 'إيطاليا'),
  'MT': ('Malta', 'مالطا'),
  'AT': ('Austria', 'النمسا'),
  'DK': ('Denmark', 'الدنمارك'),
  'SE': ('Sweden', 'السويد'),
  'FI': ('Finland', 'فنلندا'),
  'PL': ('Poland', 'بولندا'),
  'CZ': ('Czechia', 'التشيك'),
  'SK': ('Slovakia', 'سلوفاكيا'),
  'HU': ('Hungary', 'المجر'),
  'SI': ('Slovenia', 'سلوفينيا'),
  'HR': ('Croatia', 'كرواتيا'),
  'RO': ('Romania', 'رومانيا'),
  'BG': ('Bulgaria', 'بلغاريا'),
  'GR': ('Greece', 'اليونان'),
  'CY': ('Cyprus', 'قبرص'),
  'EE': ('Estonia', 'إستونيا'),
  'LV': ('Latvia', 'لاتفيا'),
  'LT': ('Lithuania', 'ليتوانيا'),
};

/// Checkout: delivery address → backend order (idempotent) → Stripe PaymentSheet (cards, Apple Pay, Google Pay).
/// Physical goods only (Guideline 3.1.3(e)). Guests sign in here first; their cart is merged automatically.
class CheckoutScreen extends ConsumerWidget {
  const CheckoutScreen({super.key});

  static Route<void> route() => MaterialPageRoute<void>(
    settings: const RouteSettings(name: '/checkout'),
    builder: (_) => const CheckoutScreen(),
  );

  @override
  Widget build(BuildContext context, WidgetRef ref) => const StorePage(child: SignInGate(child: _CheckoutForm()));
}

class _CheckoutForm extends ConsumerStatefulWidget {
  const _CheckoutForm();

  @override
  ConsumerState<_CheckoutForm> createState() => _CheckoutFormState();
}

class _CheckoutFormState extends ConsumerState<_CheckoutForm> {
  final _form = GlobalKey<FormState>();
  final _region = TextEditingController();
  final _coupon = TextEditingController();
  void _use(SavedAddress a) {
    if (!mounted || _working || !shippingCountries.containsKey(a.countryCode)) return;
    _name.text = a.name;
    _city.text = a.city;
    _phone.text = a.phone;
    _postcode.text = a.postalCode;
    _line1.text = a.line1;
    _line2.text = a.line2;
    _region.text = a.state;
    setState(() => _country = a.countryCode);
    _estimateDelivery();
  }

  final _name = TextEditingController();
  final _phone = TextEditingController();
  final _city = TextEditingController();
  final _line1 = TextEditingController();
  final _line2 = TextEditingController();
  final _postcode = TextEditingController();
  late String _country = shippingCountries.containsKey(ref.read(deviceCountryProvider)) ? ref.read(deviceCountryProvider)! : 'GB';

  DeliveryEstimate? _estimate;
  bool _estimating = false;
  int _requestId = 0;
  bool _working = false;

  /// One key per (cart, address, currency): a retry after an error re-sends the same key, so the backend returns the
  /// same order instead of creating a second one.
  String? _key;
  String? _keyFingerprint;
  PlacedOrder? _order;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _estimateDelivery());
  }

  @override
  void dispose() {
    for (final c in [_region, _coupon, _name, _phone, _city, _line1, _line2, _postcode]) {
      c.dispose();
    }
    super.dispose();
  }

  String? get _currency {
    final c = ref.read(displayPricesProvider).value?.currency;
    return c == 'EUR' || c == 'GBP' ? c : null;
  }

  ShippingAddress get _address => ShippingAddress(
    name: _name.text,
    phone: _phone.text,
    countryCode: _country,
    city: _city.text,
    state: _region.text,
    line1: _line1.text,
    line2: _line2.text,
    postalCode: _postcode.text,
  );

  Future<void> _estimateDelivery() async {
    final lines = ref.read(cartControllerProvider).lines;
    if (lines.isEmpty || !mounted) return;
    final requestId = ++_requestId;
    setState(() {
      _estimating = true;
      _estimate = null;
    });
    try {
      final e = await ref.read(deliveryEstimateRepositoryProvider).estimate(lines, countryCode: _country, currency: _currency);
      if (mounted && requestId == _requestId) setState(() => _estimate = e);
    } catch (_) {
      if (mounted && requestId == _requestId) setState(() => _estimate = null);
    } finally {
      if (mounted && requestId == _requestId) setState(() => _estimating = false);
    }
  }

  String _idempotencyKey() {
    final lines = ref.read(cartControllerProvider).lines;
    final fp = [...lines.map((l) => '${l.key}x${l.qty}'), ..._address.toJson().values, _coupon.text.trim(), _currency ?? ''].join('|');
    if (fp != _keyFingerprint || _key == null) {
      _keyFingerprint = fp;
      _key = const Uuid().v4();
      _order = null;
    }
    return _key!;
  }

  void _snack(String text) => ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(text)));

  Future<void> _placeAndPay() async {
    final t = AppLocalizations.of(context);
    if (!_form.currentState!.validate()) return;
    final cart = ref.read(cartControllerProvider.notifier);
    await cart.syncNow();
    final lines = ref.read(cartControllerProvider).lines;
    if (lines.isEmpty) return;
    setState(() => _working = true);
    try {
      final key = _idempotencyKey();
      final order =
          _order ??
          await ref
              .read(checkoutRepositoryProvider)
              .placeOrder(lines: lines, address: _address, idempotencyKey: key, coupon: _coupon.text, currency: _currency);
      _order = order;
      final outcome = order.awaitingPayment ? await ref.read(payOrderServiceProvider).pay(order.id, attemptKey: '$key-pay') : const Paid();
      if (!mounted) return;
      switch (outcome) {
        case Paid():
          await _finish(order, t.checkoutPaid);
        case PayProcessing():
          await _finish(order, t.checkoutProcessing);
        case PayUnavailable():
          await _finish(order, t.checkoutUnavailable);
        case PayCancelled():
          _snack(t.checkoutCancelled);
        case PayFailed(:final message):
          _snack((message ?? '').isNotEmpty ? message! : t.checkoutFailed);
      }
    } catch (e) {
      if (mounted) _snack(errorText(t, e));
    } finally {
      if (mounted) setState(() => _working = false);
    }
  }

  /// The order exists: empty the cart and open the order (its page shows payment state and tracking).
  Future<void> _finish(PlacedOrder order, String message) async {
    final navigator = Navigator.of(context);
    final links = ref.read(deepLinkNavigatorProvider);
    _snack(message);
    await ref.read(cartControllerProvider.notifier).clearAfterOrder();
    navigator.popUntil((r) => r.isFirst);
    links.open(OrderRoute(order.id));
  }

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final type = KinanType.of(context);
    final book = ref.watch(addressBookProvider);
    final lang = Localizations.localeOf(context).languageCode;
    String? need(String? v) => (v ?? '').trim().isEmpty ? t.fieldRequired : null;
    final e = _estimate;
    final window = e?.window;

    Widget field(TextEditingController c, String label, {String? Function(String?)? validator, TextInputType? type, String? hint}) =>
        Padding(
          padding: const EdgeInsetsDirectional.only(bottom: AppSpacing.md),
          child: TextFormField(
            controller: c,
            keyboardType: type,
            validator: validator,
            autofillHints: hint == null ? null : [hint],
            textInputAction: TextInputAction.next,
            decoration: InputDecoration(labelText: label),
          ),
        );

    return Column(
      children: [
        Expanded(
          child: Form(
            key: _form,
            child: AutofillGroup(
              child: SingleChildScrollView(
                padding: const EdgeInsetsDirectional.all(AppSpacing.lg),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    KBackLink(label: t.cartTitle, onTap: () => Navigator.maybePop(context)),
                    Text(t.checkoutAddress, style: type.h1),
                    KPanel(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          if (book.isLoading) const LinearProgressIndicator(),
                          if (book.hasError) ErrorView(error: book.error!, onRetry: () => ref.invalidate(addressBookProvider)),
                          for (final a in book.value?.addresses ?? const <SavedAddress>[])
                            if (shippingCountries.containsKey(a.countryCode))
                              KLinkRow(
                                leading: const Icon(Icons.home_outlined),
                                title: [a.label, a.line1, a.city].where((s) => s.isNotEmpty).join(' · '),
                                onTap: () => _use(a),
                              ),
                          KButton(
                            label: t.acAddAddress,
                            variant: KButtonVariant.ghost,
                            onPressed: () async {
                              final a = await showAddressSheet(context);
                              if (a != null) _use(a);
                            },
                          ),
                          const SizedBox(height: AppSpacing.md),
                          field(_name, t.fieldName, validator: need, hint: AutofillHints.name),
                          field(_phone, t.fieldPhone, validator: need, type: TextInputType.phone, hint: AutofillHints.telephoneNumber),
                          field(_line1, t.fieldLine1, validator: need, hint: AutofillHints.streetAddressLine1),
                          field(_line2, t.fieldLine2, hint: AutofillHints.streetAddressLine2),
                          field(_city, t.fieldCity, validator: need, hint: AutofillHints.addressCity),
                          field(_postcode, t.fieldPostcode, hint: AutofillHints.postalCode),
                          Padding(
                            padding: const EdgeInsetsDirectional.only(bottom: AppSpacing.md),
                            child: KeyedSubtree(
                              key: ValueKey(_country),
                              child: DropdownButtonFormField<String>(
                                key: const Key('checkout.country'),
                                initialValue: _country,
                                isExpanded: true,
                                decoration: InputDecoration(labelText: t.fieldCountry),
                                items: [
                                  for (final MapEntry(key: code, value: (en, ar)) in shippingCountries.entries)
                                    DropdownMenuItem(value: code, child: Text(lang == 'ar' ? ar : en)),
                                ],
                                onChanged: (v) {
                                  if (v == null) return;
                                  setState(() => _country = v);
                                  _estimateDelivery();
                                },
                              ),
                            ),
                          ),
                          field(_region, t.checkoutRegion),
                        ],
                      ),
                    ),
                    const SizedBox(height: AppSpacing.md),
                    KButton(
                      key: const Key('checkout.pay'),
                      label: t.checkoutPay,
                      busy: _working,
                      onPressed: _working ? null : _placeAndPay,
                      block: true,
                    ),
                    const SizedBox(height: AppSpacing.md),
                    KPanel(
                      child: Padding(
                        padding: const EdgeInsetsDirectional.all(AppSpacing.lg),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Expanded(child: Text(t.checkoutDelivery, style: theme.textTheme.titleSmall)),
                                if (_estimating)
                                  Text(t.checkoutEstimating, style: theme.textTheme.bodySmall)
                                else if (e != null)
                                  e.displayFee.minor == 0
                                      ? Text(t.checkoutDeliveryFree, style: theme.textTheme.titleSmall?.copyWith(color: context.k.jade))
                                      : PriceText(e.displayFee),
                              ],
                            ),
                            if (!_estimating && e?.taxesIncluded == true) const DutyBadge(),
                            if (window != null) ...[
                              const SizedBox(height: AppSpacing.xs),
                              Text(
                                window.unit == DayUnit.businessDays
                                    ? t.deliveryBusinessDays(window.minDays, window.maxDays)
                                    : t.deliveryCalendarDays(window.minDays, window.maxDays),
                                style: theme.textTheme.bodyMedium,
                              ),
                            ],
                            const SizedBox(height: AppSpacing.sm),
                            const DdpBadge(),
                            field(_coupon, t.checkoutCoupon),
                            const SizedBox(height: AppSpacing.sm),
                            Text(t.checkoutTotalNote, style: theme.textTheme.bodySmall),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(height: AppSpacing.md),
                    Row(
                      children: [
                        Icon(Icons.lock_outline, size: 18, color: context.k.muted),
                        const SizedBox(width: AppSpacing.sm),
                        Expanded(child: Text(t.securePayment, style: theme.textTheme.bodySmall)),
                      ],
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }
}
