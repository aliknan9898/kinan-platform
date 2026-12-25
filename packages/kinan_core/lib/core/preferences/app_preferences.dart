// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:convert';
import 'dart:async';

import 'package:flutter/widgets.dart' show WidgetsBinding;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart' show ThemeMode;

/// Device choices the website keeps in localStorage — light / dark (`kinan_theme`), language, and the confirmed
/// delivery country (`kinan_country`). None of them is personal data, so they stay after sign-out exactly as on the
/// website (they are not in the sign-out erasers).
abstract interface class PreferencesStore {
  Future<Map<String, String>> readAll(Set<String> keys);
  Future<void> write(String key, String? value);
}

/// In-memory store for tests.
class MemoryPreferencesStore implements PreferencesStore {
  MemoryPreferencesStore([Map<String, String>? values]) : values = {...?values};
  final Map<String, String> values;
  @override
  Future<Map<String, String>> readAll(Set<String> keys) async => {
    for (final k in keys)
      if (values[k] != null) k: values[k]!,
  };
  @override
  Future<void> write(String key, String? value) async => value == null ? values.remove(key) : values[key] = value;
}

/// What was saved, read once before the first frame (no light→dark flash on start).
class SavedPreferences {
  const SavedPreferences({
    this.theme,
    this.language,
    this.country,
    this.currency,
    this.recent,
    this.push,
    this.onboarded = true,
    this.aiConsent = false,
  });
  final String? theme;
  final String? language;
  final String? country;
  final String? currency, recent, push;

  /// Whether the first-launch onboarding (Shop A1) was seen. A fresh install reads false; a phone that already saved any
  /// other choice is an existing customer and never sees it. Defaults to true so a missing store shows no onboarding.
  final bool onboarded;

  /// Whether the customer agreed that the shop's AI search sends messages and photos to outside AI services.
  final bool aiConsent;

  static const keys = {
    'kinan_theme',
    'kinan_lang',
    'kinan_country',
    'kinan_currency',
    'kinan_recent_q',
    'kinan_push',
    'kinan_onboarded',
    'kinan_ai_ok',
  };

  static Future<SavedPreferences> load(PreferencesStore store) async {
    try {
      final v = await store.readAll(keys);
      return SavedPreferences(
        currency: v['kinan_currency'],
        recent: v['kinan_recent_q'],
        push: v['kinan_push'],
        theme: v['kinan_theme'],
        language: v['kinan_lang'],
        country: v['kinan_country'],
        onboarded: v.isNotEmpty,
        aiConsent: v['kinan_ai_ok'] == '1',
      );
    } catch (_) {
      return const SavedPreferences();
    }
  }
}

/// First-launch onboarding (Shop A1): shown once, then remembered (`kinan_onboarded`).
final onboardingDoneProvider = NotifierProvider<OnboardingController, bool>(OnboardingController.new);

class OnboardingController extends Notifier<bool> {
  @override
  bool build() => ref.read(savedPreferencesProvider).onboarded;

  void finish() {
    if (state) return;
    state = true;
    unawaited(ref.read(preferencesStoreProvider).write('kinan_onboarded', '1').catchError((Object _) {}));
  }
}

/// App Store 5.1.2(i): nothing goes to an outside AI service before the customer agreed. Asked once, then remembered.
final aiConsentProvider = NotifierProvider<AiConsentController, bool>(AiConsentController.new);

class AiConsentController extends Notifier<bool> {
  @override
  bool build() => ref.read(savedPreferencesProvider).aiConsent;

  void agree() {
    state = true;
    unawaited(ref.read(preferencesStoreProvider).write('kinan_ai_ok', '1').catchError((Object _) {}));
  }

  /// At sign-out: the next person on this phone is asked again.
  Future<void> clear() {
    state = false;
    return ref.read(preferencesStoreProvider).write('kinan_ai_ok', null);
  }
}

final preferencesStoreProvider = Provider<PreferencesStore>((ref) => throw StateError('Override preferencesStoreProvider'));
final savedPreferencesProvider = Provider<SavedPreferences>((ref) => const SavedPreferences());

/// Light by default, like the website (it does not follow the system setting); the switch is remembered.
final themeModeProvider = NotifierProvider<ThemeModeController, ThemeMode>(ThemeModeController.new);

class ThemeModeController extends Notifier<ThemeMode> {
  @override
  ThemeMode build() => ref.read(savedPreferencesProvider).theme == 'dark' ? ThemeMode.dark : ThemeMode.light;

  bool get isDark => state == ThemeMode.dark;

  void toggle() => set(isDark ? ThemeMode.light : ThemeMode.dark);

  void set(ThemeMode mode) {
    state = mode == ThemeMode.dark ? ThemeMode.dark : ThemeMode.light;
    unawaited(ref.read(preferencesStoreProvider).write('kinan_theme', isDark ? 'dark' : 'light').catchError((Object _) {}));
  }
}

/// The customer's language for screens and backend texts (`X-Kinan-Lang`): `en` or `ar`. Follows the phone until the
/// customer picks one in Account → Language.
final appLanguageProvider = NotifierProvider<AppLanguageController, String>(AppLanguageController.new);

class AppLanguageController extends Notifier<String> {
  static const supported = {'en', 'ar'};

  @override
  String build() {
    final saved = ref.read(savedPreferencesProvider).language;
    if (saved != null && supported.contains(saved)) return saved;
    return WidgetsBinding.instance.platformDispatcher.locale.languageCode == 'ar' ? 'ar' : 'en';
  }

  void set(String lang) {
    if (!supported.contains(lang)) return;
    state = lang;
    unawaited(ref.read(preferencesStoreProvider).write('kinan_lang', lang).catchError((Object _) {}));
  }
}

/// The delivery country the customer confirmed (ISO alpha-2), or null: then the catalogue shows product prices without
/// shipping ("Product price · shipping excluded"), as on the website before a country is chosen.
final deliveryCountryProvider = NotifierProvider<DeliveryCountryController, String?>(DeliveryCountryController.new);

class DeliveryCountryController extends Notifier<String?> {
  static final _code = RegExp(r'^[A-Z]{2}$');

  @override
  String? build() {
    final saved = ref.read(savedPreferencesProvider).country;
    return saved != null && _code.hasMatch(saved) ? saved : null;
  }

  void set(String? code) {
    final c = code?.toUpperCase();
    if (c != null && !_code.hasMatch(c)) return;
    state = c;
    unawaited(ref.read(preferencesStoreProvider).write('kinan_country', c).catchError((Object _) {}));
  }
}

final recentSearchProvider = NotifierProvider<RecentSearches, List<String>>(RecentSearches.new);

class RecentSearches extends Notifier<List<String>> {
  Future<void>? pending;
  @override
  List<String> build() {
    try {
      final raw = jsonDecode(ref.read(savedPreferencesProvider).recent ?? '[]');
      return raw is List ? raw.whereType<String>().take(6).toList() : [];
    } on FormatException {
      return [];
    }
  }

  Future<void> _save(String? value) {
    final store = ref.read(preferencesStoreProvider);
    pending = pending?.catchError((Object _) {}).then((_) => store.write('kinan_recent_q', value)) ?? store.write('kinan_recent_q', value);
    return pending!;
  }

  void add(String q) {
    state = [q, ...state.where((x) => x != q)].take(6).toList();
    unawaited(_save(jsonEncode(state)).catchError((Object _) {}));
  }

  Future<void> clear() {
    state = [];
    return _save(null);
  }
}
