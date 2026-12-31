// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../theme/app_colors.dart';
import '../theme/app_theme.dart';
import 'kinan_ui.dart';

/// One tab of [KFloatingTabBar].
class KTab {
  const KTab({required this.id, required this.label, required this.icon, this.badge = 0});

  /// The button's test key is `tab.<id>`.
  final String id;
  final String label;

  /// Builds the icon at 22 px in the given colour.
  final Widget Function(Color color) icon;

  /// The number on the icon (cart); 0 shows none.
  final int badge;
}

/// The website's tab bar (`.k3 .tabbar`): a raised card with room around it; the open tab is a key in the app's colour.
/// It keeps its own place below the page, so nothing is ever hidden behind it.
class KFloatingTabBar extends StatelessWidget {
  const KFloatingTabBar({super.key, required this.tabs, required this.selected, required this.onSelect});
  final List<KTab> tabs;
  final int selected;
  final ValueChanged<int> onSelect;

  static const _radius = BorderRadius.all(Radius.circular(20));
  static const _keyRadius = BorderRadius.all(Radius.circular(15));

  @override
  Widget build(BuildContext context) {
    final k = context.k;
    return ColoredBox(
      color: k.paper,
      child: SafeArea(
        top: false,
        // On a phone with a home indicator the gap and the indicator share the same room.
        minimum: const EdgeInsets.fromLTRB(12, 0, 12, 12),
        child: Center(
          heightFactor: 1,
          child: ConstrainedBox(
            // The website's width on tablets and unfolded phones.
            constraints: const BoxConstraints(maxWidth: 560),
            child: Padding(
              padding: const EdgeInsetsDirectional.only(top: 6),
              child: DecoratedBox(
                decoration: BoxDecoration(borderRadius: _radius, boxShadow: k.raised),
                child: Material(
                  color: k.surface,
                  borderRadius: _radius,
                  child: Padding(
                    padding: const EdgeInsetsDirectional.fromSTEB(5, 5, 5, 7),
                    child: MediaQuery.withClampedTextScaling(
                      // As the platform's own bars: the page grows with the reader's text size, five labels in a row cannot.
                      maxScaleFactor: 1.3,
                      child: Row(spacing: 2, children: [for (final (i, tab) in tabs.indexed) Expanded(child: _key(context, k, i, tab))]),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _key(BuildContext context, KinanColors k, int i, KTab tab) {
    final on = i == selected;
    final color = on ? k.jadeInk : k.muted;
    void open() {
      HapticFeedback.selectionClick();
      onSelect(i);
    }

    return Semantics(
      container: true,
      selected: on,
      button: true,
      label: tab.badge > 0 ? '${tab.label} (${tab.badge})' : tab.label,
      onTap: open,
      excludeSemantics: true,
      child: KKey3d(
        edge: on ? k.keyEdge(k.jade) : null,
        radius: _keyRadius,
        child: Material(
          color: on ? k.jade : Colors.transparent,
          borderRadius: _keyRadius,
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            key: Key('tab.${tab.id}'),
            onTap: open,
            child: ConstrainedBox(
              constraints: const BoxConstraints(minHeight: 54),
              child: Padding(
                padding: const EdgeInsetsDirectional.symmetric(horizontal: 2, vertical: 6),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Stack(
                      clipBehavior: Clip.none,
                      children: [
                        tab.icon(color),
                        if (tab.badge > 0) PositionedDirectional(top: -5, start: 14, child: KBadge(tab.badge)),
                      ],
                    ),
                    const SizedBox(height: 3),
                    Text(
                      tab.label,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      textAlign: TextAlign.center,
                      style: KinanType.of(context)
                          .body(size: 11.5, weight: on ? FontWeight.w700 : FontWeight.w600, height: 1.25, color: color),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
