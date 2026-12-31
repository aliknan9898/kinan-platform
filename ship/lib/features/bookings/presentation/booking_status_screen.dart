// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart' show DateFormat;
import 'package:kinan_core/core/preferences/app_preferences.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:kinan_core/core/ui/widgets.dart';
import 'package:kinan_core/l10n/app_localizations.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/pdf_share.dart';
import '../../../core/ship_errors.dart';
import '../../../core/ship_format.dart';
import '../../../core/ship_terms_box.dart';
import '../../../core/ship_links.dart';
import '../../../core/ship_ui.dart';
import '../../../l10n/server_text.dart';
import '../../../l10n/ship_localizations.dart';
import '../bookings_module.dart';
import '../domain/booking.dart';

/// `#bookingView` / `drawStatus()` in public/assets/ship.js: reference, status, progress, price, tracking, the label
/// and invoice, and the payment buttons. Pull down (or tap Refresh) to read it again.
class BookingStatusScreen extends ConsumerStatefulWidget {
  const BookingStatusScreen({super.key, required this.saved, this.first});
  final SavedBooking saved;
  final Booking? first;

  @override
  ConsumerState<BookingStatusScreen> createState() => _BookingStatusScreenState();
}

class _BookingStatusScreenState extends ConsumerState<BookingStatusScreen> with WidgetsBindingObserver {
  Booking? _booking;
  Object? _loadError;
  String? _actionError;
  bool _loading = false;
  String? _working; // 'pay' | 'label' | 'invoice'

  @override
  void initState() {
    super.initState();
    _booking = widget.first;
    WidgetsBinding.instance.addObserver(this);
    _load();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  /// Back from Stripe's page in the browser: read the booking again, so a payment shows without a tap.
  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed && _booking?.status == 'pending_payment') _load();
  }

  Future<void> _load() async {
    if (_loading) return;
    setState(() => _loading = true);
    try {
      final b = await ref.read(bookingsRepositoryProvider).view(widget.saved.ref, widget.saved.token);
      if (mounted) {
        setState(() {
          _booking = b;
          _loadError = null;
        });
      }
    } catch (e) {
      if (mounted) setState(() => _loadError = e);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _run(String what, Future<void> Function() action) async {
    if (_working != null) return;
    final shared = AppLocalizations.of(context);
    final t = ShipLocalizations.of(context);
    final language = ref.read(appLanguageProvider);
    setState(() {
      _working = what;
      _actionError = null;
    });
    try {
      await action();
    } on NotAPdf {
      if (mounted) setState(() => _actionError = t.fileNotPdf);
    } catch (e) {
      if (mounted) setState(() => _actionError = shipErrorText(shared, language, e));
    } finally {
      if (mounted) setState(() => _working = null);
    }
  }

  Future<void> _open(ShipDocument doc, Rect origin) async {
    switch (doc) {
      case PdfDocument(:final bytes, :final fileName):
        await ref.read(pdfSharerProvider)(bytes, fileName, origin);
      case LinkDocument(:final url):
        if (!await ref.read(openExternalProvider)(url)) throw const NotAPdf();
    }
  }

  Future<void> _cancel() async {
    final t = ShipLocalizations.of(context);
    final yes = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        content: Text(t.cancelBookingAsk),
        actions: [
          TextButton(onPressed: () => Navigator.pop(c, false), child: Text(t.stKeep)),
          TextButton(key: const Key('status.cancel.yes'), onPressed: () => Navigator.pop(c, true), child: Text(t.cancelBooking)),
        ],
      ),
    );
    if (yes != true || !mounted) return;
    await _run('cancel', () async {
      final b = await ref.read(bookingsRepositoryProvider).cancel(widget.saved.ref, widget.saved.token);
      if (mounted) setState(() => _booking = b);
    });
  }

  Rect _origin(BuildContext c) {
    final box = c.findRenderObject() as RenderBox?;
    return box == null ? Rect.zero : box.localToGlobal(Offset.zero) & box.size;
  }

  Widget _body(Booking b) {
    final t = ShipLocalizations.of(context);
    final type = KinanType.of(context);
    final k = context.k;
    final language = ref.watch(appLanguageProvider);
    final repo = ref.read(bookingsRepositoryProvider);
    final s = widget.saved;
    String money(int minor) => shipMoney(minor, b.currency);
    final dates = DateFormat.yMMMd(language).add_jm();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text.rich(
                    TextSpan(
                      children: [
                        TextSpan(text: '${t.reference} '),
                        TextSpan(
                          text: '\u2066${b.ref}\u2069',
                          style: const TextStyle(fontWeight: FontWeight.w700),
                        ),
                      ],
                    ),
                    key: const Key('status.ref'),
                    style: type.body(size: 14),
                  ),
                  const SizedBox(height: AppSpacing.sm),
                  Align(
                    alignment: AlignmentDirectional.centerStart,
                    child: KPill(
                      serverText(b.statusLabel, language),
                      key: const Key('status.label'),
                      tone: b.settled ? PillTone.ok : PillTone.neutral,
                    ),
                  ),
                ],
              ),
            ),
            // On the road once the carrier has the parcel, booked before that.
            KObject(b.handedToCarrier ? KArt.van : KArt.booked, size: 72),
          ],
        ),
        const SizedBox(height: AppSpacing.md),
        Text(
          '${serverText(b.carrier, language)} · ${serverText(b.service, language)} · ${shipDays(t, b.daysMin, b.daysMax)}',
          style: type.body(weight: FontWeight.w600),
        ),
        Text('${b.fromCity} → ${b.toCity}', textDirection: TextDirection.ltr, textAlign: TextAlign.start, style: type.body(size: 14)),
        const SizedBox(height: AppSpacing.sm),
        Text.rich(
          TextSpan(
            children: [
              TextSpan(text: '${t.shipping} \u2066${money(b.shippingMinor)}\u2069 · '),
              TextSpan(
                text: b.terms.dutiesCovered
                    ? '${t.dutiesTaxes} \u2066${money(b.dutiesTaxesMinor)}\u2069 · '
                    : '${t.dutiesTaxes}: ${b.terms.confirmed ? t.notIncluded : t.notConfirmed} · ',
              ),
              TextSpan(
                text: '${t.total} \u2066${money(b.priceMinor)}\u2069',
                style: const TextStyle(fontWeight: FontWeight.w700),
              ),
            ],
          ),
          key: const Key('status.price'),
          style: type.body(size: 14),
        ),
        const SizedBox(height: AppSpacing.xs),
        ShipTermsBox(b.terms, key: const Key('status.terms'), language: language),
        if (b.trackingUrl != null || b.trackingNumbers.isNotEmpty) ...[
          const SizedBox(height: AppSpacing.md),
          Text.rich(
            TextSpan(
              children: [
                if (b.trackingCarrier != null)
                  TextSpan(
                    text: '${b.trackingCarrier} ',
                    style: const TextStyle(fontWeight: FontWeight.w700),
                  ),
                TextSpan(text: '\u2066${b.trackingNumbers.join(', ')}\u2069'),
              ],
            ),
            style: type.body(size: 14),
          ),
          if (b.trackingUrl != null)
            Align(
              alignment: AlignmentDirectional.centerStart,
              child: KButton(
                key: const Key('status.track'),
                label: t.followParcel,
                small: true,
                variant: KButtonVariant.ghost,
                onPressed: () => _run('track', () async {
                  final u = Uri.tryParse(b.trackingUrl!);
                  if (u == null || !await ref.read(openExternalProvider)(u)) throw const NotAPdf();
                }),
              ),
            ),
        ],
        if (b.events.isNotEmpty) ...[
          const SizedBox(height: AppSpacing.md),
          Text(t.shipmentUpdates, style: type.body(weight: FontWeight.w600)),
          for (final e in b.events)
            Padding(
              padding: const EdgeInsetsDirectional.only(top: AppSpacing.xs),
              child: Text.rich(
                TextSpan(
                  children: [
                    TextSpan(
                      text: '\u2066${dates.format(e.at.toLocal())}\u2069  ',
                      style: TextStyle(color: k.muted),
                    ),
                    TextSpan(text: e.text),
                    if (e.place != null && e.place!.isNotEmpty)
                      TextSpan(
                        text: ' · ${e.place}',
                        style: TextStyle(color: k.muted),
                      ),
                  ],
                ),
                style: type.body(size: 13),
              ),
            ),
        ],
        if (b.invoiceAvailable) ...[
          const SizedBox(height: AppSpacing.md),
          Builder(
            builder: (c) => KButton(
              key: const Key('status.invoice'),
              label: t.invoice,
              variant: KButtonVariant.ghost,
              block: true,
              busy: _working == 'invoice',
              onPressed: () {
                final origin = _origin(c);
                _run('invoice', () async => _open(await repo.invoice(s.ref, s.token, language == 'ar' ? 'ar' : 'en'), origin));
              },
            ),
          ),
        ],
        if (b.pickupConfirmation != null) ...[
          const SizedBox(height: AppSpacing.md),
          Text.rich(
            TextSpan(
              children: [
                TextSpan(text: '${t.collection} '),
                TextSpan(
                  text: '\u2066${b.pickupConfirmation}\u2069',
                  style: const TextStyle(fontWeight: FontWeight.w700),
                ),
              ],
            ),
            style: type.body(size: 14),
          ),
        ],
        if (b.labelAvailable) ...[
          const SizedBox(height: AppSpacing.md),
          Builder(
            builder: (c) => KButton(
              key: const Key('status.label.print'),
              label: t.printLabel,
              block: true,
              busy: _working == 'label',
              onPressed: () {
                final origin = _origin(c);
                _run('label', () async => _open(await repo.label(s.ref, s.token), origin));
              },
            ),
          ),
          const SizedBox(height: AppSpacing.xs),
          Text(t.labelHint, style: type.body(size: 13, color: k.muted)),
        ],
        if (b.status == 'paid') ...[const SizedBox(height: AppSpacing.md), Text(t.bookingCarrier, style: type.body(size: 14))],
        if (b.payUrl != null) ...[
          const SizedBox(height: AppSpacing.md),
          KButton(
            key: const Key('status.pay'),
            label: t.payNow,
            block: true,
            busy: _working == 'pay',
            onPressed: () => _run('pay', () async {
              final u = Uri.tryParse(b.payUrl!);
              if (u == null || !await ref.read(openExternalProvider)(u)) throw const NotAPdf();
            }),
          ),
          const SizedBox(height: AppSpacing.xs),
          Text(t.payNowHint, style: type.body(size: 13, color: k.muted)),
        ],
        if (b.demoPayment) ...[
          const SizedBox(height: AppSpacing.md),
          KButton(
            key: const Key('status.demoPay'),
            label: t.demoPay,
            block: true,
            busy: _working == 'pay',
            onPressed: () => _run('pay', () async {
              final paid = await repo.demoPay(s.ref, s.token);
              if (mounted) setState(() => _booking = paid);
            }),
          ),
          const SizedBox(height: AppSpacing.xs),
          Text(t.demoPayHint, style: type.body(size: 13, color: k.muted)),
        ],
        if (b.cancelRequested && const {'paid', 'attention'}.contains(b.status)) ...[
          const SizedBox(height: AppSpacing.md),
          KNextStep(child: Text(t.cancelBookingAsked, style: type.body(size: 13))),
        ],
        if (b.canCancel) ...[
          const SizedBox(height: AppSpacing.md),
          KButton(
            key: const Key('status.cancel'),
            label: t.cancelBooking,
            small: true,
            variant: KButtonVariant.ghost,
            busy: _working == 'cancel',
            onPressed: _cancel,
          ),
        ],
        if (b.demo) ...[const SizedBox(height: AppSpacing.md), Text(t.demoNotice, style: type.body(size: 13, color: k.marigoldInk))],
        if (_actionError != null) ...[const SizedBox(height: AppSpacing.md), KErrorText(_actionError!, key: const Key('status.error'))],
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    final t = ShipLocalizations.of(context);
    final b = _booking;
    final language = ref.watch(appLanguageProvider);
    return Scaffold(
      appBar: AppBar(
        title: Text(t.yourBooking),
        actions: [
          IconButton(
            key: const Key('status.refresh'),
            tooltip: t.refresh,
            icon: const Icon(Icons.refresh),
            onPressed: _loading ? null : _load,
          ),
        ],
      ),
      body: SafeArea(
        child: b == null && _loadError == null
            ? const LoadingView()
            : b == null
            ? ErrorView(error: _loadError!, onRetry: _load)
            : RefreshIndicator(
                onRefresh: _load,
                child: ListView(
                  physics: const AlwaysScrollableScrollPhysics(),
                  padding: const EdgeInsetsDirectional.all(AppSpacing.page),
                  children: [
                    if (_loadError != null) ...[
                      KErrorText(shipErrorText(AppLocalizations.of(context), language, _loadError!)),
                      const SizedBox(height: AppSpacing.md),
                    ],
                    KPanel(child: _body(b)),
                    const SizedBox(height: AppSpacing.lg),
                    KButton(
                      key: const Key('status.another'),
                      label: t.sendAnother,
                      variant: KButtonVariant.ghost,
                      block: true,
                      onPressed: () => Navigator.of(context).popUntil((r) => r.isFirst),
                    ),
                    const ShipFooter(),
                  ],
                ),
              ),
      ),
    );
  }
}
