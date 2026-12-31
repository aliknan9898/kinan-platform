// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/preferences/app_preferences.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:kinan_device/site_links.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/ship_format.dart';
import '../../../core/ship_terms_box.dart';
import '../../../l10n/server_text.dart';
import '../../../l10n/ship_localizations.dart';
import '../domain/shipment.dart';

/// `.offer` in public/assets/ship.js: carrier, service, total, the shipping / duties split on customs routes, days,
/// the offer's own shipping terms, lowest / fastest / best value pills, then "Choose this offer"; the chosen one also gets "Book this offer".
class OfferCard extends ConsumerWidget {
  const OfferCard({
    super.key,
    required this.offer,
    required this.result,
    required this.chosen,
    required this.onChoose,
    required this.onBook,
    this.fromStorage = false,
  });
  final Offer offer;
  final QuoteResult result;
  final bool chosen;
  final VoidCallback onChoose;
  final VoidCallback onBook;

  /// Our warehouse sends the parcel, so nobody collects it from the customer.
  final bool fromStorage;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = ShipLocalizations.of(context);
    final type = KinanType.of(context);
    final k = context.k;
    final language = ref.watch(appLanguageProvider);
    String money(int minor) => shipMoney(minor, result.currency);
    return Container(
      key: Key('offer.${offer.id}'),
      padding: const EdgeInsetsDirectional.all(AppSpacing.panel),
      decoration: BoxDecoration(
        color: k.surface,
        borderRadius: AppRadius.lg,
        boxShadow: k.raised,
        border: Border.all(color: chosen ? k.jadeText : k.line, width: chosen ? 2 : 1),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(serverText(offer.carrier, language), style: type.display(size: 17, weight: FontWeight.w600)),
                    if (offer.service.isNotEmpty) Text(serverText(offer.service, language), style: type.body(size: 13, color: k.muted)),
                  ],
                ),
              ),
              const SizedBox(width: AppSpacing.md),
              Text(
                money(offer.priceMinor),
                textDirection: TextDirection.ltr,
                style: type.display(size: 20, weight: FontWeight.w700),
              ),
            ],
          ),
          if (result.customsExpected) ...[
            const SizedBox(height: AppSpacing.sm),
            Text.rich(
              TextSpan(
                children: [
                  TextSpan(text: '${t.shipping} '),
                  TextSpan(text: '\u2066${money(offer.shippingMinor)}\u2069'),
                  TextSpan(text: ' · ${t.dutiesTaxes} '),
                  TextSpan(
                    text: offer.terms.dutiesCovered
                        ? '\u2066${money(offer.dutiesTaxesMinor)}\u2069'
                        : offer.terms.confirmed
                        ? t.notIncluded
                        : t.notConfirmed,
                  ),
                ],
              ),
              style: type.body(size: 13),
            ),
          ],
          const SizedBox(height: AppSpacing.sm),
          Text(shipDays(t, offer.daysMin, offer.daysMax), style: type.body(weight: FontWeight.w600)),
          Text(
            fromStorage
                ? t.storedHandover
                : offer.dropoff
                ? t.dropOff
                : offer.doorToDoor
                ? t.doorToDoor
                : t.collectionNotConfirmed,
            style: type.body(size: 13, color: k.muted),
          ),
          const SizedBox(height: AppSpacing.sm),
          ShipTermsBox(offer.terms, key: Key('offer.${offer.id}.terms'), language: language),
          const SizedBox(height: AppSpacing.sm),
          Wrap(
            spacing: AppSpacing.sm,
            runSpacing: AppSpacing.xs,
            children: [
              if (offer.cheapest) KPill(t.lowestPrice, tone: PillTone.ok),
              if (offer.fastest) KPill(t.fastest),
              if (offer.bestValue) KPill(t.bestValue, tone: PillTone.ok),
            ],
          ),
          const SizedBox(height: AppSpacing.md),
          KButton(
            key: Key('offer.${offer.id}.choose'),
            label: !offer.bookable
                ? t.cannotBookYet
                : offer.customsForm
                ? t.bookOnWebsite
                : chosen
                ? t.chosen
                : t.chooseOffer,
            variant: chosen ? KButtonVariant.primary : KButtonVariant.ghost,
            block: true,
            // Customs offers are booked on the website, which has the customs form
            onPressed: offer.canChoose
                ? onChoose
                : offer.bookable && offer.customsForm
                ? () => ref.read(openSitePageProvider)('/ship')
                : null,
          ),
          if (chosen && offer.canChoose) ...[
            const SizedBox(height: AppSpacing.sm),
            KButton(key: Key('offer.${offer.id}.book'), label: t.bookTitle, block: true, onPressed: onBook),
          ],
        ],
      ),
    );
  }
}
