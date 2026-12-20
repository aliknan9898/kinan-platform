// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/misc.dart';

/// Cross-feature wiring. KINAN Admin keeps nothing on the phone but the session token (secure storage) and display
/// preferences, both erased by the shared sign-out erasers; nothing to add yet.
final adminOverrides = <Override>[];
