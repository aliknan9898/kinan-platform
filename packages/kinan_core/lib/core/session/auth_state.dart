// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

/// The signed-in customer as the app needs it (subset of the backend's `publicUser`). Pure Dart.
class SessionUser {
  const SessionUser({required this.id, required this.email, required this.name, required this.role, this.avatar});

  factory SessionUser.fromJson(Map<String, dynamic> j) => SessionUser(
    id: '${j['id'] ?? ''}',
    email: j['email'] is String ? j['email'] as String : '',
    name: j['name'] is String ? j['name'] as String : '',
    role: j['role'] is String ? j['role'] as String : 'buyer',
    avatar: j['avatar'] is String ? j['avatar'] as String : null,
  );

  final String id;
  final String email;
  final String name;
  final String role;

  /// The picture of the Google / Facebook account they signed in with (https), or null.
  final String? avatar;

  SessionUser copyWith({String? name}) => SessionUser(id: id, email: email, name: name ?? this.name, role: role, avatar: avatar);

  Map<String, dynamic> toJson() => {'id': id, 'email': email, 'name': name, 'role': role, 'avatar': ?avatar};

  @override
  bool operator ==(Object other) =>
      other is SessionUser && other.id == id && other.email == email && other.name == name && other.role == role && other.avatar == avatar;
  @override
  int get hashCode => Object.hash(id, email, name, role, avatar);
  @override
  String toString() => 'SessionUser(id: $id)'; // no personal data in logs
}

/// The app's three session states (guest-first, App Store Guideline 5.1.1(v)).
///
/// * [GuestState]: nobody signed in. Catalogue, search, product pages, DDP shipping quotes and the local cart all work.
/// * [AuthenticatedState]: a customer session exists; checkout, orders, returns and account screens are open.
/// * [ExpiredState]: the server ended the session (or it timed out). Behaves like guest for browsing; the UI offers
///   "sign in again" and may greet [ExpiredState.previousUser]. Never blocks the catalogue.
sealed class AuthState {
  const AuthState();

  /// True only with a live customer session.
  bool get isSignedIn => this is AuthenticatedState;

  /// Every state may browse, quote shipping and keep a cart.
  bool get canBrowse => true;

  SessionUser? get user => switch (this) {
    AuthenticatedState(:final user) => user,
    _ => null,
  };
}

final class GuestState extends AuthState {
  const GuestState();
  @override
  bool operator ==(Object other) => other is GuestState;
  @override
  int get hashCode => 0;
  @override
  String toString() => 'GuestState';
}

final class AuthenticatedState extends AuthState {
  const AuthenticatedState(this.user);
  @override
  final SessionUser user;
  @override
  bool operator ==(Object other) => other is AuthenticatedState && other.user == user;
  @override
  int get hashCode => user.hashCode;
  @override
  String toString() => 'AuthenticatedState($user)';
}

final class ExpiredState extends AuthState {
  const ExpiredState([this.previousUser]);
  final SessionUser? previousUser;
  @override
  bool operator ==(Object other) => other is ExpiredState && other.previousUser == previousUser;
  @override
  int get hashCode => Object.hash('expired', previousUser);
  @override
  String toString() => 'ExpiredState';
}
