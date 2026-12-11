// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'data/rma_media_picker.dart';
import 'domain/rma_media.dart';

final rmaMediaPickerProvider = Provider<RmaMediaPicker>((ref) => SystemRmaMediaPicker());
