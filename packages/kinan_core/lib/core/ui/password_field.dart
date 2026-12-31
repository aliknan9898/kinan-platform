// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_svg/flutter_svg.dart';
import 'package:material_ui/material_ui.dart';

import '../theme/app_colors.dart';
import '../../l10n/app_localizations.dart';

const _eye =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>';

/// A password field with the website's "show" button (`.kn-reveal`). The words are hidden at first, hidden again when the
/// form is sent and when the app leaves the screen, so they never stay readable in the app switcher.
class KPasswordField extends StatefulWidget {
  const KPasswordField({
    super.key,
    required this.controller,
    required this.autofillHints,
    this.decoration = const InputDecoration(),
    this.validator,
    this.onChanged,
    this.onSubmitted,
  });
  final TextEditingController controller;
  final List<String> autofillHints;
  final InputDecoration decoration;
  final FormFieldValidator<String>? validator;
  final ValueChanged<String>? onChanged;
  final ValueChanged<String>? onSubmitted;

  @override
  State<KPasswordField> createState() => _KPasswordFieldState();
}

class _KPasswordFieldState extends State<KPasswordField> with WidgetsBindingObserver {
  bool _shown = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  void _set(bool shown) {
    if (mounted && _shown != shown) setState(() => _shown = shown);
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state != AppLifecycleState.resumed) _set(false);
  }

  @override
  Widget build(BuildContext context) {
    // Read straight from the package: the Shop app has its own strings under the same class name.
    final t = lookupAppLocalizations(Localizations.localeOf(context));
    final k = context.k;
    return TextFormField(
      controller: widget.controller,
      obscureText: !_shown,
      autocorrect: false,
      enableSuggestions: false,
      keyboardType: TextInputType.visiblePassword,
      autofillHints: widget.autofillHints,
      validator: widget.validator,
      onChanged: widget.onChanged,
      onFieldSubmitted: (v) {
        _set(false);
        widget.onSubmitted?.call(v);
      },
      decoration: widget.decoration.copyWith(
        suffixIcon: IconButton(
          key: const Key('password.show'),
          tooltip: _shown ? t.hidePassword : t.showPassword,
          onPressed: () => _set(!_shown),
          icon: SvgPicture.string(
            '$_eye${_shown ? '' : '<path d="M4 4l16 16"/>'}</svg>',
            width: 22,
            height: 22,
            theme: SvgTheme(currentColor: k.muted),
            excludeFromSemantics: true,
          ),
        ),
      ),
    );
  }
}
