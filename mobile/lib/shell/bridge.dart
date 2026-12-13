import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:flutter_inappwebview/flutter_inappwebview.dart' show CookieManager, WebUri;

import 'package:flutter/services.dart';
import 'package:in_app_review/in_app_review.dart';
import 'package:package_info_plus/package_info_plus.dart';
import 'package:share_plus/share_plus.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:uuid/uuid.dart';

import '../core/push/push_config.dart';
import '../core/push/push_messaging.dart';
import '../features/cart_checkout/data/stripe_payment_sheet_gateway.dart';
import '../features/cart_checkout/domain/payment.dart';
import 'policy.dart';

Future<bool> launchOutside(Uri uri) async {
  if (!external(uri)) return false;
  try {
    return await launchUrl(uri, mode: LaunchMode.externalApplication);
  } catch (_) {
    return false;
  }
}

class Bridge {
  Bridge(this.base, this.info, this.flavor, this.messaging);
  final Uri base;
  final PackageInfo info;
  final String flavor;
  final Future<PushMessaging?> messaging;
  final platform = devicePlatformName();
  final _nonce = const Uuid().v4();
  bool paying = false;

  // Stable WebView callbacks lack frame metadata. Only the trusted top
  // document receives this per-WebView capability, held in a closure.
  String get script =>
      """
 (() => {
 if(window!==window.top || location.origin!==${jsonEncode(base.origin)})return;
 const loaded=new Promise(resolve=>{
 if(window.flutter_inappwebview?.callHandler)resolve();
 else window.addEventListener('flutterInAppWebViewPlatformReady',resolve,{once:true});
 });
 const call=async(name,args={})=>{
 await loaded;
 const result=await window.flutter_inappwebview.callHandler('kinan','$_nonce',name,args);
 if(result===null)throw new Error('Unavailable');
 return result;
 };
 document.addEventListener('click', event => {
   const link = event.target.closest?.('a[href]');
   if (!link) return;
   if (link.origin === location.origin && link.pathname.endsWith('.pdf')) {
     event.preventDefault();
     call('openExternal',{url:link.href}).catch(()=>location.assign(link.href));
   } else if (link.target === '_blank') {
     event.preventDefault();
     if (link.origin === location.origin) location.assign(link.href);
     else call('openExternal',{url:link.href}).catch(()=>{});
   }
 },true);
 // The Android WebView omits camera intents until CAMERA is granted.
 if ('$platform' === 'android') {
   const pending = new WeakSet();
   document.addEventListener('click', async event => {
     const input = event.target;
     if (!(input instanceof HTMLInputElement) || input.type !== 'file' ||
         !input.accept.includes('image/') || !input.hasAttribute('capture') || pending.has(input)) return;
     event.preventDefault();
     pending.add(input);
     try {
       await loaded;
       await window.flutter_inappwebview.callHandler('kinan','$_nonce','cameraPermission',{});
       if (input.isConnected) input.click();
     } finally { pending.delete(input); }
   }, true);
 }
 Object.defineProperty(window,'KinanNative',{value:Object.freeze({platform:'$platform',version:${jsonEncode(info.version)},call})});
 })();
 """;

  Future<Object?> handle(
    List<dynamic> input, {
    required Future<Uri?> Function() current,
    required Future<void> Function(String, Map<String, dynamic>) chrome,
    required Rect anchor,
  }) async {
    if (input.length != 3 || input.first != _nonce || input[1] is! String || input.last is! Map<String, dynamic>) return null;
    final name = input[1] as String;
    final args = input.last as Map<String, dynamic>;
    final camera = Platform.isAndroid && name == 'cameraPermission' && args.isEmpty;
    if (!camera && !validCall(name, args)) return null;
    final uri = await current();
    if (uri == null || !trusted(uri, base)) return null;
    try {
      if (camera) return await const MethodChannel('kinan/task').invokeMethod<bool>('camera');
      switch (name) {
        case 'ready':
        case 'themeChanged':
        case 'modal':
          await chrome(name, args);
        case 'appInfo':
          return {
            'version': info.version,
            'build': info.buildNumber,
            'platform': platform,
            'flavor': flavor,
            'pushAvailable': await messaging != null,
          };
        case 'pushRegister':
          final push = await messaging;
          final token = push != null && await push.requestPermission() ? await push.getToken() : null;
          return token == null ? {'denied': true} : {'token': token, 'platform': platform, 'provider': 'fcm'};
        case 'openExternal':
          final url = Uri.parse(args['url'] as String);
          if (trusted(url, base) && url.path.endsWith('.pdf')) {
            await sharePdf(url, anchor);
            return {'ok': true};
          }
          return {'ok': await launchOutside(url)};
        case 'share':
          final result = await SharePlus.instance.share(
            ShareParams(
              subject: args['title'] as String?,
              text: [args['text'], args['url']].whereType<String>().join('\n'),
              sharePositionOrigin: anchor,
            ),
          );
          return {'ok': result.status == ShareResultStatus.success};
        case 'haptic':
          await switch (args['kind']) {
            'light' => HapticFeedback.lightImpact(),
            'success' => HapticFeedback.mediumImpact(),
            _ => HapticFeedback.heavyImpact(),
          };
        case 'orderDelivered':
          final prefs = await SharedPreferences.getInstance();
          final count = (prefs.getInt('delivered') ?? 0) + 1;
          await prefs.setInt('delivered', count);
          final now = DateTime.now();
          if (shouldReview(count, now, DateTime.tryParse(prefs.getString('review') ?? '')) && await InAppReview.instance.isAvailable()) {
            await prefs.setString('review', now.toIso8601String());
            await InAppReview.instance.requestReview();
          }
        case 'pay':
          return await pay(args['client_secret'] as String);
      }
      return {'ok': true};
    } catch (_) {
      return name == 'pay' ? {'status': 'failed'} : null;
    }
  }

  // Keep the session inside the app. Never forward cookies to a redirect.
  Future<void> sharePdf(Uri url, Rect anchor) async {
    if (!trusted(url, base)) return;
    final client = HttpClient()..connectionTimeout = const Duration(seconds: 10);
    try {
      final request = await client.getUrl(url);
      request.followRedirects = false;
      final cookies = await CookieManager.instance().getCookies(url: WebUri.uri(url));
      for (final cookie in cookies) {
        request.cookies.add(Cookie(cookie.name, cookie.value.toString()));
      }
      final response = await request.close();
      if (response.statusCode != 200 || response.headers.contentType?.mimeType != 'application/pdf') throw const FormatException();
      final bytes = BytesBuilder(copy: false);
      await for (final chunk in response) {
        bytes.add(chunk);
        if (bytes.length > 20 * 1024 * 1024) throw const FormatException();
      }
      await SharePlus.instance.share(
        ShareParams(
          files: [XFile.fromData(bytes.takeBytes(), mimeType: 'application/pdf')],
          fileNameOverrides: ['KINAN.pdf'],
          sharePositionOrigin: anchor,
        ),
      );
    } finally {
      client.close(force: true);
    }
  }

  Future<Map<String, String>> pay(String secret) async {
    if (paying) return {'status': 'failed'};
    paying = true;
    final client = HttpClient()..connectionTimeout = const Duration(seconds: 10);
    try {
      final req = await client.getUrl(base.resolve('/api/config/public'));
      req.followRedirects = false;
      final res = await req.close();
      if (res.statusCode != 200) return {'status': 'failed'};
      final config = jsonDecode(await utf8.decoder.bind(res).join()) as Map<String, dynamic>;
      final key = config['stripe_publishable_key'] as String;
      final test = key.startsWith('pk_test_');
      if (!test && (flavor != 'prod' || !key.startsWith('pk_live_'))) return {'status': 'failed'};
      final result = await StripePaymentSheetGateway().present(
        PaymentSheetRequest(clientSecret: secret, publishableKey: key, testMode: test),
      );
      return {
        'status': switch (result.outcome) {
          PaymentSheetOutcome.completed => 'paid',
          PaymentSheetOutcome.cancelled => 'canceled',
          PaymentSheetOutcome.failed => 'failed',
        },
        if (result.message != null) 'error': result.message!,
      };
    } finally {
      client.close(force: true);
      paying = false;
    }
  }
}
