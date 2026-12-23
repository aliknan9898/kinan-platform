// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

/// A screen the app can open from a link or a notification tap. Built only by the deep-link parser, which validates
/// every value against an allowlist; screens never receive raw URLs.
sealed class AppRoute {
  const AppRoute();

  /// Named route in the app's route table (lib/routing/app_routes.dart).
  String get name;

  /// Order-related screens need the customer's session; catalogue screens are open to guests (5.1.1(v)).
  bool get requiresSignIn;
}

final class HomeRoute extends AppRoute {
  const HomeRoute();
  @override
  String get name => '/';
  @override
  bool get requiresSignIn => false;
  @override
  bool operator ==(Object other) => other is HomeRoute;
  @override
  int get hashCode => 0;
}

final class ProductRoute extends AppRoute {
  const ProductRoute(this.listingId);
  final String listingId;
  @override
  String get name => '/product';
  @override
  bool get requiresSignIn => false;
  @override
  bool operator ==(Object other) => other is ProductRoute && other.listingId == listingId;
  @override
  int get hashCode => listingId.hashCode;
}

final class ShopRoute extends AppRoute {
  const ShopRoute(this.shopId);
  final String shopId;
  @override
  String get name => '/shop';
  @override
  bool get requiresSignIn => false;
  @override
  bool operator ==(Object other) => other is ShopRoute && other.shopId == shopId;
  @override
  int get hashCode => shopId.hashCode;
}

/// A department or seasonal shop (`/x/<id>`), optionally one aisle of it.
final class CollectionRoute extends AppRoute {
  const CollectionRoute(this.collectionId, {this.group});
  final String collectionId;
  final String? group;
  @override
  String get name => '/collection';
  @override
  bool get requiresSignIn => false;
  @override
  bool operator ==(Object other) => other is CollectionRoute && other.collectionId == collectionId && other.group == group;
  @override
  int get hashCode => Object.hash(collectionId, group);
}

/// Today's deals (`/deals`).
final class DealsRoute extends AppRoute {
  const DealsRoute();
  @override
  String get name => '/deals';
  @override
  bool get requiresSignIn => false;
  @override
  bool operator ==(Object other) => other is DealsRoute;
  @override
  int get hashCode => 1;
}

final class OrderRoute extends AppRoute {
  const OrderRoute(this.orderId);
  final String orderId;
  @override
  String get name => '/order';
  @override
  bool get requiresSignIn => true;
  @override
  bool operator ==(Object other) => other is OrderRoute && other.orderId == orderId;
  @override
  int get hashCode => orderId.hashCode;
}

/// Consolidation group status (`GRP-XXXXXX`): several orders shipped together from the hub.
final class ConsolidationGroupRoute extends AppRoute {
  const ConsolidationGroupRoute(this.groupCode, {this.orderId});
  final String groupCode;
  final String? orderId;
  @override
  String get name => '/group';
  @override
  bool get requiresSignIn => true;
  @override
  bool operator ==(Object other) => other is ConsolidationGroupRoute && other.groupCode == groupCode && other.orderId == orderId;
  @override
  int get hashCode => Object.hash(groupCode, orderId);
}

/// International DDP shipping carriers whose milestones the backend tracks.
enum Carrier { eub, sfc, fourPx }

/// A tracking milestone for an order's international parcel.
final class ShipmentTrackingRoute extends AppRoute {
  const ShipmentTrackingRoute({required this.orderId, this.carrier, this.trackingNumber});
  final String orderId;
  final Carrier? carrier;
  final String? trackingNumber;
  @override
  String get name => '/tracking';
  @override
  bool get requiresSignIn => true;
  @override
  bool operator ==(Object other) =>
      other is ShipmentTrackingRoute && other.orderId == orderId && other.carrier == carrier && other.trackingNumber == trackingNumber;
  @override
  int get hashCode => Object.hash(orderId, carrier, trackingNumber);
}

/// A return / refund (`RMA-XXXXXXXX`).
final class ReturnRoute extends AppRoute {
  const ReturnRoute(this.rmaCode, {this.orderId});
  final String rmaCode;
  final String? orderId;
  @override
  String get name => '/return';
  @override
  bool get requiresSignIn => true;
  @override
  bool operator ==(Object other) => other is ReturnRoute && other.rmaCode == rmaCode && other.orderId == orderId;
  @override
  int get hashCode => Object.hash(rmaCode, orderId);
}
