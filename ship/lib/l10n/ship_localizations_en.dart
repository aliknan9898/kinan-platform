// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'ship_localizations.dart';

// ignore_for_file: type=lint

/// The translations for English (`en`).
class ShipLocalizationsEn extends ShipLocalizations {
  ShipLocalizationsEn([String locale = 'en']) : super(locale);

  @override
  String get appTitle => 'Kinan Ship';

  @override
  String get brandShip => 'Ship';

  @override
  String get configError => 'This copy of Kinan Ship was built for a different server. Install the official app.';

  @override
  String get demoNotice => 'Preview: the carriers and prices are examples, not real offers.';

  @override
  String get sendParcel => 'Send a parcel';

  @override
  String get from => 'From';

  @override
  String get to => 'To';

  @override
  String get country => 'Country';

  @override
  String get city => 'Town or city';

  @override
  String get postcodeOptional => 'Postcode (optional)';

  @override
  String get swap => 'Swap the two places';

  @override
  String get addParcel => 'Add another parcel';

  @override
  String get removeParcel => 'Remove this parcel';

  @override
  String parcelN(num n) {
    return 'Parcel $n';
  }

  @override
  String get weightKg => 'Weight (kg)';

  @override
  String get lengthCm => 'Length (cm)';

  @override
  String get widthCm => 'Width (cm)';

  @override
  String get heightCm => 'Height (cm)';

  @override
  String get whatInside => 'What is inside';

  @override
  String get goodsDescription => 'Description of the goods';

  @override
  String get goodsValue => 'Value of the goods (€)';

  @override
  String get goodsItems => 'Kinds of goods';

  @override
  String get customsNote => 'Needed for customs. Kinan pays the import duty and tax, so the receiver pays nothing on delivery.';

  @override
  String get compare => 'Compare prices';

  @override
  String get comparing => 'Comparing prices…';

  @override
  String get offersTitle => 'Delivery offers';

  @override
  String get fillIn => 'Fill in the shipment to see prices and delivery times.';

  @override
  String get noOffers => 'No carrier offers door-to-door delivery with duties paid for this shipment. Try smaller or lighter parcels.';

  @override
  String offersCount(num count, String kg) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count offers', one: '1 offer');
    return '$_temp0 · charged weight $kg kg';
  }

  @override
  String get lowestPrice => 'Lowest price';

  @override
  String get fastest => 'Fastest delivery';

  @override
  String get termsAll => 'Each offer has its own shipping terms: they say who pays import duty and tax.';

  @override
  String get included => 'Included';

  @override
  String get notIncluded => 'Not included';

  @override
  String get notConfirmed => 'Not confirmed';

  @override
  String get dropOff => 'You hand the parcel in at the post office';

  @override
  String get collectionNotConfirmed => 'Collection from the sender is not confirmed';

  @override
  String get cannotBookYet => 'Cannot be booked yet';

  @override
  String get bookOnWebsite => 'Book this offer on the website';

  @override
  String get bestValue => 'Best value';

  @override
  String get acceptDuties =>
      'I understand that import duty and tax are not included: the receiver may have to pay them, and a customs fee, on delivery.';

  @override
  String get acceptExw => 'I understand that I must arrange and pay for the services that are not included.';

  @override
  String get dutiesEstimated => 'Duty and tax are estimated for ordinary goods; Kinan covers any difference.';

  @override
  String get shipping => 'Shipping';

  @override
  String get dutiesTaxes => 'Duties and taxes';

  @override
  String get total => 'Total';

  @override
  String get doorToDoor => 'Door to door: collected from the sender, delivered to the receiver';

  @override
  String workingDays(num min) {
    String _temp0 = intl.Intl.pluralLogic(min, locale: localeName, other: '$min working days', one: '1 working day');
    return '$_temp0';
  }

  @override
  String workingDaysRange(num min, num max) {
    return '$min–$max working days';
  }

  @override
  String get chooseOffer => 'Choose this offer';

  @override
  String get chosen => 'Chosen';

  @override
  String get bookTitle => 'Book this offer';

  @override
  String get sender => 'Sender';

  @override
  String get receiver => 'Receiver';

  @override
  String get fullName => 'Full name';

  @override
  String get phone => 'Phone with country code';

  @override
  String get email => 'Email';

  @override
  String get emailOptional => 'Email (optional)';

  @override
  String get street => 'Street and house number';

  @override
  String get flat => 'Flat, floor (optional)';

  @override
  String get postcode => 'Postcode';

  @override
  String get noProhibited =>
      'The parcel has no prohibited or dangerous goods (batteries on their own, liquids that burn, weapons, cash, medicines without a prescription).';

  @override
  String get acceptTerms => 'I accept the terms and the privacy notice.';

  @override
  String get readTerms => 'Terms';

  @override
  String get readPrivacy => 'Privacy notice';

  @override
  String get bookAndPay => 'Book and pay';

  @override
  String get yourBooking => 'Your booking';

  @override
  String get sendAnother => 'Send another parcel';

  @override
  String get stepPayment => 'Payment';

  @override
  String get stepPaid => 'Paid';

  @override
  String get stepBooked => 'Carrier booked';

  @override
  String get stepDelivered => 'Delivered';

  @override
  String get reference => 'Reference';

  @override
  String get termsShort => 'Compare carriers, prices and shipping terms.';

  @override
  String get followParcel => 'Follow the parcel';

  @override
  String get printLabel => 'Print the label';

  @override
  String get labelHint => 'Stick the label on the parcel before the carrier comes.';

  @override
  String get collection => 'The carrier will collect the parcel from your address. Collection number:';

  @override
  String get invoice => 'Download the invoice (PDF)';

  @override
  String get bookingCarrier => 'We are booking the carrier. You will get the label and the collection day by email.';

  @override
  String get payNow => 'Pay now';

  @override
  String get payNowHint => 'Payment opens Stripe\'s secure page in the browser. Come back here and refresh when you have paid.';

  @override
  String get demoPay => 'Pay (test, no money)';

  @override
  String get demoPayHint => 'Card payments are not switched on here, so this test payment is used.';

  @override
  String get refresh => 'Refresh';

  @override
  String get shipmentUpdates => 'Shipment updates';

  @override
  String get myBookings => 'My bookings';

  @override
  String get noBookings => 'Bookings you make in this app appear here.';

  @override
  String get forgetBooking => 'Remove from this phone';

  @override
  String get openingSoon => 'Opening soon';

  @override
  String get soonTitle => 'Send a parcel with the carrier that suits you';

  @override
  String get soonBody => 'Kinan Ship will let you enter a shipment once, then compare carriers by price and delivery time.';

  @override
  String get staffSignIn => 'Staff sign-in';

  @override
  String get staffOnly => 'Kinan Ship is open to Kinan staff only for now.';

  @override
  String get notAllowed =>
      'This account cannot open Kinan Ship yet. The staff preview must be on, for an admin, procurement, finance, support or warehouse account.';

  @override
  String get signIn => 'Sign in';

  @override
  String get password => 'Password';

  @override
  String get signOut => 'Sign out';

  @override
  String get account => 'Account';

  @override
  String get settings => 'Settings';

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
  String get legal => 'Legal notice';

  @override
  String get privacy => 'Privacy';

  @override
  String signedInAs(String email) {
    return 'Signed in as $email';
  }

  @override
  String get footer => '© 2026 KINAN COMMERCE LTD. All rights reserved. Company no. 17613327.';

  @override
  String get noConnection => 'No connection. Check the internet and try again.';

  @override
  String get somethingWrong => 'Something went wrong. Try again.';

  @override
  String get checkShipment => 'Check the shipment details';

  @override
  String get checkBooking => 'Check the booking details';

  @override
  String get fileNotPdf => 'The file could not be opened.';

  @override
  String upTo(num n) {
    return 'Up to $n parcels per shipment';
  }

  @override
  String get visitShop => 'Visit the shop';

  @override
  String get deleteAccount => 'Delete account';

  @override
  String get deleteNote =>
      'Kinan Ship bookings are not cancelled: parcels already booked are still delivered. This phone forgets them, so keep the booking emails first.';

  @override
  String get continueWithApple => 'Continue with Apple';

  @override
  String get continueWithGoogle => 'Continue with Google';

  @override
  String get browserWaiting => 'Finish signing in in the browser, then come back here.';

  @override
  String get orEmail => 'Or with email and password';

  @override
  String get stShort => 'My storage';

  @override
  String get stTitle => 'My parcels in KINAN warehouses';

  @override
  String get stEmpty => 'No parcels in our warehouses yet.';

  @override
  String get stSend => 'Send it';

  @override
  String get stReady => 'Ready to send';

  @override
  String get stBooked => 'Booked with Kinan Ship';

  @override
  String get stService => 'A service is in progress';

  @override
  String get stMeasure => 'The warehouse has to measure it first';

  @override
  String get stRepack => 'The warehouse is repacking it';

  @override
  String get stSupport => 'Write to support';

  @override
  String get stRepackAll => 'We repack every parcel in KINAN packaging before it leaves.';

  @override
  String get stInspection => 'Photo inspection';

  @override
  String get stInspectionText => 'We open one parcel, check it and send you photos.';

  @override
  String get stCombine => 'Combine into one box';

  @override
  String get stCombineText => 'We put 2 or more parcels in one box, so you pay shipping once.';

  @override
  String get stPerParcel => 'per parcel';

  @override
  String get stFree => 'Free';

  @override
  String get stContinue => 'Continue';

  @override
  String get stChooseOne => 'Choose one parcel';

  @override
  String get stChooseMore => 'Choose 2 or more parcels';

  @override
  String get stNote => 'Note for the warehouse (optional)';

  @override
  String get stServices => 'Your services';

  @override
  String get stPhoto => 'Inspection photo';

  @override
  String get stLooksRight => 'It looks right';

  @override
  String get stWrong => 'Something is wrong';

  @override
  String get stWhatWrong => 'What is wrong?';

  @override
  String get stSendTeam => 'Send to our team';

  @override
  String get stCancelAsked => 'You asked to cancel. Our team cancels it and refunds you.';

  @override
  String get stCancelService => 'Cancel this service';

  @override
  String get stCancelServiceAsk => 'Cancel this service?';

  @override
  String get stKeep => 'Keep it';

  @override
  String get stWarehouse => 'Warehouse';

  @override
  String get coTitle => 'Collect my parcels in one box';

  @override
  String get coIntro =>
      'Buy from several shops in China and send everything to one warehouse. We wait for your parcels, put them in one box and show you the best line.';

  @override
  String get coHere => 'Parcels here:';

  @override
  String get coComing => 'On the way:';

  @override
  String get coComplete => 'Everything you were waiting for has arrived.';

  @override
  String get coWaited => 'The longest wait you chose is over.';

  @override
  String get coStorage => 'Your free storage is ending or has ended.';

  @override
  String get coFull => 'The box is full.';

  @override
  String get coFreeUntil => 'Free storage until:';

  @override
  String get coBest => 'Best line now:';

  @override
  String get coSave => 'In one box you save about';

  @override
  String get coLeaves => 'Leaves:';

  @override
  String get coEstimate => 'Estimate for shipping only. You see the exact price before you pay.';

  @override
  String get coPack => 'Pack them in one box';

  @override
  String get coLine => 'Choose a shipping line';

  @override
  String get coStop => 'Stop collecting';

  @override
  String get coStopAsk => 'Stop collecting? Your parcels stay in the warehouse.';

  @override
  String get coDeliverTo => 'Deliver to';

  @override
  String get coHowMany => 'How many parcels? (optional)';

  @override
  String get coLongest => 'Longest wait in days';

  @override
  String get coStart => 'Start collecting';

  @override
  String get storedParcel => 'A parcel in our storage';

  @override
  String get storedNote => 'Our warehouse weighed and measured this parcel and hands it to the carrier.';

  @override
  String get storedOther => 'Send another parcel instead';

  @override
  String get storedSender => 'The sender is our warehouse. We email you the invoice and the tracking number.';

  @override
  String get storedHandover => 'Our warehouse hands the parcel to the carrier';

  @override
  String get kinanWarehouse => 'Kinan warehouse';

  @override
  String get noWarehouse => 'None';

  @override
  String get cancelBooking => 'Cancel this booking';

  @override
  String get cancelBookingAsk => 'Cancel this booking?';

  @override
  String get cancelBookingAsked => 'You asked to cancel. Our team cancels the booking and refunds you.';
}
