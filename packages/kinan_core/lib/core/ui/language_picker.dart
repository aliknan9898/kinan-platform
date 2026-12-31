// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../preferences/app_preferences.dart';
import '../theme/app_colors.dart';
import '../theme/app_theme.dart';

/// The language setting of every Kinan app: "Phone language" (automatic) or one of [appLanguages], each written in its
/// own language. The choice is saved on the phone and applies at once.
class KLanguagePicker extends ConsumerWidget {
  const KLanguagePicker({super.key, this.onChanged});

  /// Called with the language now in use, after a choice.
  final ValueChanged<String>? onChanged;

  static const _phoneLanguage = {
    'en': 'Phone language',
    'ar': 'لغة الهاتف',
    'fr': 'Langue du téléphone',
    'de': 'Telefonsprache',
    'it': 'Lingua del telefono',
    'es': 'Idioma del teléfono',
  };

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final k = context.k;
    final type = KinanType.of(context);
    final chosen = ref.watch(languageChoiceProvider);
    final language = ref.watch(appLanguageProvider);
    Widget option(String? value, String label) {
      final on = value == chosen;
      return Semantics(
        selected: on,
        button: true,
        child: GestureDetector(
          key: Key('language.${value ?? 'auto'}'),
          behavior: HitTestBehavior.opaque,
          onTap: () {
            ref.read(appLanguageProvider.notifier).set(value);
            onChanged?.call(ref.read(appLanguageProvider));
          },
          child: Container(
            constraints: const BoxConstraints(minHeight: AppSpacing.tapTarget),
            padding: const EdgeInsetsDirectional.symmetric(horizontal: 14, vertical: 8),
            decoration: BoxDecoration(
              color: on ? k.surface : k.chip,
              borderRadius: AppRadius.md,
              border: Border.all(color: on ? k.jadeText : Colors.transparent, width: 1.5),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Flexible(
                  child: Text(
                    label,
                    style: type.body(size: 14, weight: FontWeight.w600, color: on ? k.ink : k.muted, height: 1.2),
                  ),
                ),
              ],
            ),
          ),
        ),
      );
    }

    return Wrap(
      spacing: 8,
      runSpacing: 8,
      children: [
        option(null, _phoneLanguage[language] ?? _phoneLanguage['en']!),
        for (final MapEntry(:key, :value) in appLanguages.entries) option(key, value),
      ],
    );
  }
}
