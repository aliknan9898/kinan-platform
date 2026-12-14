// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'product.dart';

/// One message of the shopping-assistant conversation. Products are only on the assistant's answers.
class AssistantTurn {
  const AssistantTurn.user(this.text) : fromShopper = true, products = const [];
  const AssistantTurn.assistant(this.text, {this.products = const []}) : fromShopper = false;
  final bool fromShopper;
  final String text;
  final List<ProductCard> products;
}

/// The assistant's answer: a short reply and up to six Kinan products it picked.
typedef AssistantAnswer = ({String reply, List<ProductCard> products});

/// KINAN's AI shopping assistant (`POST /api/assistant`). The AI provider (ChatGPT / Claude / Gemini) and its key live
/// on the server only; the app never talks to an AI service directly.
abstract interface class AssistantRepository {
  /// [turns]: the conversation so far, the shopper's newest message last. [currency]: the shopper's display currency
  /// (budgets such as "under 30" are read in it). [lang]: the app language.
  Future<AssistantAnswer> ask(List<AssistantTurn> turns, {required String currency, required String lang});
}
