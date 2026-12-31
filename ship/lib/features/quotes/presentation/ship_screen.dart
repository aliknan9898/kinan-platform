// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/preferences/app_preferences.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:kinan_core/l10n/app_localizations.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/ship_errors.dart';
import '../../../core/ship_ui.dart';
import '../../../l10n/server_text.dart';
import '../../../l10n/ship_localizations.dart';
import '../domain/shipment.dart';
import '../quotes_module.dart';
import 'offer_card.dart';

/// Opens the booking form for the chosen offer; no `from`: our warehouse sends a stored parcel (wired by the root, so this feature does not import bookings).
typedef BookOffer = Future<void> Function(BuildContext context, QuoteResult result, Offer offer, Place? from, Place to);

/// `public/ship.html` + `ship.js`: shipment form → `POST /api/ship/quotes` → offers sorted by price or speed.
class ShipScreen extends ConsumerStatefulWidget {
  const ShipScreen({super.key, required this.config, required this.onBook, this.stored, this.onClearStored, this.top});
  final ShipConfig config;
  final BookOffer onBook;

  /// The parcel from our storage to send, with the text that tells it apart; replaces the sender's place and the parcels.
  final ({String id, String label})? stored;
  final VoidCallback? onClearStored;

  /// Shown above the form (the way to the customer's storage).
  final Widget? top;

  @override
  ConsumerState<ShipScreen> createState() => _ShipScreenState();
}

/// 3 rather than 3.0, as JavaScript prints it.
String _kg(num kg) => kg == kg.roundToDouble() ? '${kg.round()}' : '$kg';

class _ParcelFields {
  final weight = TextEditingController();
  final length = TextEditingController();
  final width = TextEditingController();
  final height = TextEditingController();
  List<TextEditingController> get all => [weight, length, width, height];
  void dispose() {
    for (final c in all) {
      c.dispose();
    }
  }
}

class _ShipScreenState extends ConsumerState<ShipScreen> {
  late String _fromCountry;
  late String _toCountry;
  final _fromCity = TextEditingController();
  final _fromPostcode = TextEditingController();
  final _toCity = TextEditingController();
  final _toPostcode = TextEditingController();
  final _goodsDescription = TextEditingController();
  final _goodsValue = TextEditingController();
  final _goodsItems = TextEditingController(text: '1');
  ShipWarehouse? _fromWarehouse;
  ShipWarehouse? _toWarehouse;
  final List<_ParcelFields> _parcels = [_ParcelFields()];
  final _resultsKey = GlobalKey();

  Map<String, String> _fieldErrors = const {};
  String? _formError;
  QuoteResult? _result;
  OfferSort _sort = OfferSort.price;
  String? _chosen;
  bool _busy = false;
  int _run = 0;

  @override
  void initState() {
    super.initState();
    final codes = widget.config.countries.map((c) => c.code).toSet();
    _fromCountry = codes.contains('GB') ? 'GB' : widget.config.countries.first.code;
    _toCountry = codes.contains('MT') ? 'MT' : widget.config.countries.first.code;
    for (final c in [_fromCity, _fromPostcode, _toCity, _toPostcode, _goodsDescription, _goodsValue, _goodsItems]) {
      c.addListener(_changed);
    }
    for (final p in _parcels) {
      for (final c in p.all) {
        c.addListener(_changed);
      }
    }
  }

  @override
  void dispose() {
    for (final c in [_fromCity, _fromPostcode, _toCity, _toPostcode, _goodsDescription, _goodsValue, _goodsItems]) {
      c.dispose();
    }
    for (final p in _parcels) {
      p.dispose();
    }
    super.dispose();
  }

  @override
  void didUpdateWidget(ShipScreen old) {
    super.didUpdateWidget(old);
    if (old.stored?.id != widget.stored?.id) _reset();
  }

  /// Old offers must not stay on screen next to changed shipment details (`reset()` in ship.js).
  void _changed() {
    if (_result == null && _fieldErrors.isEmpty && _formError == null && _fromWarehouse == null && _toWarehouse == null) return;
    setState(_reset);
  }

  void _reset() {
    _run++;
    _result = null;
    _chosen = null;
    _fieldErrors = const {};
    _formError = null;
  }

  void _addParcel() {
    final p = _ParcelFields();
    for (final c in p.all) {
      c.addListener(_changed);
    }
    setState(() {
      _parcels.add(p);
      _reset();
    });
  }

  void _removeParcel(int i) {
    final p = _parcels.removeAt(i);
    setState(_reset);
    WidgetsBinding.instance.addPostFrameCallback((_) => p.dispose());
  }

  void _swap() {
    setState(() {
      final country = _fromCountry;
      _fromCountry = _toCountry;
      _toCountry = country;
      final warehouse = _fromWarehouse;
      _fromWarehouse = _toWarehouse;
      _toWarehouse = warehouse;
      final city = _fromCity.text;
      final postcode = _fromPostcode.text;
      _fromCity.text = _toCity.text;
      _fromPostcode.text = _toPostcode.text;
      _toCity.text = city;
      _toPostcode.text = postcode;
      _reset();
    });
  }

  /// The chosen warehouse while the place is still its own: an edited place no longer gets the warehouse's address.
  ShipWarehouse? _still(ShipWarehouse? w, String country, TextEditingController city, TextEditingController postcode) =>
      w != null && w.country == country && w.city == city.text && w.postalCode == postcode.text.trim() ? w : null;
  ShipWarehouse? get _sendingWarehouse => _still(_fromWarehouse, _fromCountry, _fromCity, _fromPostcode);
  ShipWarehouse? get _receivingWarehouse => _still(_toWarehouse, _toCountry, _toCity, _toPostcode);
  Place get _from =>
      Place(country: _fromCountry, city: _fromCity.text, postalCode: _fromPostcode.text.trim(), warehouse: _sendingWarehouse);
  Place get _to => Place(country: _toCountry, city: _toCity.text, postalCode: _toPostcode.text.trim(), warehouse: _receivingWarehouse);

  Future<void> _compare() async {
    if (_busy) return;
    FocusScope.of(context).unfocus();
    final shared = AppLocalizations.of(context);
    final language = ref.read(appLanguageProvider);
    final t = ShipLocalizations.of(context);
    setState(() {
      _reset();
      _busy = true;
    });
    final mine = _run;
    final goods = Goods(description: _goodsDescription.text, value: _goodsValue.text, items: _goodsItems.text);
    final stored = widget.stored;
    final request = stored != null
        ? ShipmentRequest.stored(storedParcel: stored.id, to: _to, goods: goods)
        : ShipmentRequest(
            from: _from,
            to: _to,
            parcels: [
              for (final p in _parcels)
                ParcelInput(weightKg: p.weight.text, lengthCm: p.length.text, widthCm: p.width.text, heightCm: p.height.text),
            ],
            goods: goods,
          );
    try {
      final out = await ref.read(quotesRepositoryProvider).compare(request);
      if (!mounted || mine != _run) return; // the shipment was changed while we were asking
      setState(() {
        _result = out;
        _sort = OfferSort.price;
      });
      WidgetsBinding.instance.addPostFrameCallback((_) {
        final c = _resultsKey.currentContext;
        if (c != null && c.mounted) Scrollable.ensureVisible(c, duration: const Duration(milliseconds: 250));
      });
    } on ShipmentRejected catch (e) {
      if (!mounted || mine != _run) return;
      setState(() {
        _fieldErrors = {for (final MapEntry(:key, :value) in e.fields.entries) key: serverText(value, language)};
        final general = e.fields['parcels'];
        _formError = general != null ? serverText(general, language) : (_fieldErrors.isEmpty ? t.checkShipment : null);
      });
    } catch (e) {
      if (!mounted || mine != _run) return;
      setState(() => _formError = shipErrorText(shared, language, e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  /// Choosing a warehouse fills the place now and the full address when booking (`drawWarehouses` in ship.js).
  Widget _warehouseField(String name, ShipWarehouse? value, void Function(ShipWarehouse? w) choose) {
    final t = ShipLocalizations.of(context);
    final served = {for (final c in widget.config.countries) c.code};
    final list = [
      for (final w in ref.watch(shipWarehousesProvider).value ?? const <ShipWarehouse>[])
        if (served.contains(w.country)) w,
    ];
    if (list.isEmpty) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsetsDirectional.only(bottom: AppSpacing.md),
      child: KField(
        label: t.kinanWarehouse,
        child: DropdownButtonFormField<ShipWarehouse?>(
          key: Key('ship.$name.warehouse.${value?.name}'),
          initialValue: list.contains(value) ? value : null,
          isExpanded: true,
          items: [
            DropdownMenuItem(child: Text(t.noWarehouse)),
            for (final w in list)
              DropdownMenuItem(
                value: w,
                child: Text(w.name, overflow: TextOverflow.ellipsis),
              ),
          ],
          onChanged: (w) => setState(() {
            choose(w);
            _reset();
          }),
        ),
      ),
    );
  }

  Widget _countryField(String label, String keyName, String value, ValueChanged<String> onChanged) {
    final language = ref.watch(appLanguageProvider);
    final list = [...widget.config.countries]..sort((a, b) => a.name(language).compareTo(b.name(language)));
    return KField(
      label: label,
      child: DropdownButtonFormField<String>(
        key: Key(keyName),
        initialValue: value,
        isExpanded: true,
        items: [
          for (final c in list)
            DropdownMenuItem(
              value: c.code,
              child: Text(c.name(language), overflow: TextOverflow.ellipsis),
            ),
        ],
        onChanged: (v) {
          if (v == null) return;
          onChanged(v);
          setState(_reset);
        },
      ),
    );
  }

  Widget _text(String label, String name, TextEditingController c, {TextInputType? keyboard, bool ltr = false, int maxLength = 80}) =>
      KField(
        label: label,
        child: TextField(
          key: Key('ship.$name'),
          controller: c,
          keyboardType: keyboard,
          textDirection: ltr ? TextDirection.ltr : null,
          inputFormatters: [LengthLimitingTextInputFormatter(maxLength)],
          autocorrect: false,
          decoration: InputDecoration(errorText: _fieldErrors[name], errorMaxLines: 3),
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

  Widget _legend(String text) => Padding(
    padding: const EdgeInsetsDirectional.only(top: AppSpacing.sm, bottom: AppSpacing.sm),
    child: Text(text, style: KinanType.of(context).display(size: 17, weight: FontWeight.w700)),
  );

  @override
  Widget build(BuildContext context) {
    final t = ShipLocalizations.of(context);
    final type = KinanType.of(context);
    final k = context.k;
    const decimal = TextInputType.numberWithOptions(decimal: true);
    final result = _result;
    final stored = widget.stored;
    return ListView(
      key: const Key('ship.list'),
      padding: const EdgeInsetsDirectional.all(AppSpacing.page),
      children: [
        if (widget.config.demo) ...[
          Container(
            key: const Key('ship.demo'),
            padding: const EdgeInsetsDirectional.symmetric(horizontal: 14, vertical: 10),
            decoration: BoxDecoration(color: Color.alphaBlend(k.marigold.withValues(alpha: .18), k.surface), borderRadius: AppRadius.md),
            child: Text(t.demoNotice, style: type.body(size: 14)),
          ),
          const SizedBox(height: AppSpacing.lg),
        ],
        if (widget.top != null) ...[widget.top!, const SizedBox(height: AppSpacing.lg)],
        KBand(title: t.sendParcel, subtitle: t.termsShort, art: KArt.van),
        const SizedBox(height: AppSpacing.lg),
        KPanel(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (stored != null) ...[
                _legend(t.storedParcel),
                Text(
                  stored.label,
                  key: const Key('ship.stored'),
                  style: type.body(weight: FontWeight.w600),
                ),
                const SizedBox(height: AppSpacing.sm),
                KNextStep(child: Text(t.storedNote, style: type.body(size: 13))),
                const SizedBox(height: AppSpacing.sm),
                Align(
                  alignment: AlignmentDirectional.centerStart,
                  child: KButton(
                    key: const Key('ship.stored.clear'),
                    label: t.storedOther,
                    small: true,
                    variant: KButtonVariant.ghost,
                    onPressed: widget.onClearStored,
                  ),
                ),
              ] else ...[
                _legend(t.from),
                _warehouseField('from', _sendingWarehouse, (w) {
                  _fromWarehouse = w;
                  if (w != null) _fromCountry = w.country;
                  _fromCity.text = w?.city ?? '';
                  _fromPostcode.text = w?.postalCode ?? '';
                }),
                _countryField(t.country, 'ship.from.country', _fromCountry, (v) => _fromCountry = v),
                const SizedBox(height: AppSpacing.md),
                _two(
                  _text(t.city, 'from.city', _fromCity),
                  _text(t.postcodeOptional, 'from.postal_code', _fromPostcode, ltr: true, maxLength: 16),
                ),
                const SizedBox(height: AppSpacing.md),
                Align(
                  alignment: AlignmentDirectional.centerStart,
                  child: KButton(key: const Key('ship.swap'), label: t.swap, small: true, variant: KButtonVariant.ghost, onPressed: _swap),
                ),
              ],
              const SizedBox(height: AppSpacing.md),
              _legend(t.to),
              _warehouseField('to', _receivingWarehouse, (w) {
                _toWarehouse = w;
                if (w != null) _toCountry = w.country;
                _toCity.text = w?.city ?? '';
                _toPostcode.text = w?.postalCode ?? '';
              }),
              _countryField(t.country, 'ship.to.country', _toCountry, (v) => _toCountry = v),
              const SizedBox(height: AppSpacing.md),
              _two(_text(t.city, 'to.city', _toCity), _text(t.postcodeOptional, 'to.postal_code', _toPostcode, ltr: true, maxLength: 16)),
              if (stored == null)
                for (final (i, p) in _parcels.indexed) ...[
                  const SizedBox(height: AppSpacing.lg),
                  _legend(t.parcelN(i + 1)),
                  _two(
                    _text(t.weightKg, 'parcels.$i.weight_kg', p.weight, keyboard: decimal, ltr: true, maxLength: 8),
                    _text(t.lengthCm, 'parcels.$i.length_cm', p.length, keyboard: decimal, ltr: true, maxLength: 8),
                  ),
                  const SizedBox(height: AppSpacing.md),
                  _two(
                    _text(t.widthCm, 'parcels.$i.width_cm', p.width, keyboard: decimal, ltr: true, maxLength: 8),
                    _text(t.heightCm, 'parcels.$i.height_cm', p.height, keyboard: decimal, ltr: true, maxLength: 8),
                  ),
                  if (_parcels.length > 1)
                    Align(
                      alignment: AlignmentDirectional.centerStart,
                      child: KButton(
                        key: Key('ship.remove.$i'),
                        label: t.removeParcel,
                        small: true,
                        variant: KButtonVariant.ghost,
                        onPressed: () => _removeParcel(i),
                      ),
                    ),
                ],
              if (stored == null && _parcels.length < widget.config.maxParcels) ...[
                const SizedBox(height: AppSpacing.md),
                Align(
                  alignment: AlignmentDirectional.centerStart,
                  child: KButton(
                    key: const Key('ship.add'),
                    label: t.addParcel,
                    small: true,
                    variant: KButtonVariant.ghost,
                    onPressed: _addParcel,
                  ),
                ),
              ],
              const SizedBox(height: AppSpacing.lg),
              _legend(t.whatInside),
              _text(t.goodsDescription, 'goods.description', _goodsDescription, maxLength: 100),
              const SizedBox(height: AppSpacing.md),
              _two(
                _text(t.goodsValue, 'goods.value', _goodsValue, keyboard: decimal, ltr: true, maxLength: 10),
                _text(t.goodsItems, 'goods.items', _goodsItems, keyboard: TextInputType.number, ltr: true, maxLength: 2),
              ),
              const SizedBox(height: AppSpacing.sm),
              Text(t.customsNote, style: type.body(size: 13, color: k.muted)),
              if (_formError != null) ...[const SizedBox(height: AppSpacing.md), KErrorText(_formError!, key: const Key('ship.formError'))],
              const SizedBox(height: AppSpacing.lg),
              KButton(key: const Key('ship.compare'), label: t.compare, block: true, busy: _busy, onPressed: _busy ? null : _compare),
            ],
          ),
        ),
        const SizedBox(height: AppSpacing.xl),
        Text(t.offersTitle, key: _resultsKey, style: type.h2),
        const SizedBox(height: AppSpacing.sm),
        // Before the first comparison and when nobody carries it: one object above the words that explain it.
        if (!_busy && (result == null || result.options.isEmpty)) Center(child: KObject(result == null ? KArt.scale : KArt.search)),
        Text(
          _busy
              ? t.comparing
              : result == null
              ? t.fillIn
              : result.options.isEmpty
              ? t.noOffers
              : t.offersCount(result.options.length, _kg(result.chargeableKg)),
          key: const Key('ship.status'),
          textAlign: !_busy && (result == null || result.options.isEmpty) ? TextAlign.center : null,
          style: type.body(size: 14, color: k.muted),
        ),
        if (result != null && result.options.isNotEmpty) ...[
          if (result.options.length > 1) ...[
            const SizedBox(height: AppSpacing.md),
            KSegmented<OfferSort>(
              key: const Key('ship.sort'),
              values: const [OfferSort.price, OfferSort.speed],
              labels: [t.lowestPrice, t.fastest],
              selected: _sort,
              onChanged: (v) => setState(() => _sort = v),
            ),
          ],
          const SizedBox(height: AppSpacing.md),
          KNextStep(child: Text(t.termsAll, style: type.body(size: 13))),
          if (result.options.any((o) => o.dutiesEstimated)) ...[
            const SizedBox(height: AppSpacing.sm),
            Text(t.dutiesEstimated, style: type.body(size: 13, color: k.muted)),
          ],
          for (final o in result.sorted(_sort)) ...[
            const SizedBox(height: AppSpacing.md),
            OfferCard(
              offer: o,
              result: result,
              chosen: o.id == _chosen,
              fromStorage: stored != null,
              onChoose: () => setState(() => _chosen = o.id),
              onBook: () => widget.onBook(context, result, o, stored == null ? _from : null, _to),
            ),
          ],
        ],
        const ShipFooter(),
      ],
    );
  }
}
