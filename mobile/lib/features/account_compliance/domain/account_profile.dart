// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

/// One delivery address of the customer's address book (`/api/buyer/addresses`). Kept on the server only.
class SavedAddress {
  const SavedAddress({
    this.id,
    this.label = '',
    required this.name,
    required this.phone,
    required this.countryCode,
    required this.city,
    required this.line1,
    this.line2 = '',
    this.postalCode = '',
    this.state = '',
  });

  /// Null for a new address: the backend assigns `adr_…`.
  final String? id;
  final String label;
  final String name;
  final String phone;
  final String countryCode;
  final String city;
  final String line1;
  final String line2;
  final String postalCode;
  final String state;

  /// What the backend requires (name, phone, country, city, street).
  bool get isComplete => [name, phone, city, line1].every((v) => v.trim().isNotEmpty) && RegExp(r'^[A-Z]{2}$').hasMatch(countryCode);

  Map<String, Object?> toJson() => {
    'id': ?id,
    'label': label.trim(),
    'name': name.trim(),
    'phone': phone.trim(),
    'country_code': countryCode.trim().toUpperCase(),
    'city': city.trim(),
    'line1': line1.trim(),
    'line2': line2.trim(),
    'postal_code': postalCode.trim(),
    'state': state.trim(),
  };
}

/// The address book and which address orders ship to.
class AddressBook {
  const AddressBook({this.addresses = const [], this.selected});
  final List<SavedAddress> addresses;
  final String? selected;

  /// At most 10 addresses (the backend keeps the first 10).
  static const max = 10;
}

/// Account self-service for a signed-in customer (website: Account → Profile and security, Delivery addresses).
abstract interface class AccountProfileRepository {
  Future<void> rename(String name);

  /// Preferred language for the shop's e-mails ('en' / 'ar').
  Future<void> setLanguage(String lang);

  /// Other devices are signed out; this one stays signed in. A wrong [current] password is an [ApiException] with
  /// status 401 that does NOT end the session.
  Future<void> changePassword({required String current, required String next});

  /// The customer's Kinan ID (`KN` + 8 characters), one for every Kinan app; null when the account has none.
  Future<String?> kinanId();

  /// Whether the weekly offers message comes to the app (its e-mail is a separate choice, made on the website).
  Future<bool> weeklyOffers();

  /// Allows or stops the weekly offers message in the app; answers with what the server stored.
  Future<bool> setWeeklyOffers(bool on);

  Future<AddressBook> addresses();

  /// Replaces the whole book (the backend keeps it in one write) and chooses [selected] for shipping.
  Future<AddressBook> saveAddresses(List<SavedAddress> addresses, {String? selected});
}
