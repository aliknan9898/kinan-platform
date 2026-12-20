import 'package:material_ui/material_ui.dart';

import '../../l10n/app_localizations.dart';
import '../theme/app_colors.dart';
import '../theme/app_theme.dart';

/// Render only for a destination whose current quote includes duties.
class DutyBadge extends StatelessWidget {
  const DutyBadge({super.key});
  @override
  Widget build(BuildContext context) => DecoratedBox(
    decoration: BoxDecoration(color: context.k.marigold, borderRadius: BorderRadius.circular(16)),
    child: Padding(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      child: Text(
        'DDP · ${AppLocalizations.of(context).ddpIncluded}',
        style: KinanType.of(context).body(size: 13, weight: FontWeight.w700, color: context.k.marigoldInk),
      ),
    ),
  );
}
