// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/ui/kinan_actions.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/preferences/app_preferences.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:kinan_core/l10n/app_localizations.dart';
import 'package:kinan_device/site_links.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/ship_errors.dart';
import '../../../core/ship_format.dart';
import '../../../core/ship_terms_box.dart';
import '../../../core/ship_links.dart';
import '../../../core/ship_ui.dart';
import '../../../l10n/server_text.dart';
import '../../../l10n/ship_localizations.dart';
import '../../quotes/domain/shipment.dart';
import '../bookings_module.dart';
import '../domain/booking.dart';
import 'booking_status_screen.dart';

class _PersonFields {
  /// A chosen KINAN warehouse fills its own address.
  _PersonFields(Place? place)
    : name = TextEditingController(text: place?.warehouse?.recipient),
      phone = TextEditingController(text: place?.warehouse?.phone),
      line1 = TextEditingController(text: place?.warehouse?.line1),
      line2 = TextEditingController(text: place?.warehouse?.line2),
      postalCode = TextEditingController(text: place?.postalCode);
  final TextEditingController name;
  final TextEditingController phone;
  final email = TextEditingController();
  final TextEditingController line1;
  final TextEditingController line2;
  final TextEditingController postalCode;
  List<TextEditingController> get all => [name, phone, email, line1, line2, postalCode];
  Person get value =>
      Person(name: name.text, phone: phone.text, email: email.text, line1: line1.text, line2: line2.text, postalCode: postalCode.text);
  void dispose() {
    for (final c in all) {
      c.dispose();
    }
  }
}

/// `#booking` in public/ship.html: sender, receiver, the two declarations, then "Book and pay". Postcodes used for
/// the prices are carried over and locked, as on the website.
class BookingFormScreen extends ConsumerStatefulWidget {
  const BookingFormScreen({super.key, required this.result, required this.offer, required this.from, required this.to});
  final QuoteResult result;
  final Offer offer;

  /// Null for a parcel from our storage: the sender is our warehouse.
  final Place? from;
  final Place to;

  @override
  ConsumerState<BookingFormScreen> createState() => _BookingFormScreenState();
}

class _BookingFormScreenState extends ConsumerState<BookingFormScreen> {
  late final _sender = _PersonFields(widget.from);
  late final _receiver = _PersonFields(widget.to);
  bool _noProhibited = false;
  bool _acceptTerms = false;
  bool _acceptDuties = false;
  bool _acceptExw = false;
  bool _busy = false;
  Map<String, String> _errors = const {};
  String? _error;

  @override
  void initState() {
    super.initState();
    for (final c in [..._sender.all, ..._receiver.all]) {
      c.addListener(_clear);
    }
  }

  @override
  void dispose() {
    _sender.dispose();
    _receiver.dispose();
    super.dispose();
  }

  void _clear() {
    if (_errors.isEmpty && _error == null) return;
    setState(() {
      _errors = const {};
      _error = null;
    });
  }

  Future<void> _submit() async {
    if (_busy) return;
    FocusScope.of(context).unfocus();
    final shared = AppLocalizations.of(context);
    final t = ShipLocalizations.of(context);
    final language = ref.read(appLanguageProvider);
    setState(() {
      _busy = true;
      _errors = const {};
      _error = null;
    });
    try {
      final (booking, token) = await ref
          .read(bookingsRepositoryProvider)
          .create(
            BookingRequest(
              quoteId: widget.result.quoteId ?? '',
              optionId: widget.offer.id,
              sender: widget.from == null ? null : _sender.value,
              receiver: _receiver.value,
              acceptTerms: _acceptTerms,
              noProhibited: _noProhibited,
              language: language == 'ar' ? 'ar' : 'en',
              incoterm: widget.offer.terms.incoterm,
              acceptDuties: _acceptDuties,
              acceptExw: _acceptExw,
            ),
          );
      final saved = SavedBooking(booking.ref, token);
      await ref.read(savedBookingsStoreProvider).remember(saved);
      ref.invalidate(savedBookingsProvider);
      final pay = booking.payUrl == null ? null : Uri.tryParse(booking.payUrl!);
      if (pay != null) await ref.read(openExternalProvider)(pay);
      if (!mounted) return;
      await Navigator.of(context).pushReplacement(
        MaterialPageRoute<void>(
          builder: (_) => BookingStatusScreen(saved: saved, first: booking),
        ),
      );
    } on BookingRejected catch (e) {
      if (!mounted) return;
      setState(() {
        _errors = {for (final MapEntry(:key, :value) in e.fields.entries) key: serverText(value, language)};
        final general = {
          for (final MapEntry(:key, :value) in _errors.entries)
            if (!_shown.contains(key)) key: value,
        };
        _error = general.isNotEmpty ? general.values.join('\n') : (_errors.isEmpty ? serverText(e.message, language) : t.checkBooking);
      });
    } catch (e) {
      if (mounted) setState(() => _error = shipErrorText(shared, language, e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  /// Field names that have an input on this screen; any other server error is shown above the button.
  static final _shown = {
    for (final who in ['sender', 'receiver'])
      for (final f in ['name', 'phone', 'email', 'line1', 'line2', 'postal_code']) '$who.$f',
    'accept_terms',
    'no_prohibited',
    'accept_duties',
    'accept_exw',
  };

  Widget _field(
    String label,
    String name,
    TextEditingController c, {
    bool ltr = false,
    int max = 120,
    TextInputType? keyboard,
    bool readOnly = false,
    Iterable<String>? autofill,
  }) => KField(
    label: label,
    child: TextField(
      key: Key('book.$name'),
      controller: c,
      readOnly: readOnly,
      keyboardType: keyboard,
      textDirection: ltr ? TextDirection.ltr : null,
      autofillHints: autofill,
      inputFormatters: [LengthLimitingTextInputFormatter(max)],
      autocorrect: false,
      decoration: InputDecoration(errorText: _errors[name], errorMaxLines: 3, filled: readOnly ? true : null),
    ),
  );

  Widget _two(Widget a, Widget b) => Row(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Expanded(child: a),
      const SizedBox(width: AppSpacing.md),
      Expanded(child: b),
    ],
  );

  Widget _person(
    String who,
    String title,
    _PersonFields p, {
    required bool emailRequired,
    required bool lockedPostcode,
    required bool mine,
  }) {
    final t = ShipLocalizations.of(context);
    return KPanel(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(title, style: KinanType.of(context).display(size: 17, weight: FontWeight.w700)),
          const SizedBox(height: AppSpacing.md),
          _field(t.fullName, '$who.name', p.name, max: 80, autofill: mine ? const [AutofillHints.name] : null),
          const SizedBox(height: AppSpacing.md),
          _field(
            t.phone,
            '$who.phone',
            p.phone,
            ltr: true,
            max: 24,
            keyboard: TextInputType.phone,
            autofill: mine ? const [AutofillHints.telephoneNumber] : null,
          ),
          const SizedBox(height: AppSpacing.md),
          _field(
            emailRequired ? t.email : t.emailOptional,
            '$who.email',
            p.email,
            ltr: true,
            max: 200,
            keyboard: TextInputType.emailAddress,
            autofill: mine ? const [AutofillHints.email] : null,
          ),
          const SizedBox(height: AppSpacing.md),
          _field(t.street, '$who.line1', p.line1, autofill: mine ? const [AutofillHints.streetAddressLine1] : null),
          const SizedBox(height: AppSpacing.md),
          _two(
            _field(t.flat, '$who.line2', p.line2, autofill: mine ? const [AutofillHints.streetAddressLine2] : null),
            _field(t.postcode, '$who.postal_code', p.postalCode, ltr: true, max: 16, readOnly: lockedPostcode),
          ),
        ],
      ),
    );
  }

  Widget _check(String name, bool value, ValueChanged<bool> onChanged, Widget label) {
    final error = _errors[name];
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Checkbox(
              key: Key('book.$name'),
              value: value,
              onChanged: (v) {
                onChanged(v ?? false);
                _clear();
              },
            ),
            Expanded(
              child: Padding(padding: const EdgeInsetsDirectional.only(top: 12), child: label),
            ),
          ],
        ),
        if (error != null) Padding(padding: const EdgeInsetsDirectional.only(start: 48), child: KErrorText(error)),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    final t = ShipLocalizations.of(context);
    final type = KinanType.of(context);
    final k = context.k;
    final language = ref.watch(appLanguageProvider);
    final open = ref.read(openSitePageProvider);
    final o = widget.offer;
    return Scaffold(
      appBar: AppBar(title: Text(t.bookTitle)),
      body: SafeArea(
        child: AutofillGroup(
          child: ListView(
            padding: const EdgeInsetsDirectional.all(AppSpacing.page),
            children: [
              KPanel(
                key: const Key('book.offer'),
                child: Wrap(
                  spacing: AppSpacing.sm,
                  runSpacing: AppSpacing.xs,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    Text(
                      '${serverText(o.carrier, language)} · ${serverText(o.service, language)}',
                      style: type.body(weight: FontWeight.w600),
                    ),
                    Text(
                      shipMoney(o.priceMinor, widget.result.currency),
                      textDirection: TextDirection.ltr,
                      style: type.body(weight: FontWeight.w700),
                    ),
                    Text(shipDays(t, o.daysMin, o.daysMax), style: type.body(color: k.muted)),
                  ],
                ),
              ),
              const SizedBox(height: AppSpacing.lg),
              if (widget.from case final from?)
                _person('sender', t.sender, _sender, emailRequired: true, lockedPostcode: from.postalCode.isNotEmpty, mine: true)
              else
                KNextStep(
                  key: const Key('book.fromStorage'),
                  child: Text(t.storedSender, style: type.body(size: 14)),
                ),
              const SizedBox(height: AppSpacing.lg),
              _person(
                'receiver',
                t.receiver,
                _receiver,
                emailRequired: false,
                lockedPostcode: widget.to.postalCode.isNotEmpty,
                mine: false,
              ),
              const SizedBox(height: AppSpacing.lg),
              ShipTermsBox(o.terms, key: const Key('book.terms'), language: language),
              if (o.terms.incoterm == 'DAP')
                _check(
                  'accept_duties',
                  _acceptDuties,
                  (v) => setState(() => _acceptDuties = v),
                  Text(t.acceptDuties, style: type.body(size: 14)),
                ),
              if (o.terms.incoterm == 'EXW')
                _check('accept_exw', _acceptExw, (v) => setState(() => _acceptExw = v), Text(t.acceptExw, style: type.body(size: 14))),
              _check(
                'no_prohibited',
                _noProhibited,
                (v) => setState(() => _noProhibited = v),
                Text(t.noProhibited, style: type.body(size: 14)),
              ),
              _check(
                'accept_terms',
                _acceptTerms,
                (v) => setState(() => _acceptTerms = v),
                Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(t.acceptTerms, style: type.body(size: 14)),
                    Wrap(
                      spacing: AppSpacing.sm,
                      children: [
                        TextButton(onPressed: () => open('/legal'), child: KActionLabel(t.readTerms)),
                        TextButton(onPressed: () => open('/privacy'), child: KActionLabel(t.readPrivacy)),
                      ],
                    ),
                  ],
                ),
              ),
              if (_error != null) ...[const SizedBox(height: AppSpacing.md), KErrorText(_error!, key: const Key('book.error'))],
              const SizedBox(height: AppSpacing.lg),
              KButton(key: const Key('book.submit'), label: t.bookAndPay, block: true, busy: _busy, onPressed: _busy ? null : _submit),
              const SizedBox(height: AppSpacing.sm),
              Text(t.payNowHint, style: type.body(size: 13, color: k.muted)),
              const ShipFooter(),
            ],
          ),
        ),
      ),
    );
  }
}
