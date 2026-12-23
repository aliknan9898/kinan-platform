// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/ui/widgets.dart';
import 'package:kinan_core/l10n/app_localizations.dart';

import '../l10n/server_text.dart';

/// Customer-facing text for an error, in the app's language: the server's message (translated like the website does)
/// or the shared localized fallback (no connection / something went wrong).
String reelsErrorText(AppLocalizations shared, String language, Object? error) => serverText(errorText(shared, error), language);

/// Same, for a sign-in that ended in the browser: [error] is then the server's own message, or empty.
String signInErrorText(AppLocalizations shared, String language, Object error) => switch (error) {
  '' => shared.errorGeneric,
  final String message => serverText(message, language),
  _ => reelsErrorText(shared, language, error),
};
