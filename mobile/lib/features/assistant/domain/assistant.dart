// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import '../../../core/money/money.dart';

enum AssistantRole { user, assistant }

class AssistantItem {
  const AssistantItem({required this.id, required this.title, required this.price, this.titleAr, this.imageUrl, this.why});
  final String id;
  final String title;
  final String? titleAr;
  final Money price;
  final String? imageUrl;
  final String? why;

  String titleFor(String lang) => lang == 'ar' && titleAr != null ? titleAr! : title;
}

class AssistantMessage {
  const AssistantMessage(this.role, this.text, {this.items = const []});
  final AssistantRole role;
  final String text;
  final List<AssistantItem> items;
}

abstract interface class AssistantRepository {
  Future<AssistantMessage> chat(List<AssistantMessage> messages, {required String currency, required String lang, required String key});
}

/// The backend accepts the latest eight messages, each at most 600 characters.
class AskAssistant {
  const AskAssistant(this.repository);
  final AssistantRepository repository;

  Future<AssistantMessage> call(List<AssistantMessage> messages, {required String currency, required String lang, required String key}) =>
      repository.chat(messages.skip(messages.length > 8 ? messages.length - 8 : 0).toList(), currency: currency, lang: lang, key: key);
}
