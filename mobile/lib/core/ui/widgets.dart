// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import '../../l10n/app_localizations.dart';

import 'package:kinan_core/core/ui/widgets.dart' show localizedError;
export 'package:kinan_core/core/ui/widgets.dart' hide errorText;

String errorText(AppLocalizations t, Object? error) =>
    localizedError(t.errorNetwork, t.errorGeneric, error, language: t.localeName.split('_').first);
