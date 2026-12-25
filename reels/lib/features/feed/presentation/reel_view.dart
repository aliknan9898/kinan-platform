// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:async';
import 'dart:ui' as ui;

import 'package:kinan_core/core/ui/kinan_actions.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:kinan_core/core/ui/widgets.dart';
import 'package:material_ui/material_ui.dart';

import 'package:kinan_account/l10n/account_localizations.dart';

import '../../../core/reels_format.dart';
import '../../../core/reels_theme.dart';
import '../../../l10n/reels_localizations.dart';
import '../domain/reel.dart';

/// What the viewer can do on a reel; the screen decides what happens.
class ReelActions {
  const ReelActions({
    required this.onLike,
    required this.onSave,
    required this.onShare,
    required this.onFollow,
    required this.onOpenShop,
    required this.onNotInterested,
    required this.onReport,
    required this.onBuy,
    required this.onAddToCart,
    required this.onDdp,
    required this.onLoop,
    required this.onPaused,
  });
  final ValueChanged<bool> onLike;
  final VoidCallback onSave, onFollow, onOpenShop, onNotInterested, onReport, onBuy, onAddToCart, onDdp, onPaused;
  final ValueChanged<Rect> onShare;

  /// Called with 1 after all photos were shown once, 2 after twice…
  final ValueChanged<int> onLoop;
}

/// One reel: the product's photos as slides with a slow zoom, story bars, the side icons and the purchase card
/// (`renderReel()` and the TikTok-style layout of `public/assets/reels.css`).
class ReelView extends StatefulWidget {
  const ReelView({
    super.key,
    required this.reel,
    required this.playing,
    required this.language,
    required this.price,
    required this.was,
    required this.counts,
    required this.liked,
    required this.saved,
    required this.followed,
    required this.actions,
    this.categoryName,
  });
  final Reel reel;

  /// On screen, app in front, no sheet open.
  final bool playing;
  final String language, price;
  final String? was, categoryName;
  final ReelCounts counts;
  final bool liked, saved, followed;
  final ReelActions actions;

  @override
  State<ReelView> createState() => _ReelViewState();
}

class _ReelViewState extends State<ReelView> with TickerProviderStateMixin {
  // `preserve`: with "reduce motion" the slides still take their time; only the movement stops.
  late final AnimationController _slide = AnimationController(
    vsync: this,
    duration: Duration(milliseconds: _photos.length > 1 ? 2800 : 6000),
    animationBehavior: AnimationBehavior.preserve,
  )..addStatusListener(_slideEnded);
  late final AnimationController _entrance = AnimationController(vsync: this, duration: const Duration(milliseconds: 950));
  final _shareKey = GlobalKey();
  final _hearts = <(Key, Offset)>[];
  Timer? _singleTap;
  Offset _tapAt = Offset.zero;
  int _index = 0, _loops = 0;
  bool _paused = false, _held = false;

  List<String> get _photos => widget.reel.product.images;

  @override
  void initState() {
    super.initState();
    _sync();
  }

  @override
  void didUpdateWidget(ReelView old) {
    super.didUpdateWidget(old);
    _sync();
  }

  @override
  void dispose() {
    _singleTap?.cancel();
    _slide.dispose();
    _entrance.dispose();
    super.dispose();
  }

  void _sync() {
    if (widget.playing && !_paused && !_held) {
      if (!_slide.isAnimating) _slide.forward(from: _slide.isCompleted ? 0 : null);
      if (!_entrance.isAnimating && !_entrance.isCompleted) _entrance.forward();
    } else {
      _slide.stop();
    }
  }

  void _slideEnded(AnimationStatus status) {
    if (status != AnimationStatus.completed || !mounted) return;
    setState(() => _index = (_index + 1) % _photos.length);
    if (_index == 0) widget.actions.onLoop(++_loops);
    _slide.forward(from: 0);
    _sync();
  }

  void _togglePause() {
    setState(() => _paused = !_paused);
    _sync();
    if (_paused) widget.actions.onPaused();
  }

  // One tap pauses, two like; the first tap waits 300 ms for a second one.
  void _tap() {
    if (_singleTap?.isActive ?? false) {
      _singleTap!.cancel();
      if (!widget.liked) widget.actions.onLike(true);
      if (!MediaQuery.disableAnimationsOf(context)) setState(() => _hearts.add((UniqueKey(), _tapAt)));
      return;
    }
    _singleTap = Timer(const Duration(milliseconds: 300), () {
      if (mounted) _togglePause();
    });
  }

  void _hold(bool held) {
    setState(() {
      _held = held;
      if (!held) _paused = false;
    });
    _sync();
  }

  @override
  Widget build(BuildContext context) {
    final p = widget.reel.product;
    final wide = MediaQuery.sizeOf(context).width >= 700;
    final stage = GestureDetector(
      key: Key('reel.stage.${p.id}'),
      behavior: HitTestBehavior.opaque,
      onTapDown: (d) => _tapAt = d.localPosition,
      onTap: _tap,
      onLongPressStart: (_) => _hold(true),
      onLongPressEnd: (_) => _hold(false),
      onLongPressCancel: () {
        if (_held) _hold(false);
      },
      child: Stack(fit: StackFit.expand, children: _layers(p, wide)),
    );
    return Semantics(
      container: true,
      explicitChildNodes: true,
      label: p.titleIn(widget.language),
      child: Stack(
        fit: StackFit.expand,
        children: [
          ColoredBox(
            color: Stage.background,
            child: Opacity(opacity: .45, child: _Blurred(url: p.images.first, sigma: 36)),
          ),
          Center(
            child: Padding(
              padding: wide ? const EdgeInsetsDirectional.only(top: 60, bottom: 20) : EdgeInsetsDirectional.zero,
              child: wide
                  ? AspectRatio(
                      aspectRatio: 9 / 16,
                      child: ClipRRect(borderRadius: BorderRadius.circular(22), child: stage),
                    )
                  : stage,
            ),
          ),
        ],
      ),
    );
  }

  List<Widget> _layers(ReelProduct p, bool wide) {
    final t = ReelsLocalizations.of(context);
    final still = MediaQuery.disableAnimationsOf(context);
    final safe = MediaQuery.paddingOf(context);
    final bottom = wide ? 14.0 : (safe.bottom > 14 ? safe.bottom : 14.0);
    final top = wide ? 10.0 : (safe.top > 10 ? safe.top : 10.0) + 58;
    return [
      const ColoredBox(color: Colors.black),
      for (var i = 0; i < _photos.length; i++)
        // Only the photo on screen, the one before (fading out) and the next one are kept.
        if (i == _index || i == (_index + 1) % _photos.length || i == (_index - 1 + _photos.length) % _photos.length)
          AnimatedOpacity(
            key: ValueKey(i),
            opacity: i == _index ? 1 : 0,
            duration: still ? Duration.zero : const Duration(milliseconds: 700),
            child: AnimatedBuilder(
              animation: _slide,
              child: _Slide(url: _photos[i], label: i == 0 ? p.titleIn(widget.language) : null),
              builder: (_, child) => still || i != _index ? child! : _moving(i, child!),
            ),
          ),
      const IgnorePointer(
        child: DecoratedBox(
          decoration: BoxDecoration(
            gradient: LinearGradient(
              begin: Alignment.topCenter,
              end: Alignment.bottomCenter,
              colors: [Color(0x73000000), Color(0x00000000), Color(0x00000000), Color(0xB3000000)],
              stops: [0, .22, .52, 1],
            ),
          ),
        ),
      ),
      Positioned(left: 12, right: 12, top: top, child: _bars()),
      if (widget.reel.template == ReelTemplate.discountDrop && p.dealPercent != null) _drop(p.dealPercent!, still),
      if (widget.reel.template == ReelTemplate.quickSpecs && p.options.isNotEmpty) _specs(p, still),
      IgnorePointer(
        child: AnimatedOpacity(
          opacity: _paused || _held ? 1 : 0,
          duration: const Duration(milliseconds: 200),
          child: Center(
            child: Container(
              width: 76,
              height: 76,
              decoration: const BoxDecoration(color: Stage.glassStrong, shape: BoxShape.circle),
              child: const Icon(Icons.pause_rounded, size: 40, color: Colors.white),
            ),
          ),
        ),
      ),
      for (final (key, at) in _hearts) _HeartPop(key: key, at: at, onDone: () => setState(() => _hearts.removeWhere((h) => h.$1 == key))),
      Positioned(right: 10, bottom: bottom + 78, child: _rail(p, t)),
      Positioned(left: 14, right: 74, bottom: bottom + 78, child: _info(p, t)),
      Positioned(left: 12, right: 12, bottom: bottom, child: _card(p, t)),
    ];
  }

  /// kb / kb2 / zoom keyframes, ease-out.
  Widget _moving(int i, Widget child) {
    final v = Curves.easeOut.transform(_slide.value);
    if (widget.reel.template == ReelTemplate.detailZoom) return Transform.scale(scale: 1 + .28 * v, child: child);
    final m = i.isOdd ? v : 1 - v;
    final scale = 1 + .12 * m;
    return Transform.scale(
      scale: scale,
      child: FractionalTranslation(translation: i.isOdd ? Offset(-.02 * m, -.01 * m) : Offset(.02 * m, .01 * m), child: child),
    );
  }

  Widget _bars() => ExcludeSemantics(
    child: Row(
      textDirection: TextDirection.ltr,
      spacing: 4,
      children: [
        for (var i = 0; i < _photos.length; i++)
          Expanded(
            child: ClipRRect(
              borderRadius: BorderRadius.circular(2),
              child: SizedBox(
                height: 3,
                child: ColoredBox(
                  color: const Color(0x52FFFFFF),
                  child: AnimatedBuilder(
                    animation: _slide,
                    builder: (_, _) => FractionallySizedBox(
                      alignment: Alignment.centerLeft,
                      widthFactor: i < _index
                          ? 1
                          : i == _index
                          ? _slide.value
                          : 0,
                      child: const ColoredBox(color: Colors.white),
                    ),
                  ),
                ),
              ),
            ),
          ),
      ],
    ),
  );

  Widget _drop(int percent, bool still) => Align(
    alignment: const Alignment(-1, -.42),
    child: ExcludeSemantics(
      child: Padding(
        padding: const EdgeInsets.only(left: 16),
        child: Transform.rotate(
          angle: -.14,
          child: ScaleTransition(
            scale: still
                ? const AlwaysStoppedAnimation(1)
                : CurvedAnimation(
                    parent: _entrance,
                    curve: const Interval(.37, 1, curve: Cubic(.2, 1.4, .4, 1)),
                  ),
            child: Container(
              width: 92,
              height: 92,
              alignment: Alignment.center,
              decoration: const BoxDecoration(
                color: Stage.danger,
                shape: BoxShape.circle,
                boxShadow: [BoxShadow(color: Color(0x59000000), blurRadius: 30, offset: Offset(0, 10))],
              ),
              child: Text(
                '−$percent%',
                textDirection: TextDirection.ltr,
                textScaler: TextScaler.noScaling,
                style: KinanType.of(context).display(size: 26, weight: FontWeight.w800, color: Colors.white),
              ),
            ),
          ),
        ),
      ),
    ),
  );

  Widget _specs(ReelProduct p, bool still) => Align(
    alignment: const AlignmentDirectional(-1, -.42),
    child: ExcludeSemantics(
      child: Padding(
        padding: const EdgeInsetsDirectional.only(start: 14),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          spacing: 8,
          children: [
            for (final (i, g) in p.options.take(3).indexed)
              FadeTransition(
                opacity: still ? const AlwaysStoppedAnimation(1) : CurvedAnimation(parent: _entrance, curve: Interval(i * .2, .5 + i * .2)),
                child: Container(
                  padding: const EdgeInsetsDirectional.symmetric(horizontal: 12, vertical: 8),
                  decoration: BoxDecoration(
                    color: Stage.glassStrong,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: Stage.glassLine),
                  ),
                  child: Text(
                    g.values.length > 1 ? '${g.values.length} × ${g.name}' : g.name,
                    style: KinanType.of(context).body(size: 14, weight: FontWeight.w600, color: Colors.white, height: 1.3),
                  ),
                ),
              ),
          ],
        ),
      ),
    ),
  );

  Widget _rail(ReelProduct p, ReelsLocalizations t) {
    final a = widget.actions;
    final shop = p.shop;
    return Column(
      mainAxisSize: MainAxisSize.min,
      spacing: 12,
      children: [
        if (shop != null)
          SizedBox(
            width: 56,
            height: 68,
            child: Stack(
              alignment: Alignment.topCenter,
              children: [
                Semantics(
                  button: true,
                  label: t.openShopNamed(shop.name),
                  child: GestureDetector(
                    key: Key('reel.shop.${p.id}'),
                    onTap: a.onOpenShop,
                    child: Container(
                      width: 50,
                      height: 50,
                      clipBehavior: Clip.antiAlias,
                      alignment: Alignment.center,
                      decoration: BoxDecoration(
                        color: Colors.white,
                        shape: BoxShape.circle,
                        border: Border.all(color: Colors.white, width: 2),
                        boxShadow: const [BoxShadow(color: Color(0x73000000), blurRadius: 8, offset: Offset(0, 2))],
                      ),
                      child: shop.logo != null
                          ? SizedBox.expand(child: NetImage(shop.logo, decodeWidth: 50, background: Colors.white))
                          : ExcludeSemantics(
                              child: Text(
                                shop.name.trim().isEmpty ? '?' : shop.name.trim().characters.first.toUpperCase(),
                                textScaler: TextScaler.noScaling,
                                style: KinanType.of(context).body(size: 20, weight: FontWeight.w800, color: Stage.primary, height: 1),
                              ),
                            ),
                    ),
                  ),
                ),
                Positioned(
                  bottom: 0,
                  child: Semantics(
                    button: true,
                    toggled: widget.followed,
                    label: widget.followed ? t.followingShop(shop.name) : t.follow(shop.name),
                    child: GestureDetector(
                      key: Key('reel.follow.${p.id}'),
                      behavior: HitTestBehavior.opaque,
                      onTap: a.onFollow,
                      child: Padding(
                        padding: const EdgeInsets.fromLTRB(12, 6, 12, 6),
                        child: Container(
                          width: 24,
                          height: 24,
                          decoration: BoxDecoration(color: widget.followed ? Colors.white : Stage.sky, shape: BoxShape.circle),
                          child: Icon(
                            widget.followed ? Icons.check : Icons.add,
                            size: 17,
                            color: widget.followed ? Stage.sky : Colors.white,
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
        _RailButton(
          key: Key('reel.like.${p.id}'),
          icon: Icons.favorite,
          label: t.like,
          count: widget.counts.likes,
          color: widget.liked ? const Color(0xFFFF4D4A) : Colors.white,
          on: widget.liked,
          onTap: () => a.onLike(!widget.liked),
        ),
        _RailButton(
          key: Key('reel.save.${p.id}'),
          icon: widget.saved ? Icons.bookmark : Icons.bookmark_border,
          label: t.save,
          count: widget.counts.saves,
          color: widget.saved ? Stage.gold : Colors.white,
          on: widget.saved,
          onTap: a.onSave,
        ),
        KeyedSubtree(
          key: _shareKey,
          child: _RailButton(
            key: Key('reel.share.${p.id}'),
            icon: Icons.ios_share,
            label: t.share,
            count: widget.counts.shares,
            onTap: () {
              final box = _shareKey.currentContext?.findRenderObject();
              a.onShare(box is RenderBox ? box.localToGlobal(Offset.zero) & box.size : Rect.zero);
            },
          ),
        ),
        _RailButton(key: Key('reel.nope.${p.id}'), icon: Icons.block, label: t.notInterested, onTap: a.onNotInterested),
        _RailButton(
          key: Key('reel.report.${p.id}'),
          icon: Icons.flag_outlined,
          label: AccountLocalizations.of(context).report,
          onTap: a.onReport,
        ),
      ],
    );
  }

  /// Always at the bottom left, in both languages, clear of the icons on the right.
  Widget _info(ReelProduct p, ReelsLocalizations t) {
    const shadow = [Shadow(color: Color(0xBF000000), blurRadius: 4, offset: Offset(0, 1))];
    final type = KinanType.of(context);
    final title = p.titleIn(widget.language);
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.start,
      textDirection: TextDirection.ltr,
      children: [
        if (p.shop case final s? when s.name.isNotEmpty)
          Semantics(
            button: true,
            label: t.openShopNamed(s.name),
            excludeSemantics: true,
            child: GestureDetector(
              key: Key('reel.shopName.${p.id}'),
              onTap: widget.actions.onOpenShop,
              child: Container(
                constraints: const BoxConstraints(minHeight: 44),
                alignment: Alignment.centerLeft,
                child: Text(
                  s.name,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: type.body(size: 16, weight: FontWeight.w700, color: Colors.white, height: 1.3).copyWith(shadows: shadow),
                ),
              ),
            ),
          ),
        IgnorePointer(
          child: Text(
            title,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            textAlign: TextAlign.left,
            style: type.body(weight: FontWeight.w500, color: Colors.white, height: 1.35).copyWith(shadows: shadow),
          ),
        ),
        if (widget.categoryName case final c?)
          IgnorePointer(
            child: Padding(
              padding: const EdgeInsets.only(top: 4),
              child: Text(
                hashTag(c),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: type.body(size: 14, weight: FontWeight.w600, color: const Color(0xFFE0F2FE), height: 1.35).copyWith(shadows: shadow),
              ),
            ),
          ),
      ],
    );
  }

  Widget _card(ReelProduct p, ReelsLocalizations t) {
    final type = KinanType.of(context);
    const shadow = [Shadow(color: Color(0x8C000000), blurRadius: 6, offset: Offset(0, 1))];
    return ClipRRect(
      borderRadius: BorderRadius.circular(18),
      child: BackdropFilter(
        filter: ui.ImageFilter.blur(sigmaX: 14, sigmaY: 14),
        child: Container(
          padding: const EdgeInsetsDirectional.fromSTEB(14, 8, 8, 8),
          decoration: BoxDecoration(
            color: Stage.glass,
            borderRadius: BorderRadius.circular(18),
            border: Border.all(color: Stage.glassLine),
          ),
          child: Row(
            spacing: 8,
            children: [
              // As wide as the price needs, up to half of the narrowest phone; the Buy button takes the rest.
              ConstrainedBox(
                constraints: BoxConstraints(maxWidth: MediaQuery.sizeOf(context).width >= 360 ? 172 : 132),
                child: FittedBox(
                  fit: BoxFit.scaleDown,
                  alignment: AlignmentDirectional.centerStart,
                  child: Row(
                    spacing: 6,
                    children: [
                      Text(
                        widget.price,
                        key: Key('reel.price.${p.id}'),
                        textDirection: TextDirection.ltr,
                        style: TextStyle(
                          fontFamily: KinanFonts.display,
                          fontWeight: FontWeight.w800,
                          fontSize: 21,
                          height: 1.2,
                          color: Colors.white,
                          shadows: shadow,
                          fontFeatures: const [FontFeature.tabularFigures()],
                        ),
                      ),
                      if (widget.was != null)
                        Text(
                          widget.was!,
                          textDirection: TextDirection.ltr,
                          style: type
                              .body(size: 12, color: Stage.textSoft, height: 1.2)
                              .copyWith(decoration: TextDecoration.lineThrough, decorationColor: Stage.textSoft, shadows: shadow),
                        ),
                      if (p.taxesIncluded)
                        Semantics(
                          button: true,
                          label: t.ddp,
                          excludeSemantics: true,
                          child: GestureDetector(
                            key: Key('reel.ddp.${p.id}'),
                            behavior: HitTestBehavior.opaque,
                            onTap: widget.actions.onDdp,
                            child: const Padding(padding: EdgeInsets.symmetric(vertical: 10), child: DdpMark()),
                          ),
                        ),
                    ],
                  ),
                ),
              ),
              Expanded(
                child: KKey3d(
                  edge: const Color(0xFF02466B),
                  radius: BorderRadius.circular(14),
                  child: Material(
                    color: Stage.primary,
                    clipBehavior: Clip.antiAlias,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(14),
                      side: const BorderSide(color: Color(0x47FFFFFF)),
                    ),
                    child: InkWell(
                      key: Key('reel.buy.${p.id}'),
                      onTap: widget.actions.onBuy,
                      child: Container(
                        constraints: const BoxConstraints(minHeight: 48),
                        alignment: Alignment.center,
                        // A long price or large text leaves little room: the word stays, the drawing goes.
                        child: LayoutBuilder(
                          builder: (context, box) => Row(
                            mainAxisAlignment: MainAxisAlignment.center,
                            spacing: 6,
                            children: [
                              if (box.maxWidth >= 72) const KActionIcon(KActionLook('cart', KActionTone.green), on: Color(0xFFFFD257)),
                              Flexible(
                                child: Text(
                                  t.buy,
                                  style: type.body(size: 16, weight: FontWeight.w700, color: Colors.white, height: 1.2),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
              Semantics(
                button: true,
                label: t.addToCart,
                child: Material(
                  color: const Color(0x1FFFFFFF),
                  clipBehavior: Clip.antiAlias,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(14),
                    side: const BorderSide(color: Color(0x47FFFFFF)),
                  ),
                  child: InkWell(
                    key: Key('reel.add.${p.id}'),
                    onTap: widget.actions.onAddToCart,
                    child: const SizedBox.square(
                      dimension: 48,
                      child: Stack(
                        alignment: Alignment.center,
                        children: [
                          Icon(Icons.shopping_cart_outlined, size: 23, color: Colors.white),
                          PositionedDirectional(
                            top: 5,
                            end: 5,
                            child: DecoratedBox(
                              decoration: BoxDecoration(color: Stage.gold, shape: BoxShape.circle),
                              child: Icon(Icons.add, size: 16, color: Stage.goldInk),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// The gold "DDP" mark.
class DdpMark extends StatelessWidget {
  const DdpMark({super.key});
  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
    decoration: BoxDecoration(color: Stage.gold, borderRadius: BorderRadius.circular(6)),
    child: Text(
      'DDP',
      style: KinanType.of(context).body(size: 12, weight: FontWeight.w700, color: Stage.goldInk, height: 1.3),
    ),
  );
}

class _RailButton extends StatelessWidget {
  const _RailButton({
    super.key,
    required this.icon,
    required this.label,
    required this.onTap,
    this.count,
    this.color = Colors.white,
    this.on,
  });
  final IconData icon;
  final String label;
  final VoidCallback onTap;
  final int? count;
  final Color color;
  final bool? on;

  @override
  Widget build(BuildContext context) => Semantics(
    button: true,
    toggled: on,
    label: count == null ? label : '$label, ${countText(count!)}',
    excludeSemantics: true,
    onTap: onTap,
    child: GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: onTap,
      child: SizedBox(
        width: 56,
        height: 54,
        child: Column(
          children: [
            Icon(
              icon,
              size: 31,
              color: color,
              shadows: const [
                Shadow(color: Color(0x99000000), blurRadius: 3, offset: Offset(0, 1)),
                Shadow(color: Color(0x59000000), blurRadius: 8),
              ],
            ),
            if (count != null)
              Text(
                countText(count!),
                textDirection: TextDirection.ltr,
                softWrap: false,
                overflow: TextOverflow.visible,
                textScaler: TextScaler.noScaling,
                style: KinanType.of(context)
                    .body(size: 13, weight: FontWeight.w700, color: Colors.white, height: 1.25)
                    .copyWith(
                      fontFeatures: const [FontFeature.tabularFigures()],
                      shadows: const [Shadow(color: Color(0xCC000000), blurRadius: 3, offset: Offset(0, 1))],
                    ),
              ),
          ],
        ),
      ),
    ),
  );
}

/// The whole photo over a blurred copy of itself.
class _Slide extends StatelessWidget {
  const _Slide({required this.url, this.label});
  final String url;
  final String? label;

  @override
  Widget build(BuildContext context) {
    final width = MediaQuery.sizeOf(context).width;
    return Stack(
      fit: StackFit.expand,
      children: [
        const ColoredBox(color: Colors.white),
        _Blurred(url: url, sigma: 22),
        NetImage(url, fit: BoxFit.contain, decodeWidth: width > 560 ? 560 : width, background: Colors.transparent, label: label),
      ],
    );
  }
}

class _Blurred extends StatelessWidget {
  const _Blurred({required this.url, required this.sigma});
  final String url;
  final double sigma;

  @override
  Widget build(BuildContext context) => ClipRect(
    child: RepaintBoundary(
      child: ImageFiltered(
        imageFilter: ui.ImageFilter.blur(sigmaX: sigma, sigmaY: sigma, tileMode: TileMode.clamp),
        // Blurred anyway: a small copy is enough.
        child: Transform.scale(scale: 1.15, child: NetImage(url, decodeWidth: 60, background: Colors.transparent)),
      ),
    ),
  );
}

class _HeartPop extends StatefulWidget {
  const _HeartPop({super.key, required this.at, required this.onDone});
  final Offset at;
  final VoidCallback onDone;
  @override
  State<_HeartPop> createState() => _HeartPopState();
}

class _HeartPopState extends State<_HeartPop> with SingleTickerProviderStateMixin {
  late final AnimationController _c = AnimationController(vsync: this, duration: const Duration(milliseconds: 800))
    ..forward().whenComplete(() {
      if (mounted) widget.onDone();
    });

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Positioned(
    left: widget.at.dx - 55,
    top: widget.at.dy - 55,
    child: IgnorePointer(
      child: AnimatedBuilder(
        animation: _c,
        builder: (_, child) {
          final v = Curves.easeOut.transform(_c.value);
          final grow = v < .25;
          return Opacity(
            opacity: grow ? v * 4 : 1 - (v - .25) / .75,
            child: Transform.translate(
              offset: Offset(0, grow ? 0 : -40 * (v - .25) / .75),
              child: Transform.scale(scale: grow ? .4 + .7 * v * 4 : 1.1 - .1 * (v - .25) / .75, child: child),
            ),
          );
        },
        child: const Icon(Icons.favorite, size: 110, color: Colors.white),
      ),
    ),
  );
}
