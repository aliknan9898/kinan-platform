import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:material_ui/material_ui.dart' show GlobalMaterialLocalizations;
import 'package:intl/intl.dart' as intl;

import 'wh_localizations_ar.dart';
import 'wh_localizations_en.dart';

// ignore_for_file: type=lint

/// Callers can lookup localized strings with an instance of WhLocalizations
/// returned by `WhLocalizations.of(context)`.
///
/// Applications need to include `WhLocalizations.delegate()` in their app's
/// `localizationDelegates` list, and the locales they support in the app's
/// `supportedLocales` list. For example:
///
/// ```dart
/// import 'l10n/wh_localizations.dart';
///
/// return MaterialApp(
///   localizationsDelegates: WhLocalizations.localizationsDelegates,
///   supportedLocales: WhLocalizations.supportedLocales,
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
/// be consistent with the languages listed in the WhLocalizations.supportedLocales
/// property.
abstract class WhLocalizations {
  WhLocalizations(String locale) : localeName = intl.Intl.canonicalizedLocale(locale.toString());

  final String localeName;

  static WhLocalizations of(BuildContext context) {
    return Localizations.of<WhLocalizations>(context, WhLocalizations)!;
  }

  static const LocalizationsDelegate<WhLocalizations> delegate = _WhLocalizationsDelegate();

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
  static const List<Locale> supportedLocales = <Locale>[Locale('ar'), Locale('en')];

  /// No description provided for @appTitle.
  ///
  /// In en, this message translates to:
  /// **'KINAN Warehouse'**
  String get appTitle;

  /// No description provided for @configError.
  ///
  /// In en, this message translates to:
  /// **'This build has no server address. Reinstall the app.'**
  String get configError;

  /// No description provided for @staffSignIn.
  ///
  /// In en, this message translates to:
  /// **'Warehouse sign-in'**
  String get staffSignIn;

  /// No description provided for @staffOnly.
  ///
  /// In en, this message translates to:
  /// **'For the Kinan warehouse team. Use the email and password your manager gave you.'**
  String get staffOnly;

  /// No description provided for @email.
  ///
  /// In en, this message translates to:
  /// **'Email'**
  String get email;

  /// No description provided for @password.
  ///
  /// In en, this message translates to:
  /// **'Password'**
  String get password;

  /// No description provided for @signIn.
  ///
  /// In en, this message translates to:
  /// **'Sign in'**
  String get signIn;

  /// No description provided for @notStaff.
  ///
  /// In en, this message translates to:
  /// **'This account is not a warehouse account.'**
  String get notStaff;

  /// No description provided for @tabDashboard.
  ///
  /// In en, this message translates to:
  /// **'Dashboard'**
  String get tabDashboard;

  /// No description provided for @tabReceive.
  ///
  /// In en, this message translates to:
  /// **'Receive'**
  String get tabReceive;

  /// No description provided for @tabScan.
  ///
  /// In en, this message translates to:
  /// **'Scan'**
  String get tabScan;

  /// No description provided for @tabInventory.
  ///
  /// In en, this message translates to:
  /// **'Inventory'**
  String get tabInventory;

  /// No description provided for @tabDispatch.
  ///
  /// In en, this message translates to:
  /// **'Dispatch'**
  String get tabDispatch;

  /// No description provided for @tabSettings.
  ///
  /// In en, this message translates to:
  /// **'Settings'**
  String get tabSettings;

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

  /// No description provided for @signedInAs.
  ///
  /// In en, this message translates to:
  /// **'Signed in as {email}'**
  String signedInAs(String email);

  /// No description provided for @signOut.
  ///
  /// In en, this message translates to:
  /// **'Sign out'**
  String get signOut;

  /// No description provided for @legal.
  ///
  /// In en, this message translates to:
  /// **'Legal'**
  String get legal;

  /// No description provided for @privacy.
  ///
  /// In en, this message translates to:
  /// **'Privacy'**
  String get privacy;

  /// No description provided for @roleOwner.
  ///
  /// In en, this message translates to:
  /// **'Owner'**
  String get roleOwner;

  /// No description provided for @roleAdmin.
  ///
  /// In en, this message translates to:
  /// **'Administrator'**
  String get roleAdmin;

  /// No description provided for @roleWarehouse.
  ///
  /// In en, this message translates to:
  /// **'Warehouse staff'**
  String get roleWarehouse;

  /// No description provided for @countExpected.
  ///
  /// In en, this message translates to:
  /// **'Parcels on the way'**
  String get countExpected;

  /// No description provided for @countInStock.
  ///
  /// In en, this message translates to:
  /// **'On the shelves'**
  String get countInStock;

  /// No description provided for @countReady.
  ///
  /// In en, this message translates to:
  /// **'Orders ready to ship'**
  String get countReady;

  /// No description provided for @countUnmatched.
  ///
  /// In en, this message translates to:
  /// **'Parcels without an order'**
  String get countUnmatched;

  /// No description provided for @countQcFailed.
  ///
  /// In en, this message translates to:
  /// **'Failed quality check'**
  String get countQcFailed;

  /// No description provided for @recentShipments.
  ///
  /// In en, this message translates to:
  /// **'Recent shipments'**
  String get recentShipments;

  /// No description provided for @noShipments.
  ///
  /// In en, this message translates to:
  /// **'No shipments yet'**
  String get noShipments;

  /// No description provided for @delivered.
  ///
  /// In en, this message translates to:
  /// **'Delivered'**
  String get delivered;

  /// No description provided for @shipped.
  ///
  /// In en, this message translates to:
  /// **'Shipped'**
  String get shipped;

  /// No description provided for @trackingNumber.
  ///
  /// In en, this message translates to:
  /// **'Tracking number'**
  String get trackingNumber;

  /// No description provided for @scanOrType.
  ///
  /// In en, this message translates to:
  /// **'Scan or type'**
  String get scanOrType;

  /// No description provided for @scanWithCamera.
  ///
  /// In en, this message translates to:
  /// **'Scan with camera'**
  String get scanWithCamera;

  /// No description provided for @cameraDenied.
  ///
  /// In en, this message translates to:
  /// **'Camera access is off. Allow it in the phone\'s settings, or type the code or use a scanner.'**
  String get cameraDenied;

  /// No description provided for @cameraUnavailable.
  ///
  /// In en, this message translates to:
  /// **'The camera is not available. Type the code or use a scanner.'**
  String get cameraUnavailable;

  /// No description provided for @alreadyReceived.
  ///
  /// In en, this message translates to:
  /// **'Already received'**
  String get alreadyReceived;

  /// No description provided for @receivedMatched.
  ///
  /// In en, this message translates to:
  /// **'Received'**
  String get receivedMatched;

  /// No description provided for @receivedUnmatched.
  ///
  /// In en, this message translates to:
  /// **'No order found'**
  String get receivedUnmatched;

  /// No description provided for @receivedQcFailed.
  ///
  /// In en, this message translates to:
  /// **'Received, check failed'**
  String get receivedQcFailed;

  /// No description provided for @updateRecord.
  ///
  /// In en, this message translates to:
  /// **'Update this record'**
  String get updateRecord;

  /// No description provided for @nextStoreMore.
  ///
  /// In en, this message translates to:
  /// **'Store it: more parcels for this order are on the way'**
  String get nextStoreMore;

  /// No description provided for @nextUnmatched.
  ///
  /// In en, this message translates to:
  /// **'Put it on the unmatched shelf and link it to an order'**
  String get nextUnmatched;

  /// No description provided for @nextQcFailed.
  ///
  /// In en, this message translates to:
  /// **'Keep it apart: quality check failed'**
  String get nextQcFailed;

  /// No description provided for @nextWaitBuyer.
  ///
  /// In en, this message translates to:
  /// **'Wait for the buyer to approve the inspection photos'**
  String get nextWaitBuyer;

  /// No description provided for @nextTakePhotos.
  ///
  /// In en, this message translates to:
  /// **'Take inspection photos for the requested items'**
  String get nextTakePhotos;

  /// No description provided for @nextShip.
  ///
  /// In en, this message translates to:
  /// **'All parcels are here: pack and ship the order'**
  String get nextShip;

  /// No description provided for @scanTitle.
  ///
  /// In en, this message translates to:
  /// **'Quick receive'**
  String get scanTitle;

  /// No description provided for @scanHelp.
  ///
  /// In en, this message translates to:
  /// **'Each scan receives the parcel with the quality check passed. Use Receive for a shelf, weight or a damaged parcel.'**
  String get scanHelp;

  /// No description provided for @receiveParcel.
  ///
  /// In en, this message translates to:
  /// **'Receive parcel'**
  String get receiveParcel;

  /// No description provided for @scannedThisSession.
  ///
  /// In en, this message translates to:
  /// **'{count} parcels received in this session'**
  String scannedThisSession(int count);

  /// No description provided for @receiveTitle.
  ///
  /// In en, this message translates to:
  /// **'Receive a parcel'**
  String get receiveTitle;

  /// No description provided for @shelf.
  ///
  /// In en, this message translates to:
  /// **'Shelf'**
  String get shelf;

  /// No description provided for @weightGrams.
  ///
  /// In en, this message translates to:
  /// **'Weight'**
  String get weightGrams;

  /// No description provided for @qualityCheck.
  ///
  /// In en, this message translates to:
  /// **'Quality check'**
  String get qualityCheck;

  /// No description provided for @qcPass.
  ///
  /// In en, this message translates to:
  /// **'Passed'**
  String get qcPass;

  /// No description provided for @qcFail.
  ///
  /// In en, this message translates to:
  /// **'Failed'**
  String get qcFail;

  /// No description provided for @noteOptional.
  ///
  /// In en, this message translates to:
  /// **'Note (optional)'**
  String get noteOptional;

  /// No description provided for @damageNote.
  ///
  /// In en, this message translates to:
  /// **'What is wrong with it?'**
  String get damageNote;

  /// No description provided for @enterTracking.
  ///
  /// In en, this message translates to:
  /// **'Enter or scan the tracking number'**
  String get enterTracking;

  /// No description provided for @weightRange.
  ///
  /// In en, this message translates to:
  /// **'Weight must be between 1 and 70000 g'**
  String get weightRange;

  /// No description provided for @describeProblem.
  ///
  /// In en, this message translates to:
  /// **'Describe the problem before receiving a failed parcel'**
  String get describeProblem;

  /// No description provided for @expectedParcels.
  ///
  /// In en, this message translates to:
  /// **'Parcels on the way'**
  String get expectedParcels;

  /// No description provided for @noExpected.
  ///
  /// In en, this message translates to:
  /// **'No parcels are expected'**
  String get noExpected;

  /// No description provided for @searchInventory.
  ///
  /// In en, this message translates to:
  /// **'Tracking, item, shelf or order'**
  String get searchInventory;

  /// No description provided for @all.
  ///
  /// In en, this message translates to:
  /// **'All'**
  String get all;

  /// No description provided for @needsAttention.
  ///
  /// In en, this message translates to:
  /// **'Needs attention'**
  String get needsAttention;

  /// No description provided for @shelvesEmpty.
  ///
  /// In en, this message translates to:
  /// **'The shelves are empty'**
  String get shelvesEmpty;

  /// No description provided for @noMatches.
  ///
  /// In en, this message translates to:
  /// **'Nothing matches'**
  String get noMatches;

  /// No description provided for @unmatched.
  ///
  /// In en, this message translates to:
  /// **'No order'**
  String get unmatched;

  /// No description provided for @onShelf.
  ///
  /// In en, this message translates to:
  /// **'On shelf'**
  String get onShelf;

  /// No description provided for @linkToOrder.
  ///
  /// In en, this message translates to:
  /// **'Link to an order'**
  String get linkToOrder;

  /// No description provided for @noOpenOrders.
  ///
  /// In en, this message translates to:
  /// **'No open orders'**
  String get noOpenOrders;

  /// No description provided for @linked.
  ///
  /// In en, this message translates to:
  /// **'Parcel linked to the order'**
  String get linked;

  /// No description provided for @parcelsOf.
  ///
  /// In en, this message translates to:
  /// **'{received} of {total} parcels'**
  String parcelsOf(int received, int total);

  /// No description provided for @readyToShip.
  ///
  /// In en, this message translates to:
  /// **'Ready to ship'**
  String get readyToShip;

  /// No description provided for @nothingReady.
  ///
  /// In en, this message translates to:
  /// **'No order is ready yet'**
  String get nothingReady;

  /// No description provided for @collecting.
  ///
  /// In en, this message translates to:
  /// **'Waiting for parcels'**
  String get collecting;

  /// No description provided for @nothingCollecting.
  ///
  /// In en, this message translates to:
  /// **'No order is waiting'**
  String get nothingCollecting;

  /// No description provided for @onTheWay.
  ///
  /// In en, this message translates to:
  /// **'Shipped, not yet delivered'**
  String get onTheWay;

  /// No description provided for @markDelivered.
  ///
  /// In en, this message translates to:
  /// **'Mark delivered'**
  String get markDelivered;

  /// No description provided for @markDeliveredTitle.
  ///
  /// In en, this message translates to:
  /// **'Mark this shipment delivered?'**
  String get markDeliveredTitle;

  /// No description provided for @markDeliveredBody.
  ///
  /// In en, this message translates to:
  /// **'Do this only when the carrier confirms delivery. The buyer is told, and the seller\'s earnings for it become payable.'**
  String get markDeliveredBody;

  /// No description provided for @deliveredDone.
  ///
  /// In en, this message translates to:
  /// **'Marked delivered'**
  String get deliveredDone;

  /// No description provided for @photosRequested.
  ///
  /// In en, this message translates to:
  /// **'The buyer asked for inspection photos'**
  String get photosRequested;

  /// No description provided for @photosSent.
  ///
  /// In en, this message translates to:
  /// **'{count} inspection photos sent'**
  String photosSent(int count);

  /// No description provided for @takePhotos.
  ///
  /// In en, this message translates to:
  /// **'Take photos'**
  String get takePhotos;

  /// No description provided for @shipOrder.
  ///
  /// In en, this message translates to:
  /// **'Ship order'**
  String get shipOrder;

  /// No description provided for @carrier.
  ///
  /// In en, this message translates to:
  /// **'Carrier'**
  String get carrier;

  /// No description provided for @sameBox.
  ///
  /// In en, this message translates to:
  /// **'Same box as'**
  String get sameBox;

  /// No description provided for @confirmShipped.
  ///
  /// In en, this message translates to:
  /// **'Record shipment'**
  String get confirmShipped;

  /// No description provided for @carrierAndTracking.
  ///
  /// In en, this message translates to:
  /// **'Enter the carrier and the tracking number'**
  String get carrierAndTracking;

  /// No description provided for @shippedDone.
  ///
  /// In en, this message translates to:
  /// **'Shipment recorded. The buyer can track it now.'**
  String get shippedDone;
}

class _WhLocalizationsDelegate extends LocalizationsDelegate<WhLocalizations> {
  const _WhLocalizationsDelegate();

  @override
  Future<WhLocalizations> load(Locale locale) {
    return SynchronousFuture<WhLocalizations>(lookupWhLocalizations(locale));
  }

  @override
  bool isSupported(Locale locale) => <String>['ar', 'en'].contains(locale.languageCode);

  @override
  bool shouldReload(_WhLocalizationsDelegate old) => false;
}

WhLocalizations lookupWhLocalizations(Locale locale) {
  // Lookup logic when only language code is specified.
  switch (locale.languageCode) {
    case 'ar':
      return WhLocalizationsAr();
    case 'en':
      return WhLocalizationsEn();
  }

  throw FlutterError(
    'WhLocalizations.delegate failed to load unsupported locale "$locale". This is likely '
    'an issue with the localizations generation tool. Please file an issue '
    'on GitHub with a reproducible sample app and the gen-l10n configuration '
    'that was used.',
  );
}
