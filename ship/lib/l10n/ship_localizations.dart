import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:material_ui/material_ui.dart' show GlobalMaterialLocalizations;
import 'package:intl/intl.dart' as intl;

import 'ship_localizations_ar.dart';
import 'ship_localizations_de.dart';
import 'ship_localizations_en.dart';
import 'ship_localizations_es.dart';
import 'ship_localizations_fr.dart';
import 'ship_localizations_it.dart';

// ignore_for_file: type=lint

/// Callers can lookup localized strings with an instance of ShipLocalizations
/// returned by `ShipLocalizations.of(context)`.
///
/// Applications need to include `ShipLocalizations.delegate()` in their app's
/// `localizationDelegates` list, and the locales they support in the app's
/// `supportedLocales` list. For example:
///
/// ```dart
/// import 'l10n/ship_localizations.dart';
///
/// return MaterialApp(
///   localizationsDelegates: ShipLocalizations.localizationsDelegates,
///   supportedLocales: ShipLocalizations.supportedLocales,
///   home: MyApplicationHome(),
/// );
/// ```
///
/// ## Update pubspec.yaml
///
/// Please make sure to update your pubspec.yaml to include the following
/// packages:
///
/// ```yaml
/// dependencies:
///   # Internationalization support.
///   flutter_localizations:
///     sdk: flutter
///   intl: any # Use the pinned version from flutter_localizations
///
///   # Rest of dependencies
/// ```
///
/// ## iOS Applications
///
/// iOS applications define key application metadata, including supported
/// locales, in an Info.plist file that is built into the application bundle.
/// To configure the locales supported by your app, you’ll need to edit this
/// file.
///
/// First, open your project’s ios/Runner.xcworkspace Xcode workspace file.
/// Then, in the Project Navigator, open the Info.plist file under the Runner
/// project’s Runner folder.
///
/// Next, select the Information Property List item, select Add Item from the
/// Editor menu, then select Localizations from the pop-up menu.
///
/// Select and expand the newly-created Localizations item then, for each
/// locale your application supports, add a new item and select the locale
/// you wish to add from the pop-up menu in the Value field. This list should
/// be consistent with the languages listed in the ShipLocalizations.supportedLocales
/// property.
abstract class ShipLocalizations {
  ShipLocalizations(String locale) : localeName = intl.Intl.canonicalizedLocale(locale.toString());

  final String localeName;

  static ShipLocalizations of(BuildContext context) {
    return Localizations.of<ShipLocalizations>(context, ShipLocalizations)!;
  }

  static const LocalizationsDelegate<ShipLocalizations> delegate = _ShipLocalizationsDelegate();

  /// A list of this localizations delegate along with the default localizations
  /// delegates.
  ///
  /// Returns a list of localizations delegates containing this delegate along with
  /// GlobalMaterialLocalizations.delegates.
  ///
  /// Additional delegates can be added by appending to this list in
  /// MaterialApp. This list does not have to be used at all if a custom list
  /// of delegates is preferred or required.
  static const List<LocalizationsDelegate<dynamic>> localizationsDelegates = <LocalizationsDelegate<dynamic>>[
    delegate,
    ...GlobalMaterialLocalizations.delegates,
  ];

  /// A list of this localizations delegate's supported locales.
  static const List<Locale> supportedLocales = <Locale>[Locale('ar'), Locale('de'), Locale('en'), Locale('es'), Locale('fr'), Locale('it')];

  /// No description provided for @appTitle.
  ///
  /// In en, this message translates to:
  /// **'Kinan Ship'**
  String get appTitle;

  /// No description provided for @brandShip.
  ///
  /// In en, this message translates to:
  /// **'Ship'**
  String get brandShip;

  /// No description provided for @configError.
  ///
  /// In en, this message translates to:
  /// **'This copy of Kinan Ship was built for a different server. Install the official app.'**
  String get configError;

  /// No description provided for @demoNotice.
  ///
  /// In en, this message translates to:
  /// **'Preview: the carriers and prices are examples, not real offers.'**
  String get demoNotice;

  /// No description provided for @sendParcel.
  ///
  /// In en, this message translates to:
  /// **'Send a parcel'**
  String get sendParcel;

  /// No description provided for @from.
  ///
  /// In en, this message translates to:
  /// **'From'**
  String get from;

  /// No description provided for @to.
  ///
  /// In en, this message translates to:
  /// **'To'**
  String get to;

  /// No description provided for @country.
  ///
  /// In en, this message translates to:
  /// **'Country'**
  String get country;

  /// No description provided for @city.
  ///
  /// In en, this message translates to:
  /// **'Town or city'**
  String get city;

  /// No description provided for @postcodeOptional.
  ///
  /// In en, this message translates to:
  /// **'Postcode (optional)'**
  String get postcodeOptional;

  /// No description provided for @swap.
  ///
  /// In en, this message translates to:
  /// **'Swap the two places'**
  String get swap;

  /// No description provided for @addParcel.
  ///
  /// In en, this message translates to:
  /// **'Add another parcel'**
  String get addParcel;

  /// No description provided for @removeParcel.
  ///
  /// In en, this message translates to:
  /// **'Remove this parcel'**
  String get removeParcel;

  /// No description provided for @parcelN.
  ///
  /// In en, this message translates to:
  /// **'Parcel {n}'**
  String parcelN(num n);

  /// No description provided for @weightKg.
  ///
  /// In en, this message translates to:
  /// **'Weight (kg)'**
  String get weightKg;

  /// No description provided for @lengthCm.
  ///
  /// In en, this message translates to:
  /// **'Length (cm)'**
  String get lengthCm;

  /// No description provided for @widthCm.
  ///
  /// In en, this message translates to:
  /// **'Width (cm)'**
  String get widthCm;

  /// No description provided for @heightCm.
  ///
  /// In en, this message translates to:
  /// **'Height (cm)'**
  String get heightCm;

  /// No description provided for @whatInside.
  ///
  /// In en, this message translates to:
  /// **'What is inside'**
  String get whatInside;

  /// No description provided for @goodsDescription.
  ///
  /// In en, this message translates to:
  /// **'Description of the goods'**
  String get goodsDescription;

  /// No description provided for @goodsValue.
  ///
  /// In en, this message translates to:
  /// **'Value of the goods (€)'**
  String get goodsValue;

  /// No description provided for @goodsItems.
  ///
  /// In en, this message translates to:
  /// **'Kinds of goods'**
  String get goodsItems;

  /// No description provided for @customsNote.
  ///
  /// In en, this message translates to:
  /// **'Needed for customs. Kinan pays the import duty and tax, so the receiver pays nothing on delivery.'**
  String get customsNote;

  /// No description provided for @compare.
  ///
  /// In en, this message translates to:
  /// **'Compare prices'**
  String get compare;

  /// No description provided for @comparing.
  ///
  /// In en, this message translates to:
  /// **'Comparing prices…'**
  String get comparing;

  /// No description provided for @offersTitle.
  ///
  /// In en, this message translates to:
  /// **'Delivery offers'**
  String get offersTitle;

  /// No description provided for @fillIn.
  ///
  /// In en, this message translates to:
  /// **'Fill in the shipment to see prices and delivery times.'**
  String get fillIn;

  /// No description provided for @noOffers.
  ///
  /// In en, this message translates to:
  /// **'No carrier offers door-to-door delivery with duties paid for this shipment. Try smaller or lighter parcels.'**
  String get noOffers;

  /// No description provided for @offersCount.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 offer} other{{count} offers}} · charged weight {kg} kg'**
  String offersCount(num count, String kg);

  /// No description provided for @lowestPrice.
  ///
  /// In en, this message translates to:
  /// **'Lowest price'**
  String get lowestPrice;

  /// No description provided for @fastest.
  ///
  /// In en, this message translates to:
  /// **'Fastest delivery'**
  String get fastest;

  /// No description provided for @termsAll.
  ///
  /// In en, this message translates to:
  /// **'Each offer has its own shipping terms: they say who pays import duty and tax.'**
  String get termsAll;

  /// No description provided for @included.
  ///
  /// In en, this message translates to:
  /// **'Included'**
  String get included;

  /// No description provided for @notIncluded.
  ///
  /// In en, this message translates to:
  /// **'Not included'**
  String get notIncluded;

  /// No description provided for @notConfirmed.
  ///
  /// In en, this message translates to:
  /// **'Not confirmed'**
  String get notConfirmed;

  /// No description provided for @dropOff.
  ///
  /// In en, this message translates to:
  /// **'You hand the parcel in at the post office'**
  String get dropOff;

  /// No description provided for @collectionNotConfirmed.
  ///
  /// In en, this message translates to:
  /// **'Collection from the sender is not confirmed'**
  String get collectionNotConfirmed;

  /// No description provided for @cannotBookYet.
  ///
  /// In en, this message translates to:
  /// **'Cannot be booked yet'**
  String get cannotBookYet;

  /// No description provided for @bookOnWebsite.
  ///
  /// In en, this message translates to:
  /// **'Book this offer on the website'**
  String get bookOnWebsite;

  /// No description provided for @bestValue.
  ///
  /// In en, this message translates to:
  /// **'Best value'**
  String get bestValue;

  /// No description provided for @acceptDuties.
  ///
  /// In en, this message translates to:
  /// **'I understand that import duty and tax are not included: the receiver may have to pay them, and a customs fee, on delivery.'**
  String get acceptDuties;

  /// No description provided for @acceptExw.
  ///
  /// In en, this message translates to:
  /// **'I understand that I must arrange and pay for the services that are not included.'**
  String get acceptExw;

  /// No description provided for @dutiesEstimated.
  ///
  /// In en, this message translates to:
  /// **'Duty and tax are estimated for ordinary goods; Kinan covers any difference.'**
  String get dutiesEstimated;

  /// No description provided for @shipping.
  ///
  /// In en, this message translates to:
  /// **'Shipping'**
  String get shipping;

  /// No description provided for @dutiesTaxes.
  ///
  /// In en, this message translates to:
  /// **'Duties and taxes'**
  String get dutiesTaxes;

  /// No description provided for @total.
  ///
  /// In en, this message translates to:
  /// **'Total'**
  String get total;

  /// No description provided for @doorToDoor.
  ///
  /// In en, this message translates to:
  /// **'Door to door: collected from the sender, delivered to the receiver'**
  String get doorToDoor;

  /// No description provided for @workingDays.
  ///
  /// In en, this message translates to:
  /// **'{min, plural, =1{1 working day} other{{min} working days}}'**
  String workingDays(num min);

  /// No description provided for @workingDaysRange.
  ///
  /// In en, this message translates to:
  /// **'{min}–{max} working days'**
  String workingDaysRange(num min, num max);

  /// No description provided for @chooseOffer.
  ///
  /// In en, this message translates to:
  /// **'Choose this offer'**
  String get chooseOffer;

  /// No description provided for @chosen.
  ///
  /// In en, this message translates to:
  /// **'Chosen'**
  String get chosen;

  /// No description provided for @bookTitle.
  ///
  /// In en, this message translates to:
  /// **'Book this offer'**
  String get bookTitle;

  /// No description provided for @sender.
  ///
  /// In en, this message translates to:
  /// **'Sender'**
  String get sender;

  /// No description provided for @receiver.
  ///
  /// In en, this message translates to:
  /// **'Receiver'**
  String get receiver;

  /// No description provided for @fullName.
  ///
  /// In en, this message translates to:
  /// **'Full name'**
  String get fullName;

  /// No description provided for @phone.
  ///
  /// In en, this message translates to:
  /// **'Phone with country code'**
  String get phone;

  /// No description provided for @email.
  ///
  /// In en, this message translates to:
  /// **'Email'**
  String get email;

  /// No description provided for @emailOptional.
  ///
  /// In en, this message translates to:
  /// **'Email (optional)'**
  String get emailOptional;

  /// No description provided for @street.
  ///
  /// In en, this message translates to:
  /// **'Street and house number'**
  String get street;

  /// No description provided for @flat.
  ///
  /// In en, this message translates to:
  /// **'Flat, floor (optional)'**
  String get flat;

  /// No description provided for @postcode.
  ///
  /// In en, this message translates to:
  /// **'Postcode'**
  String get postcode;

  /// No description provided for @noProhibited.
  ///
  /// In en, this message translates to:
  /// **'The parcel has no prohibited or dangerous goods (batteries on their own, liquids that burn, weapons, cash, medicines without a prescription).'**
  String get noProhibited;

  /// No description provided for @acceptTerms.
  ///
  /// In en, this message translates to:
  /// **'I accept the terms and the privacy notice.'**
  String get acceptTerms;

  /// No description provided for @readTerms.
  ///
  /// In en, this message translates to:
  /// **'Terms'**
  String get readTerms;

  /// No description provided for @readPrivacy.
  ///
  /// In en, this message translates to:
  /// **'Privacy notice'**
  String get readPrivacy;

  /// No description provided for @bookAndPay.
  ///
  /// In en, this message translates to:
  /// **'Book and pay'**
  String get bookAndPay;

  /// No description provided for @yourBooking.
  ///
  /// In en, this message translates to:
  /// **'Your booking'**
  String get yourBooking;

  /// No description provided for @sendAnother.
  ///
  /// In en, this message translates to:
  /// **'Send another parcel'**
  String get sendAnother;

  /// No description provided for @stepPayment.
  ///
  /// In en, this message translates to:
  /// **'Payment'**
  String get stepPayment;

  /// No description provided for @stepPaid.
  ///
  /// In en, this message translates to:
  /// **'Paid'**
  String get stepPaid;

  /// No description provided for @stepBooked.
  ///
  /// In en, this message translates to:
  /// **'Carrier booked'**
  String get stepBooked;

  /// No description provided for @stepDelivered.
  ///
  /// In en, this message translates to:
  /// **'Delivered'**
  String get stepDelivered;

  /// No description provided for @reference.
  ///
  /// In en, this message translates to:
  /// **'Reference'**
  String get reference;

  /// No description provided for @termsShort.
  ///
  /// In en, this message translates to:
  /// **'Compare carriers, prices and shipping terms.'**
  String get termsShort;

  /// No description provided for @followParcel.
  ///
  /// In en, this message translates to:
  /// **'Follow the parcel'**
  String get followParcel;

  /// No description provided for @printLabel.
  ///
  /// In en, this message translates to:
  /// **'Print the label'**
  String get printLabel;

  /// No description provided for @labelHint.
  ///
  /// In en, this message translates to:
  /// **'Stick the label on the parcel before the carrier comes.'**
  String get labelHint;

  /// No description provided for @collection.
  ///
  /// In en, this message translates to:
  /// **'The carrier will collect the parcel from your address. Collection number:'**
  String get collection;

  /// No description provided for @invoice.
  ///
  /// In en, this message translates to:
  /// **'Download the invoice (PDF)'**
  String get invoice;

  /// No description provided for @bookingCarrier.
  ///
  /// In en, this message translates to:
  /// **'We are booking the carrier. You will get the label and the collection day by email.'**
  String get bookingCarrier;

  /// No description provided for @payNow.
  ///
  /// In en, this message translates to:
  /// **'Pay now'**
  String get payNow;

  /// No description provided for @payNowHint.
  ///
  /// In en, this message translates to:
  /// **'Payment opens Stripe\'s secure page in the browser. Come back here and refresh when you have paid.'**
  String get payNowHint;

  /// No description provided for @demoPay.
  ///
  /// In en, this message translates to:
  /// **'Pay (test, no money)'**
  String get demoPay;

  /// No description provided for @demoPayHint.
  ///
  /// In en, this message translates to:
  /// **'Card payments are not switched on here, so this test payment is used.'**
  String get demoPayHint;

  /// No description provided for @refresh.
  ///
  /// In en, this message translates to:
  /// **'Refresh'**
  String get refresh;

  /// No description provided for @shipmentUpdates.
  ///
  /// In en, this message translates to:
  /// **'Shipment updates'**
  String get shipmentUpdates;

  /// No description provided for @myBookings.
  ///
  /// In en, this message translates to:
  /// **'My bookings'**
  String get myBookings;

  /// No description provided for @noBookings.
  ///
  /// In en, this message translates to:
  /// **'Bookings you make in this app appear here.'**
  String get noBookings;

  /// No description provided for @forgetBooking.
  ///
  /// In en, this message translates to:
  /// **'Remove from this phone'**
  String get forgetBooking;

  /// No description provided for @openingSoon.
  ///
  /// In en, this message translates to:
  /// **'Opening soon'**
  String get openingSoon;

  /// No description provided for @soonTitle.
  ///
  /// In en, this message translates to:
  /// **'Send a parcel with the carrier that suits you'**
  String get soonTitle;

  /// No description provided for @soonBody.
  ///
  /// In en, this message translates to:
  /// **'Kinan Ship will let you enter a shipment once, then compare carriers by price and delivery time.'**
  String get soonBody;

  /// No description provided for @staffSignIn.
  ///
  /// In en, this message translates to:
  /// **'Staff sign-in'**
  String get staffSignIn;

  /// No description provided for @staffOnly.
  ///
  /// In en, this message translates to:
  /// **'Kinan Ship is open to Kinan staff only for now.'**
  String get staffOnly;

  /// No description provided for @notAllowed.
  ///
  /// In en, this message translates to:
  /// **'This account cannot open Kinan Ship yet. The staff preview must be on, for an admin, procurement, finance, support or warehouse account.'**
  String get notAllowed;

  /// No description provided for @signIn.
  ///
  /// In en, this message translates to:
  /// **'Sign in'**
  String get signIn;

  /// No description provided for @password.
  ///
  /// In en, this message translates to:
  /// **'Password'**
  String get password;

  /// No description provided for @signOut.
  ///
  /// In en, this message translates to:
  /// **'Sign out'**
  String get signOut;

  /// No description provided for @account.
  ///
  /// In en, this message translates to:
  /// **'Account'**
  String get account;

  /// No description provided for @settings.
  ///
  /// In en, this message translates to:
  /// **'Settings'**
  String get settings;

  /// No description provided for @preferences.
  ///
  /// In en, this message translates to:
  /// **'Preferences'**
  String get preferences;

  /// No description provided for @language.
  ///
  /// In en, this message translates to:
  /// **'Language'**
  String get language;

  /// No description provided for @theme.
  ///
  /// In en, this message translates to:
  /// **'Appearance'**
  String get theme;

  /// No description provided for @light.
  ///
  /// In en, this message translates to:
  /// **'Light'**
  String get light;

  /// No description provided for @dark.
  ///
  /// In en, this message translates to:
  /// **'Dark'**
  String get dark;

  /// No description provided for @legal.
  ///
  /// In en, this message translates to:
  /// **'Legal notice'**
  String get legal;

  /// No description provided for @privacy.
  ///
  /// In en, this message translates to:
  /// **'Privacy'**
  String get privacy;

  /// No description provided for @signedInAs.
  ///
  /// In en, this message translates to:
  /// **'Signed in as {email}'**
  String signedInAs(String email);

  /// No description provided for @footer.
  ///
  /// In en, this message translates to:
  /// **'© 2026 KINAN COMMERCE LTD. All rights reserved. Company no. 17613327.'**
  String get footer;

  /// No description provided for @noConnection.
  ///
  /// In en, this message translates to:
  /// **'No connection. Check the internet and try again.'**
  String get noConnection;

  /// No description provided for @somethingWrong.
  ///
  /// In en, this message translates to:
  /// **'Something went wrong. Try again.'**
  String get somethingWrong;

  /// No description provided for @checkShipment.
  ///
  /// In en, this message translates to:
  /// **'Check the shipment details'**
  String get checkShipment;

  /// No description provided for @checkBooking.
  ///
  /// In en, this message translates to:
  /// **'Check the booking details'**
  String get checkBooking;

  /// No description provided for @fileNotPdf.
  ///
  /// In en, this message translates to:
  /// **'The file could not be opened.'**
  String get fileNotPdf;

  /// No description provided for @upTo.
  ///
  /// In en, this message translates to:
  /// **'Up to {n} parcels per shipment'**
  String upTo(num n);

  /// No description provided for @visitShop.
  ///
  /// In en, this message translates to:
  /// **'Visit the shop'**
  String get visitShop;

  /// No description provided for @deleteAccount.
  ///
  /// In en, this message translates to:
  /// **'Delete account'**
  String get deleteAccount;

  /// No description provided for @deleteNote.
  ///
  /// In en, this message translates to:
  /// **'Kinan Ship bookings are not cancelled: parcels already booked are still delivered. This phone forgets them, so keep the booking emails first.'**
  String get deleteNote;

  /// No description provided for @continueWithApple.
  ///
  /// In en, this message translates to:
  /// **'Continue with Apple'**
  String get continueWithApple;

  /// No description provided for @continueWithGoogle.
  ///
  /// In en, this message translates to:
  /// **'Continue with Google'**
  String get continueWithGoogle;

  /// No description provided for @browserWaiting.
  ///
  /// In en, this message translates to:
  /// **'Finish signing in in the browser, then come back here.'**
  String get browserWaiting;

  /// No description provided for @orEmail.
  ///
  /// In en, this message translates to:
  /// **'Or with email and password'**
  String get orEmail;

  /// No description provided for @stShort.
  ///
  /// In en, this message translates to:
  /// **'My storage'**
  String get stShort;

  /// No description provided for @stTitle.
  ///
  /// In en, this message translates to:
  /// **'My parcels in KINAN warehouses'**
  String get stTitle;

  /// No description provided for @stEmpty.
  ///
  /// In en, this message translates to:
  /// **'No parcels in our warehouses yet.'**
  String get stEmpty;

  /// No description provided for @stSend.
  ///
  /// In en, this message translates to:
  /// **'Send it'**
  String get stSend;

  /// No description provided for @stReady.
  ///
  /// In en, this message translates to:
  /// **'Ready to send'**
  String get stReady;

  /// No description provided for @stBooked.
  ///
  /// In en, this message translates to:
  /// **'Booked with Kinan Ship'**
  String get stBooked;

  /// No description provided for @stService.
  ///
  /// In en, this message translates to:
  /// **'A service is in progress'**
  String get stService;

  /// No description provided for @stMeasure.
  ///
  /// In en, this message translates to:
  /// **'The warehouse has to measure it first'**
  String get stMeasure;

  /// No description provided for @stRepack.
  ///
  /// In en, this message translates to:
  /// **'The warehouse is repacking it'**
  String get stRepack;

  /// No description provided for @stSupport.
  ///
  /// In en, this message translates to:
  /// **'Write to support'**
  String get stSupport;

  /// No description provided for @stRepackAll.
  ///
  /// In en, this message translates to:
  /// **'We repack every parcel in KINAN packaging before it leaves.'**
  String get stRepackAll;

  /// No description provided for @stInspection.
  ///
  /// In en, this message translates to:
  /// **'Photo inspection'**
  String get stInspection;

  /// No description provided for @stInspectionText.
  ///
  /// In en, this message translates to:
  /// **'We open one parcel, check it and send you photos.'**
  String get stInspectionText;

  /// No description provided for @stCombine.
  ///
  /// In en, this message translates to:
  /// **'Combine into one box'**
  String get stCombine;

  /// No description provided for @stCombineText.
  ///
  /// In en, this message translates to:
  /// **'We put 2 or more parcels in one box, so you pay shipping once.'**
  String get stCombineText;

  /// No description provided for @stPerParcel.
  ///
  /// In en, this message translates to:
  /// **'per parcel'**
  String get stPerParcel;

  /// No description provided for @stFree.
  ///
  /// In en, this message translates to:
  /// **'Free'**
  String get stFree;

  /// No description provided for @stContinue.
  ///
  /// In en, this message translates to:
  /// **'Continue'**
  String get stContinue;

  /// No description provided for @stChooseOne.
  ///
  /// In en, this message translates to:
  /// **'Choose one parcel'**
  String get stChooseOne;

  /// No description provided for @stChooseMore.
  ///
  /// In en, this message translates to:
  /// **'Choose 2 or more parcels'**
  String get stChooseMore;

  /// No description provided for @stNote.
  ///
  /// In en, this message translates to:
  /// **'Note for the warehouse (optional)'**
  String get stNote;

  /// No description provided for @stServices.
  ///
  /// In en, this message translates to:
  /// **'Your services'**
  String get stServices;

  /// No description provided for @stPhoto.
  ///
  /// In en, this message translates to:
  /// **'Inspection photo'**
  String get stPhoto;

  /// No description provided for @stLooksRight.
  ///
  /// In en, this message translates to:
  /// **'It looks right'**
  String get stLooksRight;

  /// No description provided for @stWrong.
  ///
  /// In en, this message translates to:
  /// **'Something is wrong'**
  String get stWrong;

  /// No description provided for @stWhatWrong.
  ///
  /// In en, this message translates to:
  /// **'What is wrong?'**
  String get stWhatWrong;

  /// No description provided for @stSendTeam.
  ///
  /// In en, this message translates to:
  /// **'Send to our team'**
  String get stSendTeam;

  /// No description provided for @stCancelAsked.
  ///
  /// In en, this message translates to:
  /// **'You asked to cancel. Our team cancels it and refunds you.'**
  String get stCancelAsked;

  /// No description provided for @stCancelService.
  ///
  /// In en, this message translates to:
  /// **'Cancel this service'**
  String get stCancelService;

  /// No description provided for @stCancelServiceAsk.
  ///
  /// In en, this message translates to:
  /// **'Cancel this service?'**
  String get stCancelServiceAsk;

  /// No description provided for @stKeep.
  ///
  /// In en, this message translates to:
  /// **'Keep it'**
  String get stKeep;

  /// No description provided for @stWarehouse.
  ///
  /// In en, this message translates to:
  /// **'Warehouse'**
  String get stWarehouse;

  /// No description provided for @coTitle.
  ///
  /// In en, this message translates to:
  /// **'Collect my parcels in one box'**
  String get coTitle;

  /// No description provided for @coIntro.
  ///
  /// In en, this message translates to:
  /// **'Buy from several shops in China and send everything to one warehouse. We wait for your parcels, put them in one box and show you the best line.'**
  String get coIntro;

  /// No description provided for @coHere.
  ///
  /// In en, this message translates to:
  /// **'Parcels here:'**
  String get coHere;

  /// No description provided for @coComing.
  ///
  /// In en, this message translates to:
  /// **'On the way:'**
  String get coComing;

  /// No description provided for @coComplete.
  ///
  /// In en, this message translates to:
  /// **'Everything you were waiting for has arrived.'**
  String get coComplete;

  /// No description provided for @coWaited.
  ///
  /// In en, this message translates to:
  /// **'The longest wait you chose is over.'**
  String get coWaited;

  /// No description provided for @coStorage.
  ///
  /// In en, this message translates to:
  /// **'Your free storage is ending or has ended.'**
  String get coStorage;

  /// No description provided for @coFull.
  ///
  /// In en, this message translates to:
  /// **'The box is full.'**
  String get coFull;

  /// No description provided for @coFreeUntil.
  ///
  /// In en, this message translates to:
  /// **'Free storage until:'**
  String get coFreeUntil;

  /// No description provided for @coBest.
  ///
  /// In en, this message translates to:
  /// **'Best line now:'**
  String get coBest;

  /// No description provided for @coSave.
  ///
  /// In en, this message translates to:
  /// **'In one box you save about'**
  String get coSave;

  /// No description provided for @coLeaves.
  ///
  /// In en, this message translates to:
  /// **'Leaves:'**
  String get coLeaves;

  /// No description provided for @coEstimate.
  ///
  /// In en, this message translates to:
  /// **'Estimate for shipping only. You see the exact price before you pay.'**
  String get coEstimate;

  /// No description provided for @coPack.
  ///
  /// In en, this message translates to:
  /// **'Pack them in one box'**
  String get coPack;

  /// No description provided for @coLine.
  ///
  /// In en, this message translates to:
  /// **'Choose a shipping line'**
  String get coLine;

  /// No description provided for @coStop.
  ///
  /// In en, this message translates to:
  /// **'Stop collecting'**
  String get coStop;

  /// No description provided for @coStopAsk.
  ///
  /// In en, this message translates to:
  /// **'Stop collecting? Your parcels stay in the warehouse.'**
  String get coStopAsk;

  /// No description provided for @coDeliverTo.
  ///
  /// In en, this message translates to:
  /// **'Deliver to'**
  String get coDeliverTo;

  /// No description provided for @coHowMany.
  ///
  /// In en, this message translates to:
  /// **'How many parcels? (optional)'**
  String get coHowMany;

  /// No description provided for @coLongest.
  ///
  /// In en, this message translates to:
  /// **'Longest wait in days'**
  String get coLongest;

  /// No description provided for @coStart.
  ///
  /// In en, this message translates to:
  /// **'Start collecting'**
  String get coStart;

  /// No description provided for @storedParcel.
  ///
  /// In en, this message translates to:
  /// **'A parcel in our storage'**
  String get storedParcel;

  /// No description provided for @storedNote.
  ///
  /// In en, this message translates to:
  /// **'Our warehouse weighed and measured this parcel and hands it to the carrier.'**
  String get storedNote;

  /// No description provided for @storedOther.
  ///
  /// In en, this message translates to:
  /// **'Send another parcel instead'**
  String get storedOther;

  /// No description provided for @storedSender.
  ///
  /// In en, this message translates to:
  /// **'The sender is our warehouse. We email you the invoice and the tracking number.'**
  String get storedSender;

  /// No description provided for @storedHandover.
  ///
  /// In en, this message translates to:
  /// **'Our warehouse hands the parcel to the carrier'**
  String get storedHandover;

  /// No description provided for @kinanWarehouse.
  ///
  /// In en, this message translates to:
  /// **'Kinan warehouse'**
  String get kinanWarehouse;

  /// No description provided for @noWarehouse.
  ///
  /// In en, this message translates to:
  /// **'None'**
  String get noWarehouse;

  /// No description provided for @cancelBooking.
  ///
  /// In en, this message translates to:
  /// **'Cancel this booking'**
  String get cancelBooking;

  /// No description provided for @cancelBookingAsk.
  ///
  /// In en, this message translates to:
  /// **'Cancel this booking?'**
  String get cancelBookingAsk;

  /// No description provided for @cancelBookingAsked.
  ///
  /// In en, this message translates to:
  /// **'You asked to cancel. Our team cancels the booking and refunds you.'**
  String get cancelBookingAsked;
}

class _ShipLocalizationsDelegate extends LocalizationsDelegate<ShipLocalizations> {
  const _ShipLocalizationsDelegate();

  @override
  Future<ShipLocalizations> load(Locale locale) {
    return SynchronousFuture<ShipLocalizations>(lookupShipLocalizations(locale));
  }

  @override
  bool isSupported(Locale locale) => <String>['ar', 'de', 'en', 'es', 'fr', 'it'].contains(locale.languageCode);

  @override
  bool shouldReload(_ShipLocalizationsDelegate old) => false;
}

ShipLocalizations lookupShipLocalizations(Locale locale) {
  // Lookup logic when only language code is specified.
  switch (locale.languageCode) {
    case 'ar':
      return ShipLocalizationsAr();
    case 'de':
      return ShipLocalizationsDe();
    case 'en':
      return ShipLocalizationsEn();
    case 'es':
      return ShipLocalizationsEs();
    case 'fr':
      return ShipLocalizationsFr();
    case 'it':
      return ShipLocalizationsIt();
  }

  throw FlutterError(
    'ShipLocalizations.delegate failed to load unsupported locale "$locale". This is likely '
    'an issue with the localizations generation tool. Please file an issue '
    'on GitHub with a reproducible sample app and the gen-l10n configuration '
    'that was used.',
  );
}
