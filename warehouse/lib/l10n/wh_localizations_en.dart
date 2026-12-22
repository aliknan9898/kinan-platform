// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'wh_localizations.dart';

// ignore_for_file: type=lint

/// The translations for English (`en`).
class WhLocalizationsEn extends WhLocalizations {
  WhLocalizationsEn([String locale = 'en']) : super(locale);

  @override
  String get appTitle => 'KINAN Warehouse';

  @override
  String get configError => 'This build has no server address. Reinstall the app.';

  @override
  String get staffSignIn => 'Warehouse sign-in';

  @override
  String get staffOnly => 'For the Kinan warehouse team. Use the email and password your manager gave you.';

  @override
  String get email => 'Email';

  @override
  String get password => 'Password';

  @override
  String get signIn => 'Sign in';

  @override
  String get notStaff => 'This account is not a warehouse account.';

  @override
  String get tabDashboard => 'Dashboard';

  @override
  String get tabReceive => 'Receive';

  @override
  String get tabScan => 'Scan';

  @override
  String get tabInventory => 'Inventory';

  @override
  String get tabDispatch => 'Dispatch';

  @override
  String get tabSettings => 'Settings';

  @override
  String get preferences => 'Preferences';

  @override
  String get language => 'Language';

  @override
  String get theme => 'Appearance';

  @override
  String get light => 'Light';

  @override
  String get dark => 'Dark';

  @override
  String signedInAs(String email) {
    return 'Signed in as $email';
  }

  @override
  String get signOut => 'Sign out';

  @override
  String get legal => 'Legal';

  @override
  String get privacy => 'Privacy';

  @override
  String get roleOwner => 'Owner';

  @override
  String get roleAdmin => 'Administrator';

  @override
  String get roleWarehouse => 'Warehouse staff';

  @override
  String get countExpected => 'Parcels on the way';

  @override
  String get countInStock => 'On the shelves';

  @override
  String get countReady => 'Orders ready to ship';

  @override
  String get countUnmatched => 'Parcels without an order';

  @override
  String get countQcFailed => 'Failed quality check';

  @override
  String get recentShipments => 'Recent shipments';

  @override
  String get noShipments => 'No shipments yet';

  @override
  String get delivered => 'Delivered';

  @override
  String get shipped => 'Shipped';

  @override
  String get trackingNumber => 'Tracking number';

  @override
  String get scanOrType => 'Scan or type';

  @override
  String get scanWithCamera => 'Scan with camera';

  @override
  String get cameraDenied => 'Camera access is off. Allow it in the phone\'s settings, or type the code or use a scanner.';

  @override
  String get cameraUnavailable => 'The camera is not available. Type the code or use a scanner.';

  @override
  String get alreadyReceived => 'Already received';

  @override
  String get receivedMatched => 'Received';

  @override
  String get receivedUnmatched => 'No order found';

  @override
  String get receivedQcFailed => 'Received, check failed';

  @override
  String get updateRecord => 'Update this record';

  @override
  String get nextStoreMore => 'Store it: more parcels for this order are on the way';

  @override
  String get nextUnmatched => 'Put it on the unmatched shelf and link it to an order';

  @override
  String get nextQcFailed => 'Keep it apart: quality check failed';

  @override
  String get nextWaitBuyer => 'Wait for the buyer to approve the inspection photos';

  @override
  String get nextTakePhotos => 'Take inspection photos for the requested items';

  @override
  String get nextShip => 'All parcels are here: pack and ship the order';

  @override
  String get scanTitle => 'Quick receive';

  @override
  String get scanHelp =>
      'Each scan receives the parcel with the quality check passed. Use Receive for a shelf, weight or a damaged parcel.';

  @override
  String get receiveParcel => 'Receive parcel';

  @override
  String scannedThisSession(int count) {
    return '$count parcels received in this session';
  }

  @override
  String get receiveTitle => 'Receive a parcel';

  @override
  String get shelf => 'Shelf';

  @override
  String get weightGrams => 'Weight';

  @override
  String get qualityCheck => 'Quality check';

  @override
  String get qcPass => 'Passed';

  @override
  String get qcFail => 'Failed';

  @override
  String get noteOptional => 'Note (optional)';

  @override
  String get damageNote => 'What is wrong with it?';

  @override
  String get enterTracking => 'Enter or scan the tracking number';

  @override
  String get weightRange => 'Weight must be between 1 and 70000 g';

  @override
  String get describeProblem => 'Describe the problem before receiving a failed parcel';

  @override
  String get expectedParcels => 'Parcels on the way';

  @override
  String get noExpected => 'No parcels are expected';

  @override
  String get searchInventory => 'Tracking, item, shelf or order';

  @override
  String get all => 'All';

  @override
  String get needsAttention => 'Needs attention';

  @override
  String get shelvesEmpty => 'The shelves are empty';

  @override
  String get noMatches => 'Nothing matches';

  @override
  String get unmatched => 'No order';

  @override
  String get onShelf => 'On shelf';

  @override
  String get linkToOrder => 'Link to an order';

  @override
  String get noOpenOrders => 'No open orders';

  @override
  String get linked => 'Parcel linked to the order';

  @override
  String parcelsOf(int received, int total) {
    return '$received of $total parcels';
  }

  @override
  String get readyToShip => 'Ready to ship';

  @override
  String get nothingReady => 'No order is ready yet';

  @override
  String get collecting => 'Waiting for parcels';

  @override
  String get nothingCollecting => 'No order is waiting';

  @override
  String get onTheWay => 'Shipped, not yet delivered';

  @override
  String get markDelivered => 'Mark delivered';

  @override
  String get markDeliveredTitle => 'Mark this shipment delivered?';

  @override
  String get markDeliveredBody =>
      'Do this only when the carrier confirms delivery. The buyer is told, and the seller\'s earnings for it become payable.';

  @override
  String get deliveredDone => 'Marked delivered';

  @override
  String get photosRequested => 'The buyer asked for inspection photos';

  @override
  String photosSent(int count) {
    return '$count inspection photos sent';
  }

  @override
  String get takePhotos => 'Take photos';

  @override
  String get shipOrder => 'Ship order';

  @override
  String get carrier => 'Carrier';

  @override
  String get sameBox => 'Same box as';

  @override
  String get confirmShipped => 'Record shipment';

  @override
  String get carrierAndTracking => 'Enter the carrier and the tracking number';

  @override
  String get shippedDone => 'Shipment recorded. The buyer can track it now.';
}
