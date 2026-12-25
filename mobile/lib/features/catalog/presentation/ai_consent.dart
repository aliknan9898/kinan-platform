// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/preferences/app_preferences.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/theme/app_theme.dart';
import '../../../core/ui/kinan_ui.dart';
import '../../../core/ui/site_links.dart';
import '../../../l10n/app_localizations.dart';

/// Says which AI companies receive the customer's messages and photos and asks once, before the first is sent
/// (App Store 5.1.2(i)). False when the customer did not agree: then nothing may be sent.
Future<bool> ensureAiConsent(BuildContext context, WidgetRef ref) async {
  if (ref.read(aiConsentProvider)) return true;
  final t = AppLocalizations.of(context);
  final consent = ref.read(aiConsentProvider.notifier);
  final openSite = ref.read(openSitePageProvider);
  final agreed = await showDialog<bool>(
    context: context,
    builder: (c) => AlertDialog(
      key: const Key('ai.consent'),
      scrollable: true,
      title: Text(t.aiConsentTitle),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(t.aiConsentBody),
          const SizedBox(height: AppSpacing.md),
          KButton(
            key: const Key('ai.consent.privacy'),
            label: t.aiConsentPrivacy,
            variant: KButtonVariant.quiet,
            onPressed: () => openSite('/privacy'),
          ),
          const SizedBox(height: AppSpacing.md),
          KButton(key: const Key('ai.consent.agree'), label: t.aiConsentAgree, block: true, onPressed: () => Navigator.pop(c, true)),
          const SizedBox(height: AppSpacing.sm),
          KButton(
            key: const Key('ai.consent.cancel'),
            label: t.acCancel,
            variant: KButtonVariant.ghost,
            block: true,
            onPressed: () => Navigator.pop(c, false),
          ),
        ],
      ),
    ),
  );
  if (agreed ?? false) consent.agree();
  return agreed ?? false;
}
