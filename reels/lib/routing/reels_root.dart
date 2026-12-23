// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_device/browser_sign_in.dart';
import 'package:kinan_device/site_links.dart';
import 'package:material_ui/material_ui.dart';

import '../features/access/access_module.dart';
import '../features/access/presentation/sign_in_screen.dart';
import '../features/feed/presentation/feed_screen.dart';

/// The reel a link opens: `https://kinan.shop/reels?r=<product>` or `kinanreels://reel?r=<product>`.
String? reelFromLink(Uri link, Uri origin) {
  final ours = link.scheme == 'https'
      ? link.host == origin.host && link.path == '/reels'
      : link.scheme == 'kinanreels' && link.host == 'reel';
  final id = link.queryParameters['r'];
  if (!ours || id == null || !RegExp(r'^[\w-]{3,40}$').hasMatch(id)) return null;
  return id.startsWith('r_') ? id.substring(2) : id;
}

/// Reels open for everyone; the session is checked first so the first page fits the customer.
class ReelsRoot extends ConsumerStatefulWidget {
  const ReelsRoot({super.key});

  @override
  ConsumerState<ReelsRoot> createState() => _ReelsRootState();
}

class _ReelsRootState extends ConsumerState<ReelsRoot> {
  StreamSubscription<Uri>? _links;
  String? _start;

  @override
  void initState() {
    super.initState();
    _links = ref.read(signInLinksProvider).listen((link) {
      final id = reelFromLink(link, ref.read(siteOriginProvider));
      if (id == null || !mounted) return;
      Navigator.of(context).popUntil((r) => r.isFirst);
      setState(() => _start = id);
    });
  }

  @override
  void dispose() {
    _links?.cancel();
    super.dispose();
  }

  void _signIn() => Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => const SignInScreen()));

  bool _checkAgain() {
    if (!ref.read(customerProvider).hasError) return false;
    ref.invalidate(customerProvider);
    return true;
  }

  @override
  Widget build(BuildContext context) {
    ref.watch(browserSignInProvider); // listens for the link back from Google from the first frame
    final checking = ref.watch(customerProvider.select((c) => c.isLoading));
    if (checking) return const ReelsLoading();
    return FeedScreen(
      startProduct: _start,
      onSignIn: _signIn,
      onRetry: _checkAgain,
      onSignOut: ref.read(customerProvider.notifier).signOut,
    );
  }
}
