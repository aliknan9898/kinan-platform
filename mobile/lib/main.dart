import 'dart:io';

import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:flutter_inappwebview/flutter_inappwebview.dart';
import 'package:flutter_native_splash/flutter_native_splash.dart';
import 'package:package_info_plus/package_info_plus.dart';

import 'app.dart';
import 'core/config/app_config.dart';
import 'core/push/push_config.dart';
import 'core/push/push_messaging.dart';
import 'shell/shop.dart';

Future<void> main() async {
  final binding = WidgetsFlutterBinding.ensureInitialized();
  FlutterNativeSplash.preserve(widgetsBinding: binding);
  try {
    final config = AppConfig.fromEnvironment();
    const url = String.fromEnvironment('WEB_BASE_URL');
    var base = Uri.parse(url.isEmpty ? config.apiBaseUri.origin : url);
    if (base.origin != config.apiBaseUri.origin || base.userInfo.isNotEmpty) throw AppConfigException('Invalid storefront origin');
    if (Platform.isIOS && base.host == '10.0.2.2') base = base.replace(host: 'localhost');
    if (Platform.isAndroid) await InAppWebViewController.setWebContentsDebuggingEnabled(!config.isProd);
    await SystemChrome.setEnabledSystemUIMode(SystemUiMode.edgeToEdge);
    runApp(KinanShellApp(base, config.flavor.name, await PackageInfo.fromPlatform(), initializeMessaging()));
  } on AppConfigException catch (e) {
    FlutterNativeSplash.remove();
    runApp(MisconfiguredApp(message: e.message));
  }
}

Future<PushMessaging?> initializeMessaging() async {
  try {
    return await FirebasePushMessaging.initialize(PushConfig.fromEnvironment(), platform: devicePlatformName());
  } catch (_) {
    return null;
  }
}
