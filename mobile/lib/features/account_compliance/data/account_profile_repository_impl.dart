// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import '../../../core/network/kinan_api_client.dart';
import '../domain/account_profile.dart';

class AccountProfileRepositoryImpl implements AccountProfileRepository {
  AccountProfileRepositoryImpl(this._api);
  final KinanApiClient _api;

  @override
  Future<void> rename(String name) => _api.patchObject(KinanPaths.profile, {'name': name.trim()}, (_) {});

  @override
  Future<void> setLanguage(String lang) => _api.patchObject(KinanPaths.profile, {'lang': lang}, (_) {});

  @override
  Future<void> changePassword({required String current, required String next}) =>
      _api.postObject(KinanPaths.password, {'current': current, 'password': next}, (_) {}, credentialCheck: true);

  @override
  Future<String?> kinanId() => _api.getObject(KinanPaths.kinanId, (r) => r.strOrNull('kinan_id'));

  @override
  Future<bool> weeklyOffers() => _api.getObject(KinanPaths.weeklyOffers, (r) => r.flag('app'));

  @override
  Future<bool> setWeeklyOffers(bool on) => _api.putObject(KinanPaths.weeklyOffers, {'app': on}, (r) => r.flag('app'));

  @override
  Future<AddressBook> addresses() => _api.getObject(KinanPaths.addresses, _book);

  @override
  Future<AddressBook> saveAddresses(List<SavedAddress> addresses, {String? selected}) => _api.putObject(KinanPaths.addresses, {
    'addresses': [for (final a in addresses.take(AddressBook.max)) a.toJson()],
    'selected': ?selected,
  }, _book);

  static AddressBook _book(JsonReader r) => AddressBook(
    addresses: [
      for (final a in r.objects('addresses'))
        SavedAddress(
          id: a.strOrNull('id'),
          label: a.strOrNull('label') ?? '',
          name: a.strOrNull('name') ?? '',
          phone: a.strOrNull('phone') ?? '',
          countryCode: a.strOrNull('country_code') ?? '',
          city: a.strOrNull('city') ?? '',
          line1: a.strOrNull('line1') ?? '',
          line2: a.strOrNull('line2') ?? '',
          postalCode: a.strOrNull('postal_code') ?? '',
          state: a.strOrNull('state') ?? '',
        ),
    ],
    selected: r.strOrNull('selected'),
  );
}
