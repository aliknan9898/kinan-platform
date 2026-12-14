// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uuid/uuid.dart';

import '../../../core/session/session_controller.dart';
import '../domain/assistant.dart';

class AssistantState {
  const AssistantState({this.messages = const [], this.pending, this.sending = false, this.consented = false, this.error});
  final List<AssistantMessage> messages;
  final AssistantMessage? pending;
  final bool sending;
  final bool consented;
  final Object? error;
}

class AssistantController extends Notifier<AssistantState> {
  AssistantController(this.ask);
  final AskAssistant Function(Ref ref) ask;
  int _generation = 0;
  String? _key;
  String? _currency;
  String? _lang;

  @override
  AssistantState build() {
    // Clear even an in-flight conversation when the customer changes or signs out.
    ref.watch(sessionProvider.select((s) => s.user?.id));
    _generation++;
    _key = null;
    return const AssistantState();
  }

  void consent() {
    state = const AssistantState(consented: true);
  }

  void clear() {
    _generation++;
    _key = null;
    state = AssistantState(consented: state.consented);
  }

  Future<void> send(String value, {required String currency, required String lang}) async {
    final text = value.trim();
    if (text.isEmpty || text.length > 600 || state.sending || !state.consented) return;
    final pending = AssistantMessage(AssistantRole.user, text);
    final sameRequest = state.pending?.text == text && currency == _currency && lang == _lang;
    final key = sameRequest && _key != null ? _key! : const Uuid().v4();
    _key = key;
    _currency = currency;
    _lang = lang;
    final messages = state.messages;
    final generation = _generation;
    state = AssistantState(messages: messages, pending: pending, sending: true, consented: true);
    try {
      final reply = await ask(ref)([...messages, pending], currency: currency, lang: lang, key: key);
      if (!ref.mounted || generation != _generation) return;
      final next = [...messages, pending, reply];
      state = AssistantState(messages: next.skip(next.length > 40 ? next.length - 40 : 0).toList(growable: false), consented: true);
      _key = null;
    } catch (error) {
      if (!ref.mounted || generation != _generation) return;
      state = AssistantState(messages: messages, pending: pending, error: error, consented: true);
    }
  }
}
