import 'package:flutter/services.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:intl/intl.dart' show DateFormat;
import 'package:material_ui/material_ui.dart';

import '../../../l10n/app_localizations.dart';
import '../domain/order_tracking.dart';

class ParcelCard extends StatelessWidget {
  const ParcelCard({super.key, required this.number, required this.carrier, required this.events});
  final String number, carrier;
  final List<TrackingEvent> events;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final place = events.firstOrNull?.place?.trim() ?? '';
    final previous = events.skip(1).map((e) => e.place?.trim() ?? '').where((p) => p.isNotEmpty && p != place).firstOrNull;
    final large = MediaQuery.textScalerOf(context).scale(14) > 18;
    Widget stop(String label, String name) => Column(
      children: [
        Text(label, textAlign: TextAlign.center, style: theme.textTheme.bodySmall),
        Text(name, textAlign: TextAlign.center, maxLines: 1, overflow: TextOverflow.ellipsis, style: theme.textTheme.titleSmall),
      ],
    );
    Widget event(TrackingEvent e) => Padding(
      padding: const EdgeInsets.symmetric(vertical: 8),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsetsDirectional.only(top: 5, end: 12),
            child: Icon(Icons.circle, size: 12, color: theme.colorScheme.primary),
          ),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(e.text, style: theme.textTheme.titleSmall),
                if (e.place?.isNotEmpty == true) Text(e.place!),
                if (e.at != null)
                  Text(
                    DateFormat('yyyy-MM-dd  HH:mm', 'en').format(e.at!.toLocal()),
                    textDirection: TextDirection.ltr,
                    style: theme.textTheme.bodySmall,
                  ),
              ],
            ),
          ),
        ],
      ),
    );
    return Card(
      clipBehavior: Clip.antiAlias,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (place.isNotEmpty && !large)
            Stack(
              alignment: Alignment.center,
              children: [
                SizedBox(
                  height: 320,
                  width: double.infinity,
                  child: SvgPicture.asset(
                    'assets/images/parcel-route.svg',
                    alignment: Alignment.topCenter,
                    fit: BoxFit.fitHeight,
                    excludeFromSemantics: true,
                  ),
                ),
                Positioned(
                  top: 26,
                  left: 20,
                  right: 20,
                  child: Center(
                    child: DecoratedBox(
                      decoration: BoxDecoration(color: const Color(0xff036747), borderRadius: BorderRadius.circular(14)),
                      child: Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 9),
                        child: Text(
                          events.first.text.trim().isEmpty ? place : events.first.text,
                          overflow: TextOverflow.ellipsis,
                          maxLines: 1,
                          style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold),
                        ),
                      ),
                    ),
                  ),
                ),
                Positioned(
                  bottom: 10,
                  left: 10,
                  right: 10,
                  child: Container(
                    padding: const EdgeInsets.all(9),
                    decoration: BoxDecoration(color: theme.colorScheme.surface, borderRadius: BorderRadius.circular(12)),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Row(
                          children: [
                            if (previous != null) ...[
                              Expanded(child: stop(t.parcelPrevious, previous)),
                              Icon(Icons.arrow_forward_rounded, color: theme.colorScheme.primary),
                            ],
                            Expanded(child: stop(t.parcelLatest, place)),
                          ],
                        ),
                        const SizedBox(height: 6),
                        Text(t.parcelRoute, textAlign: TextAlign.center, style: theme.textTheme.bodySmall),
                      ],
                    ),
                  ),
                ),
              ],
            ),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        [carrier, number].where((s) => s.isNotEmpty).join(' · '),
                        textDirection: TextDirection.ltr,
                        style: theme.textTheme.titleSmall,
                      ),
                    ),
                    if (number.isNotEmpty)
                      IconButton(
                        tooltip: t.parcelCopy,
                        icon: const Icon(Icons.copy_rounded),
                        onPressed: () async {
                          await Clipboard.setData(ClipboardData(text: number));
                          if (context.mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(t.parcelCopied)));
                        },
                      ),
                  ],
                ),
                if (events.isNotEmpty) ...[const Divider(), Text(t.parcelLatest, style: theme.textTheme.labelLarge), event(events.first)],
                if (events.length > 1)
                  ExpansionTile(
                    tilePadding: EdgeInsets.zero,
                    title: Text(t.parcelAllUpdates),
                    children: events.skip(1).map(event).toList(),
                  ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
