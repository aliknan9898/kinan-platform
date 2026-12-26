// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:material_ui/material_ui.dart';

import '../l10n/server_text.dart';
import '../l10n/ship_localizations.dart';
import 'ship_terms.dart';

/// `.termsbox` in public/assets/ship.js: the terms, what they mean, and what is included and not included.
class ShipTermsBox extends StatelessWidget {
  const ShipTermsBox(this.terms, {super.key, required this.language});
  final ShipTerms terms;
  final String language;

  @override
  Widget build(BuildContext context) {
    final t = ShipLocalizations.of(context);
    final type = KinanType.of(context);
    final k = context.k;
    final color = !terms.confirmed
        ? k.bad
        : terms.dutiesCovered
        ? k.ok
        : k.ink;
    final heading = type.body(size: 13, weight: FontWeight.w700, color: color);
    final small = type.body(size: 13);
    final frame = Border.all(color: k.line);
    String names(List<String> list) => list.map((e) => serverText(e, language)).join(' · ');
    return Container(
      padding: const EdgeInsetsDirectional.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(borderRadius: AppRadius.md, border: frame),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(serverText(terms.label, language), style: heading),
          if (terms.note.isNotEmpty) Text(serverText(terms.note, language), style: small),
          if (terms.included.isNotEmpty) Text('${t.included}: ${names(terms.included)}', style: small),
          if (terms.excluded.isNotEmpty) Text('${t.notIncluded}: ${names(terms.excluded)}', style: small),
        ],
      ),
    );
  }
}
