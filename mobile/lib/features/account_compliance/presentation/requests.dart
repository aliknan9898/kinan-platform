// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:uuid/uuid.dart';

import '../../../core/theme/app_theme.dart';
import '../../../core/ui/widgets.dart';
import '../../../core/ui/shell_tab.dart';
import '../../../core/ui/kinan_ui.dart';
import '../../../l10n/app_localizations.dart';
import '../../auth/auth_module.dart';
import '../../cart_checkout/cart_module.dart';
import '../../catalog/catalog_module.dart';
import '../account_compliance_module.dart';
import '../domain/requests.dart';

class RequestScreen extends StatelessWidget {
  const RequestScreen({super.key});
  @override
  Widget build(BuildContext context) => const StorePage(child: SignInGate(child: _RequestPage()));
}

class _RequestPage extends StatelessWidget {
  const _RequestPage();
  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    return SingleChildScrollView(
      padding: const EdgeInsetsDirectional.all(AppSpacing.page),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: AppSpacing.md,
        children: [
          KBackLink(label: t.accountTitle, onTap: () => Navigator.maybePop(context)),
          Text(t.reqTitle, style: KinanType.of(context).h1),
          const RequestsBody(),
        ],
      ),
    );
  }
}

/// The request form and the customer's requests: on its own page, and in the folding section of the Account page.
class RequestsBody extends ConsumerStatefulWidget {
  const RequestsBody({super.key});
  @override
  ConsumerState<RequestsBody> createState() => _RequestsState();
}

class _RequestsState extends ConsumerState<RequestsBody> {
  final fields = List.generate(6, (i) => TextEditingController(text: i == 3 ? '1' : ''));
  final keys = <Object, String>{};
  bool busy = false;
  @override
  void dispose() {
    for (final f in fields) {
      f.dispose();
    }
    super.dispose();
  }

  Future<void> submit([String? id]) async {
    if (busy) return;
    final t = AppLocalizations.of(context);
    final repo = ref.read(requestsRepositoryProvider);
    String value(int i) => fields[i].text.trim();
    String key(Object op) => keys.putIfAbsent(op, () => const Uuid().v4());
    setState(() => busy = true);
    try {
      if (id != null) {
        final line = await repo.accept(id, key(id));
        if (!mounted) return;
        await ref.read(cartControllerProvider.notifier).add(line);
        if (!mounted) return;
        ref.invalidate(requestsProvider);
        ref.read(shellTabProvider.notifier).show(ShellTab.cart);
      } else {
        final qty = int.tryParse(value(3)) ?? 0;
        if (value(0).isEmpty || qty < 1 || qty > 999) {
          showKToast(context, t.fieldRequired);
          return;
        }
        final RequestDraft draft = (
          link: value(0),
          title: value(1),
          price: value(2),
          qty: qty,
          variant: value(4),
          note: value(5),
          country: ref.read(deviceCountryProvider),
        );
        await repo.create(draft, key(draft));
        if (!mounted) return;
        keys.remove(draft);
        for (final f in fields) {
          f.clear();
        }
        fields[3].text = '1';
        ref.invalidate(requestsProvider);
        showKToast(context, t.orderSent);
      }
    } catch (e) {
      if (mounted) showKToast(context, errorText(t, e));
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final labels = [t.reqLink, t.reqName, t.reqPrice, t.reqQty, t.reqVariant, t.reqNotes];
    final states = {'new': t.reqWait, 'quoted': t.reqReady, 'listed': t.reqListed, 'declined': t.reqDeclined, 'accepted': t.addedToCart};
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: AppSpacing.md,
      children: [
        KPanel(
          child: Column(
            children: [
              for (final (i, label) in labels.indexed)
                TextField(
                  key: Key('req.$i'),
                  enabled: !busy,
                  controller: fields[i],
                  keyboardType: i == 2 || i == 3 ? const TextInputType.numberWithOptions(decimal: true) : TextInputType.text,
                  maxLength: [2000, 200, 12, 3, 200, 1000][i],
                  decoration: InputDecoration(labelText: label),
                ),
              KButton(key: const Key('req.send'), label: t.orderSend, onPressed: busy ? null : () => submit()),
            ],
          ),
        ),
        Text(t.reqList, style: KinanType.of(context).h3),
        ref
            .watch(requestsProvider)
            .when(
              loading: () => const LinearProgressIndicator(),
              error: (e, _) => ErrorView(error: e, onRetry: () => ref.invalidate(requestsProvider)),
              data: (list) => Column(
                children: [
                  if (list.isEmpty) Text(t.reqEmpty),
                  for (final r in list)
                    KPanel(
                      child: Column(
                        children: [
                          Text(r.title),
                          Text(states[r.status] ?? r.status),
                          if (r.reply.isNotEmpty) Text(r.reply),
                          if (r.quote != null) PriceText(r.quote!),
                          if (r.status == 'quoted')
                            KButton(key: Key('accept.${r.id}'), label: t.reqBuy, onPressed: busy ? null : () => submit(r.id)),
                          if (r.status == 'listed' && r.listing != null)
                            KButton(label: t.photoDetails, onPressed: () => Navigator.push(context, CatalogRoutes.product(r.listing!))),
                        ],
                      ),
                    ),
                ],
              ),
            ),
      ],
    );
  }
}
