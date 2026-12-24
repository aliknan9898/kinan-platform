// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:convert';
import 'dart:io';
import 'dart:ui' as ui;
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_core/core/launch/launch_motion.dart';
import 'package:kinan_core/core/storage/token_store.dart';
import 'package:kinan_seller/app.dart';
import 'package:material_ui/material_ui.dart';

import '../support/backend.dart';
import '../support/seller_test_app.dart';

void main() {
  testWidgets('frames', (tester) async {
    tester.view.physicalSize = const Size(390, 844); tester.view.devicePixelRatio = 1;
    await tester.runAsync(() async { for (final (fam, file) in [('Bricolage Grotesque', 'bricolage-700'), ('IBM Plex Sans Arabic', 'plexar-bold')]) { final x = [for (final d in ['assets/fonts', '../mobile/assets/fonts']) File('$d/$file.ttf')].where((e) => e.existsSync()).firstOrNull; if (x == null) continue; final l = FontLoader(fam)..addFont(Future.value(ByteData.sublistView(x.readAsBytesSync()))); await l.load(); } });
    final app = SellerTestApp(backend(), session: const AuthTokens(accessToken: 'fixture'), language: 'ar'); final key = GlobalKey();
    await tester.pumpWidget(RepaintBoundary(key: key, child: UncontrolledProviderScope(container: app.container, child: ProviderScope(overrides: [launchMotionProvider.overrideWithValue(LaunchMotion.full)], child: const SellerApp()))));
    await tester.runAsync(() async { await precacheImage(const AssetImage('assets/images/icon-seller.png'), key.currentContext!); });
    const at = [0, 10, 18, 28, 38, 48, 58, 66, 105, 118, 126, 132, 145, 190];
    for (var i = 0; i <= 190; i++) {
      if (at.contains(i)) { await tester.runAsync(() async { final b = key.currentContext!.findRenderObject()! as RenderRepaintBoundary; final im = await b.toImage(pixelRatio: .5);
        final d = base64Encode((await im.toByteData(format: ui.ImageByteFormat.png))!.buffer.asUint8List());
        for (var j = 0; j < d.length; j += 3000) { print('FRM seller $i ${j ~/ 3000} ${d.substring(j, j + 3000 > d.length ? d.length : j + 3000)}'); } }); }
      await tester.pump(const Duration(milliseconds: 20));
    }
    tester.view.reset();
  });
}
