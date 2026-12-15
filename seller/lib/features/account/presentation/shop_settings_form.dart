// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:kinan_core/core/ui/widgets.dart';
import 'package:kinan_core/l10n/app_localizations.dart';
import 'package:material_ui/material_ui.dart';

import '../../../l10n/seller_localizations.dart';
import '../../../l10n/server_labels.dart';
import '../../auth/domain/seller_account.dart';
import '../../auth/seller_auth_module.dart';

/// Website `settings()` → "Shop settings": name, description, return policy and default markup
/// (`PATCH /api/seller/me`). Logo, cover and shop sections need image upload and stay on the website for now.
class ShopSettingsForm extends ConsumerStatefulWidget {
  const ShopSettingsForm({super.key, required this.shop});
  final SellerShop shop;

  @override
  ConsumerState<ShopSettingsForm> createState() => _ShopSettingsFormState();
}

class _ShopSettingsFormState extends ConsumerState<ShopSettingsForm> {
  final _form = GlobalKey<FormState>();
  late final _name = TextEditingController(text: widget.shop.name);
  late final _description = TextEditingController(text: widget.shop.description);
  late final _returns = TextEditingController(text: widget.shop.returnPolicy);
  late final _markup = TextEditingController(text: _plain(widget.shop.defaultMarkupPct));
  bool _busy = false;
  String? _error;

  static String _plain(num n) => n == n.roundToDouble() ? n.toInt().toString() : n.toString();

  @override
  void dispose() {
    for (final c in [_name, _description, _returns, _markup]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _save() async {
    if (!_form.currentState!.validate()) return;
    final t = SellerLocalizations.of(context);
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await ref
          .read(sellerAuthRepositoryProvider)
          .updateShop(
            ShopSettings(
              shopName: _name.text,
              description: _description.text,
              returnPolicy: _returns.text,
              defaultMarkupPct: num.parse(_markup.text.trim()),
            ),
          );
      if (mounted) ref.invalidate(sellerShopProvider);
      if (mounted) showKToast(context, t.settingsSaved);
    } catch (e) {
      if (mounted) setState(() => _error = errorText(AppLocalizations.of(context), e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = SellerLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final s = widget.shop;
    final pct = s.profitCommissionPct ?? 20;
    return Form(
      key: _form,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: AppSpacing.md,
        children: [
          KField(
            label: t.shopName,
            child: TextFormField(
              key: const Key('settings.name'),
              controller: _name,
              maxLength: 80,
              validator: (v) => (v ?? '').trim().isEmpty ? t.shopNameRequired : null,
            ),
          ),
          KField(
            label: t.shopDescription,
            child: TextFormField(
              key: const Key('settings.description'),
              controller: _description,
              maxLength: 600,
              minLines: 3,
              maxLines: 6,
              decoration: InputDecoration(hintText: t.shopDescriptionHint),
            ),
          ),
          KField(
            label: t.returnPolicy,
            child: TextFormField(key: const Key('settings.returns'), controller: _returns, maxLength: 1500, minLines: 4, maxLines: 8),
          ),
          Text(t.returnPolicyNote, style: type.body(size: 13, color: k.muted)),
          KField(
            label: t.defaultMarkup,
            child: TextFormField(
              key: const Key('settings.markup'),
              controller: _markup,
              keyboardType: const TextInputType.numberWithOptions(decimal: true),
              validator: (v) {
                final n = num.tryParse((v ?? '').trim());
                return n == null || !n.isFinite || n < 0 || n > 500 ? t.markupInvalid : null;
              },
            ),
          ),
          Text(t.shopMediaOnWeb, style: type.body(size: 13, color: k.muted)),
          if (_error != null) KErrorText(_error!),
          KButton(key: const Key('settings.save'), label: t.save, busy: _busy, onPressed: _busy ? null : _save),
          Text(
            t.commissionLine(_plain(pct), _plain(s.commissionPct ?? 0), serverLabel(t, s.statusLabel)),
            style: type.body(size: 13, color: k.muted),
          ),
        ],
      ),
    );
  }
}
