// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/di/providers.dart';
import 'data/assistant_repository.dart';
import 'domain/assistant.dart';
import 'presentation/assistant_controller.dart';
import 'presentation/assistant_screen.dart';

final assistantRepositoryProvider = Provider<AssistantRepository>(
  (ref) =>
      AssistantRepositoryImpl(AssistantDataSource(ref.watch(kinanApiClientProvider), ref.watch(appConfigProvider).apiBaseUri.resolve('/'))),
);

final assistantControllerProvider = NotifierProvider.autoDispose<AssistantController, AssistantState>(
  () => AssistantController((ref) => AskAssistant(ref.read(assistantRepositoryProvider))),
);

/// Auto-dispose discards the conversation when the chat route closes.
Route<void> assistantRoute() => MaterialPageRoute<void>(
  settings: const RouteSettings(name: '/assistant'),
  builder: (_) => const AssistantScreen(),
);
