import 'dart:async';
import 'dart:collection';
import 'dart:convert';
import 'dart:io';

import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:flutter_inappwebview/flutter_inappwebview.dart';
import 'package:flutter_native_splash/flutter_native_splash.dart';
import 'package:geolocator/geolocator.dart';
import 'package:package_info_plus/package_info_plus.dart';

import '../core/deep_link/app_link_source.dart';
import '../core/deep_link/app_route.dart';
import '../core/deep_link/deep_link_parser.dart';
import '../core/push/push_messaging.dart';
import 'bridge.dart';
import 'policy.dart';

class KinanShellApp extends StatelessWidget {
  const KinanShellApp(this.base, this.flavor, this.info, this.messaging, {super.key});
  final Uri base;
  final String flavor;
  final PackageInfo info;
  final Future<PushMessaging?> messaging;
  @override
  Widget build(BuildContext context) => MaterialApp(
    debugShowCheckedModeBanner: false,
    theme: ThemeData.light(),
    darkTheme: ThemeData.dark(),
    home: Storefront(Bridge(base, info, flavor, messaging)),
  );
}

class Storefront extends StatefulWidget {
  const Storefront(this.bridge, {super.key});
  final Bridge bridge;
  @override
  State<Storefront> createState() => _StorefrontState();
}

class _StorefrontState extends State<Storefront> with WidgetsBindingObserver {
  late final Bridge bridge = widget.bridge;
  Uri get base => bridge.base;
  InAppWebViewController? web;
  final subscriptions = <StreamSubscription<dynamic>>[];
  late final PullToRefreshController refresh;
  late final Timer timer;
  bool offline = false, dark = false, loaded = false;
  Uri? pending;
  bool fromPush = false;
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    timer = splashTimeout(FlutterNativeSplash.remove);
    refresh = PullToRefreshController(
      settings: PullToRefreshSettings(color: const Color(0xff036747)),
      onRefresh: retry,
    );
    subscriptions.add(PluginAppLinkSource().links.listen((u) => navigate(u, false)));
    subscriptions.add(
      Connectivity().onConnectivityChanged.listen((values) {
        final online = !values.contains(ConnectivityResult.none);
        unawaited(event('connectivity', {'online': online}));
        if (!online) {
          showOffline();
        } else if (offline) {
          unawaited(retry());
        }
      }),
    );
    unawaited(listenPush());
  }

  Future<void> listenPush() async {
    final push = await bridge.messaging;
    if (!mounted || push == null) return;
    subscriptions.add(push.onOpened.listen(openPush));
    subscriptions.add(
      push.onTokenRefresh.listen((_) {
        unawaited(event('pushTokenChanged'));
      }),
    );
    final message = await push.initialMessage();
    if (mounted && message != null) openPush(message);
  }

  void openPush(PushMessage message) {
    final route = const DeepLinkParser().parseNotification(message.data);
    final path = switch (route) {
      OrderRoute(:final orderId) || ShipmentTrackingRoute(:final orderId) => '/orders/$orderId',
      ProductRoute(:final listingId) => '/p/$listingId',
      ShopRoute(:final shopId) => '/s/$shopId',
      ReturnRoute(:final orderId) || ConsolidationGroupRoute(:final orderId) => orderId == null ? '/shop#/orders' : '/orders/$orderId',
      _ => message.data['url']?.toString() ?? '/shop',
    };
    final uri = Uri.tryParse(path);
    if (uri != null) navigate(uri, true);
  }

  void navigate(Uri uri, bool push) {
    final url = destination(uri, base);
    if (url == null) return;
    pending = url;
    fromPush = push;
    if (loaded && !offline) unawaited(drain());
  }

  Future<void> drain() async {
    final target = pending;
    if (target == null) return;
    pending = null;
    if (fromPush) await event('pushOpened', {'url': target.toString()});
    await web?.loadUrl(urlRequest: URLRequest(url: WebUri.uri(target)));
  }

  Future<void> event(String type, [Map<String, Object> fields = const {}]) async {
    if (!loaded) return;
    await web?.evaluateJavascript(
      source:
          "if(window.KinanNative)window.dispatchEvent(new CustomEvent('kinan-native',{detail:${jsonEncode({'type': type, ...fields})}}));",
    );
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) unawaited(event('resume'));
  }

  @override
  void dispose() {
    timer.cancel();
    WidgetsBinding.instance.removeObserver(this);
    for (final s in subscriptions) {
      unawaited(s.cancel());
    }
    super.dispose();
  }

  void reveal() {
    if (timer.isActive) {
      timer.cancel();
      FlutterNativeSplash.remove();
    }
  }

  void showOffline() {
    reveal();
    if (mounted) setState(() => offline = true);
    unawaited(refresh.endRefreshing());
  }

  Future<void> retry() async {
    if (mounted) setState(() => offline = false);
    await web?.reload();
  }

  Future<void> chrome(String name, Map<String, dynamic> args) async {
    if (!mounted) return;
    switch (name) {
      case 'ready':
        reveal();
      case 'modal':
        await refresh.setEnabled(!(args['open'] as bool));
      case 'themeChanged':
        setState(() => dark = args['mode'] == 'dark');
    }
  }

  Future<void> back() async {
    if (await web?.canGoBack() ?? false) {
      await web?.goBack();
      return;
    }
    final uri = await web?.getUrl();
    if (uri != null && (uri.path != '/shop' || (uri.fragment.isNotEmpty && uri.fragment != '/'))) {
      navigate(Uri(path: '/shop'), false);
      return;
    }
    if (Platform.isAndroid) await const MethodChannel('kinan/task').invokeMethod<bool>('minimize');
  }

  Future<NavigationActionPolicy> navigation(InAppWebViewController controller, NavigationAction action) async {
    final url = action.request.url;
    if (url == null) return NavigationActionPolicy.CANCEL;
    if (trusted(url, base) || (!action.isForMainFrame && (stripeFrame(url) || url.toString() == 'about:blank'))) {
      return NavigationActionPolicy.ALLOW;
    }
    if (action.isForMainFrame) await launchOutside(url);
    return NavigationActionPolicy.CANCEL;
  }

  @override
  Widget build(BuildContext context) {
    final style = bars(dark);
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: style,
      child: PopScope(
        canPop: false,
        onPopInvokedWithResult: (didPop, _) async {
          if (!didPop) await back();
        },
        child: Scaffold(
          backgroundColor: style.statusBarColor,
          body: Stack(
            fit: StackFit.expand,
            children: [
              InAppWebView(
                initialUrlRequest: URLRequest(
                  url: WebUri.uri(base.replace(path: '/shop', queryParameters: {'app': bridge.platform, 'v': bridge.info.version})),
                ),
                initialSettings: InAppWebViewSettings(
                  applicationNameForUserAgent: 'KinanApp/${bridge.info.version} (${bridge.platform})',
                  isInspectable: bridge.flavor != 'prod',
                  limitsNavigationsToAppBoundDomains: base.host == 'kinan.shop',
                  useShouldOverrideUrlLoading: true,
                  useOnDownloadStart: true,
                  allowsBackForwardNavigationGestures: true,
                  geolocationEnabled: true,
                  incognito: false,
                ),
                initialUserScripts: UnmodifiableListView([
                  UserScript(source: bridge.script, injectionTime: UserScriptInjectionTime.AT_DOCUMENT_START, forMainFrameOnly: true),
                ]),
                pullToRefreshController: refresh,
                onWebViewCreated: (controller) {
                  web = controller;
                  controller.addJavaScriptHandler(
                    handlerName: 'kinan',
                    callback: (args) =>
                        bridge.handle(args, current: controller.getUrl, chrome: chrome, anchor: Offset.zero & MediaQuery.sizeOf(context)),
                  );
                },
                shouldOverrideUrlLoading: navigation,
                onDownloadStartRequest: (_, request) async {
                  await launchOutside(request.url);
                },
                onGeolocationPermissionsShowPrompt: (_, origin) async {
                  final uri = Uri.tryParse(origin);
                  var allow = false;
                  if (uri != null && trusted(uri, base)) {
                    final permission = await Geolocator.requestPermission();
                    allow = permission == LocationPermission.always || permission == LocationPermission.whileInUse;
                  }
                  return GeolocationPermissionShowPromptResponse(origin: origin, allow: allow, retain: false);
                },
                onLoadStart: (_, url) {
                  loaded = false;
                  unawaited(refresh.setEnabled(true));
                },
                onLoadStop: (_, url) async {
                  await refresh.endRefreshing();
                  loaded = url != null && trusted(url, base);
                  if (loaded && !offline) await drain();
                },
                onReceivedError: (_, request, error) {
                  if (request.isForMainFrame == true && error.type != WebResourceErrorType.CANCELLED) showOffline();
                },
              ),
              if (offline) OfflineScreen(arabic: View.of(context).platformDispatcher.locale.languageCode == 'ar', retry: retry),
            ],
          ),
        ),
      ),
    );
  }
}

Timer splashTimeout(VoidCallback done) => Timer(const Duration(seconds: 6), done);

class OfflineScreen extends StatelessWidget {
  const OfflineScreen({required this.arabic, required this.retry, super.key});
  final bool arabic;
  final VoidCallback retry;
  @override
  Widget build(BuildContext context) => Material(
    color: Theme.of(context).scaffoldBackgroundColor,
    child: Directionality(
      textDirection: arabic ? TextDirection.rtl : TextDirection.ltr,
      child: Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Image.asset('tool/splash.png', width: 96),
            const SizedBox(height: 20),
            Text(arabic ? 'أنت غير متصل بالإنترنت' : "You're offline", style: Theme.of(context).textTheme.titleLarge),
            const SizedBox(height: 16),
            FilledButton(onPressed: retry, child: Text(arabic ? 'إعادة المحاولة' : 'Retry')),
          ],
        ),
      ),
    ),
  );
}
