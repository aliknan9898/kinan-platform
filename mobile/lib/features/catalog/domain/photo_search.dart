// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import '../../../core/money/money.dart';

typedef PhotoResult = ({String title, String? image, String? id, String? ref, Money? price, String? description});

abstract interface class PhotoRepository {
  Future<List<PhotoResult>> search(String image, String? small);
  Future<PhotoResult> preview(String reference);
}
