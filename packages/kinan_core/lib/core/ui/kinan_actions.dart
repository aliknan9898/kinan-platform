// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_svg/flutter_svg.dart';
import 'package:material_ui/material_ui.dart';

import 'kinan_actions.g.dart';

/// What the colour of a button's icon says. Red is kept for removing, refusing and signing out.
enum KActionTone {
  /// Goes ahead: save, add, buy, send.
  green,

  /// Money, changes and waiting.
  yellow,

  /// Looks, opens and finds.
  blue,

  /// Takes something away.
  red,

  /// Closes or goes back.
  plain;

  /// The tile behind the white (on yellow: dark) drawing. Each pair is at least 4.5:1, as on the website.
  Color get tile => switch (this) {
    green => const Color(0xFF1F7A4D),
    yellow => const Color(0xFFFFBD00),
    blue => const Color(0xFF1D5FD1),
    red => const Color(0xFFC0261D),
    plain => const Color(0xFF5B6B64),
  };
  Color get glyph => this == yellow ? const Color(0xFF172923) : Colors.white;
}

/// The icon of an action and the colour it is shown in.
class KActionLook {
  const KActionLook(this.icon, this.tone);

  /// A key of [kActionPaths].
  final String icon;
  final KActionTone tone;

  static const open = KActionLook('next', KActionTone.blue);
  static const close = KActionLook('stop', KActionTone.plain);

  /// The website's table (`experience.js`), read from the words on the button. Unknown words get [open], so no button
  /// is left without an icon.
  factory KActionLook.of(String label) => _known(label.trim()) ?? open;

  static final _seen = <String, KActionLook?>{};
  static KActionLook? _known(String label) {
    if (_seen.length > 400) _seen.clear();
    return _seen.putIfAbsent(label, () {
      for (final (icon, tone, words) in kActionRules) {
        if (words.hasMatch(label)) return KActionLook(icon, KActionTone.values.byName(tone));
      }
      return null;
    });
  }

  @override
  bool operator ==(Object other) => other is KActionLook && other.icon == icon && other.tone == tone;
  @override
  int get hashCode => Object.hash(icon, tone);
}

/// The icon on a button. Decoration only: the words beside it say the same, so screen readers skip it.
class KActionIcon extends StatelessWidget {
  const KActionIcon(this.look, {super.key, this.size = 22, this.on});
  final KActionLook look;
  final double size;

  /// On a filled button: the bare drawing in this colour, without a tile.
  final Color? on;

  static const _directional = {'back', 'next', 'logout', 'login', 'undo', 'send'};

  @override
  Widget build(BuildContext context) {
    final tile = on == null ? look.tone.tile : null;
    final color = on ?? look.tone.glyph;
    final inner = tile == null ? size * .86 : size * .68;
    Widget drawing = SvgPicture.string(
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" '
      'stroke-linejoin="round"><path d="${kActionPaths[look.icon]}"/></svg>',
      width: inner,
      height: inner,
      theme: SvgTheme(currentColor: color),
      excludeFromSemantics: true,
    );
    if (_directional.contains(look.icon) && Directionality.of(context) == TextDirection.rtl) {
      drawing = Transform.flip(flipX: true, child: drawing);
    }
    return Container(
      width: size,
      height: size,
      alignment: Alignment.center,
      decoration: tile == null ? null : BoxDecoration(color: tile, borderRadius: BorderRadius.circular(size * .28)),
      child: drawing,
    );
  }
}

/// The words of a Material button with the icon of the action before them.
class KActionLabel extends StatelessWidget {
  const KActionLabel(this.label, {super.key, this.look, this.filled = false, this.style, this.textAlign});
  final String label;

  /// Null: read from [label].
  final KActionLook? look;

  /// The button has its own fill: the drawing takes the colour of the words.
  final bool filled;
  final TextStyle? style;
  final TextAlign? textAlign;

  @override
  Widget build(BuildContext context) => Row(
    mainAxisSize: MainAxisSize.min,
    mainAxisAlignment: MainAxisAlignment.center,
    spacing: 6,
    children: [
      // Very large text needs the whole width, as on a KBand: the drawing gives way, the words stay.
      if (MediaQuery.textScalerOf(context).scale(16) < 16 * 1.6)
        KActionIcon(look ?? KActionLook.of(label), size: 20, on: filled ? DefaultTextStyle.of(context).style.color ?? Colors.white : null),
      Flexible(
        child: Text(label, style: style, textAlign: textAlign),
      ),
    ],
  );
}
