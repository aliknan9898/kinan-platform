// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/ui/kinan_actions.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:kinan_core/core/ui/widgets.dart';
import 'package:kinan_core/l10n/app_localizations.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/pdf_share.dart';
import '../../../l10n/seller_localizations.dart';
import '../domain/statement_period.dart';
import '../earnings_module.dart';

/// Website "Account statement": a period (presets or two dates) and "Download PDF".
class StatementPanel extends ConsumerStatefulWidget {
  const StatementPanel({super.key, this.now});

  /// Fixed "today" for tests; the real clock otherwise.
  final DateTime Function()? now;

  @override
  ConsumerState<StatementPanel> createState() => _StatementPanelState();
}

class _StatementPanelState extends ConsumerState<StatementPanel> {
  StatementPeriod? _preset = StatementPeriod.thisMonth;
  late DateTime _from;
  late DateTime _to;
  bool _busy = false;
  String? _error;

  DateTime _now() => (widget.now ?? DateTime.now)();

  @override
  void initState() {
    super.initState();
    _apply(StatementPeriod.thisMonth);
  }

  void _apply(StatementPeriod p) {
    final (from, to) = statementRange(p, _now());
    _preset = p;
    _from = from;
    _to = to;
  }

  Future<void> _pick({required bool start}) async {
    final picked = await showDatePicker(
      context: context,
      initialDate: start ? _from : _to,
      firstDate: DateTime.utc(2020),
      lastDate: _now(),
    );
    if (!mounted || picked == null) return;
    final d = DateTime.utc(picked.year, picked.month, picked.day);
    setState(() {
      _preset = null; // the website clears the preset when a date is typed
      if (start) {
        _from = d;
      } else {
        _to = d;
      }
    });
  }

  Future<void> _download() async {
    final t = SellerLocalizations.of(context);
    if (_from.isAfter(_to)) {
      setState(() => _error = t.statementDates);
      return;
    }
    final box = context.findRenderObject()! as RenderBox;
    final origin = box.localToGlobal(Offset.zero) & box.size;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final from = isoDay(_from);
      final to = isoDay(_to);
      final bytes = await ref.read(sellerEarningsRepositoryProvider).statement(from: from, to: to);
      if (!mounted) return;
      await ref.read(pdfSharerProvider)(bytes, 'Kinan-statement-$from-$to.pdf', origin);
    } on NotAPdf {
      if (mounted) setState(() => _error = t.statementFailed);
    } catch (e) {
      if (mounted) setState(() => _error = errorText(AppLocalizations.of(context), e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = SellerLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final fmt = DateFormat.yMMMd(Localizations.localeOf(context).languageCode);
    final presets = {
      StatementPeriod.thisMonth: t.periodThisMonth,
      StatementPeriod.lastMonth: t.periodLastMonth,
      StatementPeriod.last3Months: t.periodLast3Months,
      StatementPeriod.thisYear: t.periodThisYear,
    };
    Widget date(String label, DateTime d, {required bool start}) => Expanded(
      child: KField(
        label: label,
        child: OutlinedButton(
          key: Key(start ? 'statement.from' : 'statement.to'),
          onPressed: _busy ? null : () => _pick(start: start),
          child: KActionLabel(fmt.format(d), look: const KActionLook('calendar', KActionTone.blue)),
        ),
      ),
    );
    return KPanel(
      key: const Key('earnings.statement'),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: AppSpacing.md,
        children: [
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(t.statementTitle, style: type.display(size: 20)),
              const SizedBox(height: 4),
              Text(t.statementBody, style: type.body(size: 13, color: k.muted)),
            ],
          ),
          Wrap(
            spacing: AppSpacing.sm,
            runSpacing: AppSpacing.sm,
            children: [
              for (final MapEntry(key: p, value: label) in presets.entries)
                KChip(key: Key('statement.${p.name}'), label: label, selected: _preset == p, onTap: () => setState(() => _apply(p))),
            ],
          ),
          Row(spacing: AppSpacing.md, children: [date(t.dateFrom, _from, start: true), date(t.dateTo, _to, start: false)]),
          if (_error != null) KErrorText(_error!),
          KButton(key: const Key('statement.download'), label: t.downloadPdf, busy: _busy, onPressed: _busy ? null : _download),
        ],
      ),
    );
  }
}
