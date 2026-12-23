// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'warehouse_localizations.dart';

// ignore_for_file: type=lint

/// The translations for English (`en`).
class WarehouseLocalizationsEn extends WarehouseLocalizations {
  WarehouseLocalizationsEn([String locale = 'en']) : super(locale);

  @override
  String get appTitle => 'Kinan Warehouse';

  @override
  String get brandName => 'Warehouse · China';

  @override
  String get configError => 'This copy of Kinan Warehouse was built for a different server. Install the official app.';

  @override
  String get footer => '© 2026 KINAN COMMERCE LTD. All rights reserved. Company no. 17613327.';

  @override
  String get signInTitle => 'Sign in to the warehouse';

  @override
  String get signInHint => 'For warehouse staff and the Kinan admin.';

  @override
  String get continueWithGoogle => 'Continue with Google';

  @override
  String get googleOwner => 'Google sign-in is for the owner. Staff use their email and password.';

  @override
  String get googleWaiting => 'Finish signing in with Google in the browser, then come back here.';

  @override
  String get orEmail => 'or with email';

  @override
  String get email => 'Email';

  @override
  String get password => 'Password';

  @override
  String get signIn => 'Sign in';

  @override
  String get forgotPassword => 'Forgot your password?';

  @override
  String get noWarehouseAccess => 'This account has no warehouse access';

  @override
  String get account => 'Account';

  @override
  String get signOut => 'Sign out';

  @override
  String get settings => 'Settings';

  @override
  String get language => 'Language';

  @override
  String get theme => 'Appearance';

  @override
  String get light => 'Light';

  @override
  String get dark => 'Dark';

  @override
  String get legal => 'Legal notice';

  @override
  String get privacy => 'Privacy';

  @override
  String get operations => 'Warehouse operations';

  @override
  String get refresh => 'Refresh warehouse';

  @override
  String get loadingData => 'Loading warehouse data…';

  @override
  String lastUpdated(String time) {
    return 'Last updated · $time';
  }

  @override
  String get refreshFailed => 'Could not refresh warehouse data. Try again.';

  @override
  String get expectedParcels => 'Expected parcels';

  @override
  String get inStock => 'In stock';

  @override
  String get readyOrders => 'Orders ready to ship';

  @override
  String get qcFailed => 'QC failed';

  @override
  String get unmatched => 'Unmatched';

  @override
  String get inTransitShipments => 'Shipments in transit';

  @override
  String get receiveParcel => 'Receive parcel';

  @override
  String get trackingNumber => 'Tracking number';

  @override
  String get trackingHint => 'Scan or type tracking number';

  @override
  String get scanCamera => 'Scan with camera';

  @override
  String get kinanId => 'Kinan ID (customer parcel)';

  @override
  String get location => 'Location';

  @override
  String get weightG => 'Weight (g)';

  @override
  String get qualityCheck => 'Quality check';

  @override
  String get qcPassed => 'QC passed';

  @override
  String get receive => 'Receive';

  @override
  String get receiveNote =>
      'Goods count as legally delivered once signed for here. After they leave this warehouse they can no longer be returned to the original seller, so inspect them before packing.';

  @override
  String get trackingRequired => 'Enter or scan the tracking number';

  @override
  String get weightInvalid => 'Weight must be in grams, between 1 and 70000 g';

  @override
  String weightSmall(String grams) {
    return '$grams g — is that right? Weights are in grams.';
  }

  @override
  String get yes => 'Yes';

  @override
  String get cancel => 'Cancel';

  @override
  String get close => 'Close';

  @override
  String get ok => 'OK';

  @override
  String get alreadyReceived => 'Already received';

  @override
  String get updateParcel => 'Update location / weight / QC';

  @override
  String get keepFirst => 'Keep the first scan';

  @override
  String get customerParcel => 'Customer parcel received';

  @override
  String get unknownParcel => 'Unknown parcel — recorded for manual matching';

  @override
  String get recordedQcFail => 'Recorded with QC failure';

  @override
  String get updated => 'Updated';

  @override
  String get received => 'Received';

  @override
  String get customer => 'Customer';

  @override
  String orderParcels(String ref, num n, num m) {
    return 'Order $ref · $n/$m parcels here';
  }

  @override
  String get noOrderLinked => 'No order linked';

  @override
  String locationIs(String place) {
    return 'location $place';
  }

  @override
  String get next => 'Next';

  @override
  String nextStoreMore(String count) {
    return 'Store it: $count more parcel(s) for this order to come';
  }

  @override
  String get queues => 'Warehouse queues';

  @override
  String get expected => 'Expected';

  @override
  String get orders => 'Orders';

  @override
  String get shipments => 'Shipments';

  @override
  String get searchQueue => 'Search this queue';

  @override
  String get status => 'Status';

  @override
  String get allStatuses => 'All statuses';

  @override
  String get clearFilters => 'Clear filters';

  @override
  String get noMatches => 'No records match these filters';

  @override
  String get noExpected => 'No expected parcels';

  @override
  String get emptyWarehouse => 'Warehouse is empty';

  @override
  String get noOrders => 'No orders';

  @override
  String get noShipments => 'No shipments';

  @override
  String get readyToShip => 'Ready to ship';

  @override
  String get awaitingParcels => 'Awaiting parcels';

  @override
  String get needsAttention => 'Needs attention';

  @override
  String get storedWait => 'Stored — wait for customer';

  @override
  String get inTransit => 'In transit';

  @override
  String get delivered => 'Delivered';

  @override
  String get carrier => 'Carrier';

  @override
  String get shop => 'Shop';

  @override
  String get order => 'Order';

  @override
  String get product => 'Product';

  @override
  String get receivedAt => 'Received at';

  @override
  String get recipient => 'Recipient';

  @override
  String get destination => 'Destination';

  @override
  String get items => 'Items';

  @override
  String get parcels => 'Parcels';

  @override
  String get shippedAt => 'Shipped at';

  @override
  String get orderId => 'Order ID';

  @override
  String get link => 'Link';

  @override
  String stepIn(num n, num m) {
    return '$n/$m in';
  }

  @override
  String get stepPhotos => 'Photos';

  @override
  String get stepChecked => 'Checked';

  @override
  String get stepPack => 'Pack & ship';

  @override
  String get extraProtection => 'Extra protection';

  @override
  String get removeBoxes => 'Remove boxes';

  @override
  String get photoRequested => 'Photo inspection requested';

  @override
  String get awaitingApproval => 'Awaiting buyer approval';

  @override
  String get buyerApproved => 'Buyer approved photos';

  @override
  String get buyerProblem => 'Buyer reported a problem';

  @override
  String get resolved => 'Resolved';

  @override
  String moreReady(String count) {
    return '+$count more ready for this customer';
  }

  @override
  String get ship => 'Ship…';

  @override
  String get addPhotos => 'Add inspection photos';

  @override
  String get replacePhotos => 'Replace inspection photos';

  @override
  String get inspectionPhotos => 'Inspection photos';

  @override
  String get takePhoto => 'Take a photo';

  @override
  String get choosePhotos => 'Choose photos';

  @override
  String get sendPhotos => 'Send photos to buyer';

  @override
  String get remove => 'Remove';

  @override
  String get maxPhotos => 'Up to 8 photos per order';

  @override
  String get photoTooLarge => 'A photo is too large';

  @override
  String get photoUnreadable => 'Could not read the photo';

  @override
  String get photosSent => 'Photos sent to the buyer';

  @override
  String shipOrder(String ref) {
    return 'Ship order $ref';
  }

  @override
  String itemsCount(String count) {
    return '$count item(s)';
  }

  @override
  String get sameBox => 'Same customer and address — put in the same box?';

  @override
  String get oneBox => 'One box costs less: the customer gets the shipping saving back automatically.';

  @override
  String get boxCm => 'Box L×W×H (cm)';

  @override
  String get length => 'Length';

  @override
  String get width => 'Width';

  @override
  String get height => 'Height';

  @override
  String get getPrices => 'Get courier prices';

  @override
  String get askingCouriers => 'Asking couriers…';

  @override
  String get orByHand => 'Or ship by hand';

  @override
  String get courierDetails => 'Courier details';

  @override
  String get courier => 'Courier';

  @override
  String get courierCost => 'Courier cost (what you paid)';

  @override
  String get costHint => 'for profit reports';

  @override
  String get shipByHand => 'Ship by hand';

  @override
  String get weightFirst => 'Enter the weight first';

  @override
  String get noPrices => 'No prices returned.';

  @override
  String arrives(String date) {
    return 'Arrives $date';
  }

  @override
  String via(String name) {
    return 'via $name';
  }

  @override
  String get priceOnly => 'Price only';

  @override
  String get buyLabel => 'Buy label';

  @override
  String get booking => 'Booking…';

  @override
  String confirmLabel(String service, String price) {
    return 'Book $service for $price? The courier will charge your account.';
  }

  @override
  String get labelUnsure =>
      'The courier did not answer in time. The label may already be booked: check the Shipments list before trying again.';

  @override
  String get shippedDone => 'Shipped ✓';

  @override
  String get printLabel => 'Print label';

  @override
  String get noLabel => 'The courier did not return a label — print it from their website.';

  @override
  String get label => 'Label';

  @override
  String cost(String amount) {
    return 'cost $amount';
  }

  @override
  String get other => 'Other';

  @override
  String get confirmDelivery => 'Confirm delivery';

  @override
  String get confirmDeliveryAsk => 'Confirm this order was delivered to the buyer?';

  @override
  String get scanBarcode => 'Scan barcode';

  @override
  String get pointCamera => 'Point the camera at the barcode on the parcel.';

  @override
  String get cameraRefused =>
      'Camera permission was refused. Allow the camera for Kinan Warehouse in the phone’s settings, or type the number.';

  @override
  String get cameraError => 'The camera could not start. Type the number or use a Bluetooth scanner.';

  @override
  String get torch => 'Light';
}
