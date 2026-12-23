// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/ui/kinan_icons.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../../../l10n/ship_localizations.dart';
import '../access_module.dart';

/// The header's one round button: the person's picture (or a person icon for a guest). Opens Account, which also holds
/// the settings.
class AccountButton extends ConsumerWidget {
  const AccountButton({super.key, required this.onPressed});
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final user = ref.watch(staffAccountProvider).value?.user;
    return IconButton(
      tooltip: ShipLocalizations.of(context).account,
      onPressed: onPressed,
      icon: user == null
          ? const KIcon(KinanIcon.user, size: 24)
          : KAvatar(name: user.name.isEmpty ? user.email : user.name, url: user.avatar, size: 32),
    );
  }
}
