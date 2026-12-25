// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:image/image.dart' as img;
import 'package:image_picker_platform_interface/image_picker_platform_interface.dart';
import 'package:material_ui/material_ui.dart';
import 'package:kinan_shop/app.dart';

import '../../support/fake_http.dart';
import '../../support/test_app.dart';

/// Stands in for the system camera app / photo picker: records which source was asked for.
class _FakePicker extends ImagePickerPlatform {
  _FakePicker({this.error});
  final PlatformException? error;
  final sources = <ImageSource>[];
  final photo = XFile.fromData(Uint8List.fromList(img.encodePng(img.Image(width: 8, height: 8))), name: 'photo.png', mimeType: 'image/png');

  @override
  Future<XFile?> getImageFromSource({required ImageSource source, ImagePickerOptions options = const ImagePickerOptions()}) async {
    sources.add(source);
    if (error != null) throw error!;
    return photo;
  }
}

void main() {
  late ImagePickerPlatform original;
  setUp(() => original = ImagePickerPlatform.instance);
  tearDown(() => ImagePickerPlatform.instance = original);

  Future<TestApp> start(WidgetTester tester, {bool aiConsent = true}) async {
    final app = TestApp((o, _) {
      final route = '${o.method} ${o.uri.path}';
      if (route == 'POST /api/search/image') return json(200, {'query': 'Lamp'});
      if (route == 'POST /api/search/image/products') {
        return json(200, {
          'items': [
            {'title': 'Camera lamp', 'ref': 'x', 'price_status': 'pending'},
          ],
        });
      }
      if (route == 'POST /api/search/image/quotes') {
        return json(200, {
          'quotes': [
            {'ref': 'x', 'price': 7.5, 'currency': 'GBP'},
          ],
        });
      }
      if (route == 'GET /api/catalog') return json(200, {'total': 0, 'items': <Object>[]});
      return json(200, {'items': <Object>[]});
    }, aiConsent: aiConsent);
    addTearDown(app.dispose);
    await tester.pumpWidget(UncontrolledProviderScope(container: app.container, child: const KinanApp()));
    await tester.pumpAndSettle();
    return app;
  }

  /// The photo is encoded in a background isolate: let real time pass until the results page settles.
  Future<void> settle(WidgetTester tester, Finder until) async {
    for (var i = 0; i < 50 && until.evaluate().isEmpty; i++) {
      await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 40)));
      await tester.pump(const Duration(milliseconds: 50));
    }
    await tester.pumpAndSettle();
  }

  testWidgets('the camera and the gallery open only after agreeing that photos go to AI services', (tester) async {
    await start(tester, aiConsent: false);
    await tester.tap(find.byKey(const Key('search.photo')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('photo.camera')), findsNothing);
    await tester.tap(find.byKey(const Key('ai.consent.cancel')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('photo.camera')), findsNothing);
    await tester.tap(find.byKey(const Key('search.photo')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('ai.consent.agree')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('photo.camera')), findsOneWidget);
  });

  for (final (key, source) in [('photo.camera', ImageSource.camera), ('photo.gallery', ImageSource.gallery)]) {
    testWidgets('search by photo with $source sends the photo to camera search', (tester) async {
      final picker = _FakePicker();
      ImagePickerPlatform.instance = picker;
      final app = await start(tester);

      await tester.tap(find.byKey(const Key('search.photo')));
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('photo.camera')), findsOneWidget);
      expect(find.byKey(const Key('photo.gallery')), findsOneWidget);

      await tester.tap(find.byKey(Key(key)));
      await settle(tester, find.text('Camera lamp'));

      expect(picker.sources, [source]);
      expect(find.text('Camera lamp'), findsOneWidget);
      final recognized = app.adapter.to('/api/search/image').single.data as Map<String, dynamic>;
      expect(recognized['image'], startsWith('data:image/jpeg;base64,'));
      final products = app.adapter.to('/api/search/image/products').single.data as Map<String, dynamic>;
      expect(products['search_image'], startsWith('data:image/jpeg;base64,'));
    });
  }

  testWidgets('a device without a camera gets a message and no search', (tester) async {
    final picker = _FakePicker(error: PlatformException(code: 'no_available_camera'));
    ImagePickerPlatform.instance = picker;
    final app = await start(tester);

    await tester.tap(find.byKey(const Key('search.photo')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('photo.camera')));
    await tester.pump();

    expect(picker.sources, [ImageSource.camera]);
    expect(find.textContaining('camera is not available'), findsOneWidget);
    expect(app.adapter.to('/api/search/image'), isEmpty);
    await tester.pumpAndSettle(const Duration(seconds: 5));
  });

  testWidgets('closing the choice sheet does nothing', (tester) async {
    final picker = _FakePicker();
    ImagePickerPlatform.instance = picker;
    final app = await start(tester);

    await tester.tap(find.byKey(const Key('search.photo')));
    await tester.pumpAndSettle();
    await tester.tapAt(const Offset(10, 10));
    await tester.pumpAndSettle();

    expect(picker.sources, isEmpty);
    expect(app.adapter.to('/api/search/image'), isEmpty);
  });
}
