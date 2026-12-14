// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/theme/app_theme.dart';
import '../../../core/ui/kinan_ui.dart';
import '../../../l10n/app_localizations.dart';
import '../../catalog/catalog_module.dart';
import '../../catalog/domain/product.dart';
import '../domain/account_profile.dart';

/// Add or edit one delivery address (the website's `addressDialog`). Returns the address, or null when cancelled.
Future<SavedAddress?> showAddressSheet(BuildContext context, {SavedAddress? initial}) => showModalBottomSheet<SavedAddress>(
  context: context,
  isScrollControlled: true,
  useSafeArea: true,
  showDragHandle: true,
  builder: (_) => _AddressForm(initial: initial),
);

class _AddressForm extends ConsumerStatefulWidget {
  const _AddressForm({this.initial});
  final SavedAddress? initial;

  @override
  ConsumerState<_AddressForm> createState() => _AddressFormState();
}

class _AddressFormState extends ConsumerState<_AddressForm> {
  final _form = GlobalKey<FormState>();
  late final a = widget.initial;
  late final _label = TextEditingController(text: a?.label);
  late final _name = TextEditingController(text: a?.name);
  late final _phone = TextEditingController(text: a?.phone);
  late final _line1 = TextEditingController(text: a?.line1);
  late final _line2 = TextEditingController(text: a?.line2);
  late final _city = TextEditingController(text: a?.city);
  late final _state = TextEditingController(text: a?.state);
  late final _postcode = TextEditingController(text: a?.postalCode);
  late String? _country = a?.countryCode ?? ref.read(deviceCountryProvider);

  @override
  void dispose() {
    for (final c in [_label, _name, _phone, _line1, _line2, _city, _state, _postcode]) {
      c.dispose();
    }
    super.dispose();
  }

  void _submit() {
    if (!_form.currentState!.validate()) return;
    Navigator.of(context).pop(
      SavedAddress(
        id: a?.id,
        label: _label.text,
        name: _name.text,
        phone: _phone.text,
        countryCode: _country ?? '',
        city: _city.text,
        line1: _line1.text,
        line2: _line2.text,
        postalCode: _postcode.text,
        state: _state.text,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final type = KinanType.of(context);
    final lang = Localizations.localeOf(context).languageCode;
    final countries = ref.watch(storeConfigProvider).value?.countries ?? const <Country>[];
    String? need(String? v) => (v ?? '').trim().isEmpty ? t.fieldRequired : null;
    Widget field(
      String label,
      TextEditingController c, {
      String? Function(String?)? validator,
      List<String>? hints,
      TextInputType? kb,
      bool ltr = false,
      Key? key,
      String? hint,
    }) => KField(
      label: label,
      child: TextFormField(
        key: key,
        controller: c,
        validator: validator,
        autofillHints: hints,
        keyboardType: kb,
        textDirection: ltr ? TextDirection.ltr : null,
        textInputAction: TextInputAction.next,
        decoration: InputDecoration(hintText: hint),
      ),
    );
    return Padding(
      padding: EdgeInsetsDirectional.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
      child: SingleChildScrollView(
        padding: const EdgeInsetsDirectional.fromSTEB(AppSpacing.page, 0, AppSpacing.page, 24),
        child: Form(
          key: _form,
          child: AutofillGroup(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              spacing: 12,
              children: [
                Text(a == null ? t.acAddAddress.replaceFirst('+ ', '') : t.acEditAddress, style: type.h2),
                field(t.acAddressLabel, _label, hint: t.acAddressLabelHint),
                field(t.fieldName, _name, validator: need, hints: const [AutofillHints.name], key: const Key('address.name')),
                field(
                  t.fieldPhone,
                  _phone,
                  validator: need,
                  hints: const [AutofillHints.telephoneNumber],
                  kb: TextInputType.phone,
                  ltr: true,
                  key: const Key('address.phone'),
                ),
                KField(
                  label: t.fieldCountry,
                  child: DropdownButtonFormField<String>(
                    key: const Key('address.country'),
                    initialValue: countries.any((c) => c.code == _country) ? _country : null,
                    isExpanded: true,
                    items: [for (final c in countries) DropdownMenuItem(value: c.code, child: Text('${c.flag} ${c.nameFor(lang)}'))],
                    validator: (v) => v == null ? t.fieldRequired : null,
                    onChanged: (v) => setState(() => _country = v),
                  ),
                ),
                field(t.acLine1, _line1, validator: need, hints: const [AutofillHints.streetAddressLine1], key: const Key('address.line1')),
                field(t.acLine2, _line2, hints: const [AutofillHints.streetAddressLine2]),
                field(t.fieldCity, _city, validator: need, hints: const [AutofillHints.addressCity], key: const Key('address.city')),
                field(t.acState, _state, hints: const [AutofillHints.addressState]),
                field(t.acPostcode, _postcode, hints: const [AutofillHints.postalCode]),
                KButton(key: const Key('address.save'), label: t.acSaveAddress, block: true, onPressed: _submit),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
