// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:image/image.dart' as img;
import 'package:kinan_core/core/preferences/app_preferences.dart';
import 'package:kinan_warehouse/core/warehouse_format.dart';
import 'package:kinan_warehouse/features/operations/data/device_photo_source.dart';
import 'package:kinan_warehouse/features/operations/data/photo_encoder.dart';
import 'package:kinan_warehouse/features/operations/domain/photo_source.dart';
import 'package:kinan_warehouse/features/operations/presentation/scanner_screen.dart';
import 'package:kinan_warehouse/l10n/server_text.dart';

void main() {
  test('digits typed on an Arabic or Persian keyboard', () {
    expect(westernDigits('٠١٢٣٤٥٦٧٨٩'), '0123456789');
    expect(westernDigits('۱۲۳٫۵'), '123.5');
  });

  test('short carrier codes on the parcel are not tracking numbers', () {
    expect(usableCode(['A1', null, ' SF1234567 ']), 'SF1234567');
    expect(usableCode(['12345']), isNull);
  });

  test('server messages in Arabic, including the parcel count', () {
    expect(serverText('Store it: 3 more parcel(s) for this order to come', 'ar'), 'خزّنه: بقي 3 طرد لهذا الطلب');
    expect(serverText('Add at least one photo', 'en'), 'Add at least one photo');
    expect(serverText('Something new', 'ar'), 'Something new');
  });

  test('a photo becomes a JPEG of at most 1280 px without its location', () {
    final photo = img.Image(width: 2000, height: 1000)..exif.gpsIfd['GPSLatitudeRef'] = 'N';
    final url = encodePhotoSync(Uint8List.fromList(img.encodeJpg(photo)));
    expect(url, startsWith('data:image/jpeg;base64,'));
    final sent = img.decodeJpg(base64Decode(url.split(',')[1]))!;
    expect((sent.width, sent.height), (1280, 640));
    expect(sent.exif.gpsIfd.isEmpty, isTrue);
    expect(() => encodePhotoSync(Uint8List.fromList([1, 2, 3])), throwsA(isA<PhotoProblem>()));
  });

  test('the order a photo belongs to is erased on sign-out', () async {
    debugDefaultTargetPlatformOverride = TargetPlatform.android;
    addTearDown(() => debugDefaultTargetPlatformOverride = null);
    final prefs = MemoryPreferencesStore();
    await prefs.write(DevicePhotoSource.orderKey, 'mko_1');
    final source = DevicePhotoSource(prefs);
    expect(await source.recover('mko_2'), isEmpty, reason: 'another order never gets the photo');
    await source.forget();
    expect(prefs.values[DevicePhotoSource.orderKey], isNull);
  });
}
