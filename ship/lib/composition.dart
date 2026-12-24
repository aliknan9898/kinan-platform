// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_account/sign_in_options.dart';
import 'package:kinan_apple/apple_sign_in.dart';
import 'package:kinan_core/core/storage/local_data_eraser.dart';

import 'features/access/access_module.dart';
import 'features/bookings/bookings_module.dart';

/// Cross-feature wiring: everything a feature keeps on the phone is erased on sign-out.
final shipOverrides = [
  appleBundleIdProvider.overrideWithValue('shop.kinan.ship'),
  customerAppProvider.overrideWithValue('ship'),
  featureErasersProvider.overrideWith((ref) => [CallbackEraser('ship_bookings', () => ref.read(savedBookingsStoreProvider).clear())]),
];
