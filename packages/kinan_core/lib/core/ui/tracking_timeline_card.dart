// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:material_ui/material_ui.dart';

import '../theme/app_colors.dart';
import '../theme/app_theme.dart';

/// One update of a shipment's journey, as the carrier or the warehouse reported it.
class TimelineEntry {
  const TimelineEntry({required this.title, this.time, this.detail});

  /// What happened (carrier text, shown as plain text — never interpreted as HTML).
  final String title;

  /// Already formatted for the reader's locale (e.g. "19 Dec · 17:45"); null when the source gave no time.
  final String? time;

  /// Secondary line, e.g. the place of the scan.
  final String? detail;
}

/// Vertical tracking timeline for KINAN Shop and KINAN Ship, newest update first.
///
/// The newest entry is highlighted (marigold dot in a soft ring), older ones carry a jade check; the time sits on the
/// end side of each title. The rail runs on the start side, so it is
/// on the right in Arabic. Long journeys are folded to [collapsedCount] entries with a show-all / show-less toggle;
/// the toggle labels come from the caller so the widget holds no wording of its own.
class TrackingTimelineCard extends StatefulWidget {
  const TrackingTimelineCard({
    super.key,
    required this.entries,
    required this.showAllLabel,
    required this.showLessLabel,
    this.collapsedCount = 4,
  });

  final List<TimelineEntry> entries;
  final String showAllLabel;
  final String showLessLabel;
  final int collapsedCount;

  @override
  State<TrackingTimelineCard> createState() => _TrackingTimelineCardState();
}

class _TrackingTimelineCardState extends State<TrackingTimelineCard> {
  bool _expanded = false;

  @override
  Widget build(BuildContext context) {
    final k = context.k;
    final type = KinanType.of(context);
    final all = widget.entries;
    if (all.isEmpty) return const SizedBox.shrink();
    final foldable = all.length > widget.collapsedCount && widget.collapsedCount > 0;
    final shown = foldable && !_expanded ? all.take(widget.collapsedCount).toList() : all;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final (i, e) in shown.indexed)
          IntrinsicHeight(
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                SizedBox(
                  width: 28,
                  child: Column(
                    children: [
                      // The top segment joins the previous entry; the first entry has none.
                      SizedBox(
                        height: 4,
                        child: Center(child: Container(width: 2, color: i == 0 ? Colors.transparent : k.jade)),
                      ),
                      _Marker(latest: i == 0),
                      Expanded(
                        child: Center(child: Container(width: 2, color: i == shown.length - 1 ? Colors.transparent : k.jade)),
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Padding(
                    padding: EdgeInsetsDirectional.only(bottom: i == shown.length - 1 ? 0 : 16),
                    child: MergeSemantics(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Expanded(
                                flex: 3,
                                child: Text(
                                  e.title,
                                  style: type.body(
                                    size: 13.5,
                                    weight: i == 0 ? FontWeight.w700 : FontWeight.w500,
                                    color: i == 0 ? k.ink : k.ink2,
                                    height: 1.4,
                                  ),
                                ),
                              ),
                              if ((e.time ?? '').isNotEmpty) ...[
                                const SizedBox(width: 10),
                                // At large text sizes the time wraps instead of squeezing the title out.
                                Flexible(
                                  flex: 2,
                                  child: Text(
                                    e.time!,
                                    textAlign: TextAlign.end,
                                    style: type.body(size: 12, color: k.muted, height: 1.5),
                                  ),
                                ),
                              ],
                            ],
                          ),
                          if ((e.detail ?? '').isNotEmpty) Text(e.detail!, style: type.body(size: 12, color: k.muted, height: 1.35)),
                        ],
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
        if (foldable)
          Align(
            alignment: AlignmentDirectional.centerStart,
            child: TextButton(
              onPressed: () => setState(() => _expanded = !_expanded),
              child: Text(_expanded ? widget.showLessLabel : widget.showAllLabel),
            ),
          ),
      ],
    );
  }
}

class _Marker extends StatelessWidget {
  const _Marker({required this.latest});
  final bool latest;

  @override
  Widget build(BuildContext context) {
    final k = context.k;
    if (latest) {
      return Container(
        width: 22,
        height: 22,
        decoration: BoxDecoration(shape: BoxShape.circle, color: k.marigold.withValues(alpha: .25)),
        child: Center(
          child: Container(
            width: 12,
            height: 12,
            decoration: BoxDecoration(shape: BoxShape.circle, color: k.marigold),
          ),
        ),
      );
    }
    return Container(
      width: 20,
      height: 20,
      decoration: BoxDecoration(shape: BoxShape.circle, color: k.jade),
      child: Icon(Icons.check, size: 13, color: k.jadeInk),
    );
  }
}
