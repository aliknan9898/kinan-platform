// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:material_ui/material_ui.dart';

import '../theme/app_colors.dart';
import '../theme/app_theme.dart';

/// Reusable progress indicator: 3 steps in Shop checkout (address → shipping → payment), 4 in Ship booking.
///
/// Each step takes an equal share of the width, so long labels wrap (up to two lines) instead of
/// overflowing at large text scales. Connector lines run start → end, so the order mirrors in Arabic.
/// Completed steps show a check, the current step its number on jade, later steps a muted number.
class KStepIndicator extends StatelessWidget {
  const KStepIndicator({super.key, required this.steps, required this.currentIndex});

  final List<String> steps;

  /// Zero-based index of the current step; clamped into range when drawn.
  final int currentIndex;

  static const double _dot = 26;

  @override
  Widget build(BuildContext context) {
    if (steps.isEmpty) return const SizedBox.shrink();
    final k = context.k;
    final type = KinanType.of(context);
    final current = currentIndex.clamp(0, steps.length - 1);
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        for (var i = 0; i < steps.length; i++)
          Expanded(
            child: Semantics(
              selected: i == current,
              label: steps[i],
              value: '${i + 1}/${steps.length}',
              excludeSemantics: true,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  SizedBox(
                    height: _dot,
                    child: Row(
                      children: [
                        Expanded(
                          child: _Connector(visible: i > 0, done: i <= current),
                        ),
                        Container(
                          width: _dot,
                          height: _dot,
                          alignment: Alignment.center,
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            color: i <= current ? k.jade : k.surface,
                            border: Border.all(color: i <= current ? k.jade : k.line, width: 1.5),
                          ),
                          child: i < current
                              ? Icon(Icons.check, size: 15, color: k.jadeInk)
                              : Text(
                                  '${i + 1}',
                                  // The number sits in a fixed 26px circle: it must not grow with the text scale.
                                  textScaler: TextScaler.noScaling,
                                  style: type.body(size: 12, weight: FontWeight.w700, color: i == current ? k.jadeInk : k.muted, height: 1),
                                ),
                        ),
                        Expanded(
                          child: _Connector(visible: i < steps.length - 1, done: i < current),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 4),
                  Padding(
                    padding: const EdgeInsetsDirectional.symmetric(horizontal: 2),
                    child: Text(
                      steps[i],
                      textAlign: TextAlign.center,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: type.body(
                        size: 11.5,
                        weight: i == current ? FontWeight.w700 : FontWeight.w500,
                        color: i <= current ? k.ink : k.muted,
                        height: 1.3,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
      ],
    );
  }
}

class _Connector extends StatelessWidget {
  const _Connector({required this.visible, required this.done});
  final bool visible;
  final bool done;

  @override
  Widget build(BuildContext context) {
    if (!visible) return const SizedBox.shrink();
    final k = context.k;
    return Container(height: 2, color: done ? k.jade : k.line);
  }
}
