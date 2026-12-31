import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:material_ui/material_ui.dart' show GlobalMaterialLocalizations;
import 'package:intl/intl.dart' as intl;

import 'warehouse_localizations_ar.dart';
import 'warehouse_localizations_de.dart';
import 'warehouse_localizations_en.dart';
import 'warehouse_localizations_es.dart';
import 'warehouse_localizations_fr.dart';
import 'warehouse_localizations_it.dart';

// ignore_for_file: type=lint

/// Callers can lookup localized strings with an instance of WarehouseLocalizations
/// returned by `WarehouseLocalizations.of(context)`.
///
/// Applications need to include `WarehouseLocalizations.delegate()` in their app's
/// `localizationDelegates` list, and the locales they support in the app's
/// `supportedLocales` list. For example:
///
/// ```dart
/// import 'l10n/warehouse_localizations.dart';
///
/// return MaterialApp(
///   localizationsDelegates: WarehouseLocalizations.localizationsDelegates,
///   supportedLocales: WarehouseLocalizations.supportedLocales,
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
/// be consistent with the languages listed in the WarehouseLocalizations.supportedLocales
/// property.
abstract class WarehouseLocalizations {
  WarehouseLocalizations(String locale) : localeName = intl.Intl.canonicalizedLocale(locale.toString());

  final String localeName;

  static WarehouseLocalizations of(BuildContext context) {
    return Localizations.of<WarehouseLocalizations>(context, WarehouseLocalizations)!;
  }

  static const LocalizationsDelegate<WarehouseLocalizations> delegate = _WarehouseLocalizationsDelegate();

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
  /// **'Kinan Warehouse'**
  String get appTitle;

  /// No description provided for @brandName.
  ///
  /// In en, this message translates to:
  /// **'Warehouse'**
  String get brandName;

  /// No description provided for @configError.
  ///
  /// In en, this message translates to:
  /// **'This copy of Kinan Warehouse was built for a different server. Install the official app.'**
  String get configError;

  /// No description provided for @footer.
  ///
  /// In en, this message translates to:
  /// **'© 2026 KINAN COMMERCE LTD. All rights reserved. Company no. 17613327.'**
  String get footer;

  /// No description provided for @signInTitle.
  ///
  /// In en, this message translates to:
  /// **'Sign in to the warehouse'**
  String get signInTitle;

  /// No description provided for @signInHint.
  ///
  /// In en, this message translates to:
  /// **'For warehouse staff and the Kinan admin.'**
  String get signInHint;

  /// No description provided for @continueWithGoogle.
  ///
  /// In en, this message translates to:
  /// **'Continue with Google'**
  String get continueWithGoogle;

  /// No description provided for @googleOwner.
  ///
  /// In en, this message translates to:
  /// **'Google sign-in is for the owner. Staff use their email and password.'**
  String get googleOwner;

  /// No description provided for @googleWaiting.
  ///
  /// In en, this message translates to:
  /// **'Finish signing in with Google in the browser, then come back here.'**
  String get googleWaiting;

  /// No description provided for @orEmail.
  ///
  /// In en, this message translates to:
  /// **'or with email'**
  String get orEmail;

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

  /// No description provided for @forgotPassword.
  ///
  /// In en, this message translates to:
  /// **'Forgot your password?'**
  String get forgotPassword;

  /// No description provided for @noWarehouseAccess.
  ///
  /// In en, this message translates to:
  /// **'This account has no warehouse access'**
  String get noWarehouseAccess;

  /// No description provided for @account.
  ///
  /// In en, this message translates to:
  /// **'Account'**
  String get account;

  /// No description provided for @signOut.
  ///
  /// In en, this message translates to:
  /// **'Sign out'**
  String get signOut;

  /// No description provided for @settings.
  ///
  /// In en, this message translates to:
  /// **'Settings'**
  String get settings;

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

  /// No description provided for @operations.
  ///
  /// In en, this message translates to:
  /// **'Warehouse operations'**
  String get operations;

  /// No description provided for @refresh.
  ///
  /// In en, this message translates to:
  /// **'Refresh warehouse'**
  String get refresh;

  /// No description provided for @loadingData.
  ///
  /// In en, this message translates to:
  /// **'Loading warehouse data…'**
  String get loadingData;

  /// No description provided for @lastUpdated.
  ///
  /// In en, this message translates to:
  /// **'Last updated · {time}'**
  String lastUpdated(String time);

  /// No description provided for @refreshFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not refresh warehouse data. Try again.'**
  String get refreshFailed;

  /// No description provided for @expectedParcels.
  ///
  /// In en, this message translates to:
  /// **'Expected parcels'**
  String get expectedParcels;

  /// No description provided for @inStock.
  ///
  /// In en, this message translates to:
  /// **'In stock'**
  String get inStock;

  /// No description provided for @readyOrders.
  ///
  /// In en, this message translates to:
  /// **'Orders ready to ship'**
  String get readyOrders;

  /// No description provided for @qcFailed.
  ///
  /// In en, this message translates to:
  /// **'QC failed'**
  String get qcFailed;

  /// No description provided for @unmatched.
  ///
  /// In en, this message translates to:
  /// **'Unmatched'**
  String get unmatched;

  /// No description provided for @inTransitShipments.
  ///
  /// In en, this message translates to:
  /// **'Shipments in transit'**
  String get inTransitShipments;

  /// No description provided for @receiveParcel.
  ///
  /// In en, this message translates to:
  /// **'Receive parcel'**
  String get receiveParcel;

  /// No description provided for @trackingNumber.
  ///
  /// In en, this message translates to:
  /// **'Tracking number'**
  String get trackingNumber;

  /// No description provided for @trackingHint.
  ///
  /// In en, this message translates to:
  /// **'Scan or type tracking number'**
  String get trackingHint;

  /// No description provided for @scanCamera.
  ///
  /// In en, this message translates to:
  /// **'Scan with camera'**
  String get scanCamera;

  /// No description provided for @kinanId.
  ///
  /// In en, this message translates to:
  /// **'Kinan ID (customer parcel)'**
  String get kinanId;

  /// No description provided for @location.
  ///
  /// In en, this message translates to:
  /// **'Location'**
  String get location;

  /// No description provided for @weightG.
  ///
  /// In en, this message translates to:
  /// **'Weight (g)'**
  String get weightG;

  /// No description provided for @qualityCheck.
  ///
  /// In en, this message translates to:
  /// **'Quality check'**
  String get qualityCheck;

  /// No description provided for @qcPassed.
  ///
  /// In en, this message translates to:
  /// **'QC passed'**
  String get qcPassed;

  /// No description provided for @receive.
  ///
  /// In en, this message translates to:
  /// **'Receive'**
  String get receive;

  /// No description provided for @receiveNote.
  ///
  /// In en, this message translates to:
  /// **'Goods count as legally delivered once signed for here. After they leave this warehouse they can no longer be returned to the original seller, so inspect them before packing.'**
  String get receiveNote;

  /// No description provided for @trackingRequired.
  ///
  /// In en, this message translates to:
  /// **'Enter or scan the tracking number'**
  String get trackingRequired;

  /// No description provided for @weightInvalid.
  ///
  /// In en, this message translates to:
  /// **'Weight must be in grams, between 1 and 70000 g'**
  String get weightInvalid;

  /// No description provided for @weightSmall.
  ///
  /// In en, this message translates to:
  /// **'{grams} g — is that right? Weights are in grams.'**
  String weightSmall(String grams);

  /// No description provided for @yes.
  ///
  /// In en, this message translates to:
  /// **'Yes'**
  String get yes;

  /// No description provided for @cancel.
  ///
  /// In en, this message translates to:
  /// **'Cancel'**
  String get cancel;

  /// No description provided for @close.
  ///
  /// In en, this message translates to:
  /// **'Close'**
  String get close;

  /// No description provided for @ok.
  ///
  /// In en, this message translates to:
  /// **'OK'**
  String get ok;

  /// No description provided for @alreadyReceived.
  ///
  /// In en, this message translates to:
  /// **'Already received'**
  String get alreadyReceived;

  /// No description provided for @updateParcel.
  ///
  /// In en, this message translates to:
  /// **'Update location / weight / QC'**
  String get updateParcel;

  /// No description provided for @keepFirst.
  ///
  /// In en, this message translates to:
  /// **'Keep the first scan'**
  String get keepFirst;

  /// No description provided for @customerParcel.
  ///
  /// In en, this message translates to:
  /// **'Customer parcel received'**
  String get customerParcel;

  /// No description provided for @unknownParcel.
  ///
  /// In en, this message translates to:
  /// **'Unknown parcel — recorded for manual matching'**
  String get unknownParcel;

  /// No description provided for @recordedQcFail.
  ///
  /// In en, this message translates to:
  /// **'Recorded with QC failure'**
  String get recordedQcFail;

  /// No description provided for @updated.
  ///
  /// In en, this message translates to:
  /// **'Updated'**
  String get updated;

  /// No description provided for @received.
  ///
  /// In en, this message translates to:
  /// **'Received'**
  String get received;

  /// No description provided for @customer.
  ///
  /// In en, this message translates to:
  /// **'Customer'**
  String get customer;

  /// No description provided for @orderParcels.
  ///
  /// In en, this message translates to:
  /// **'Order {ref} · {n}/{m} parcels here'**
  String orderParcels(String ref, num n, num m);

  /// No description provided for @noOrderLinked.
  ///
  /// In en, this message translates to:
  /// **'No order linked'**
  String get noOrderLinked;

  /// No description provided for @locationIs.
  ///
  /// In en, this message translates to:
  /// **'location {place}'**
  String locationIs(String place);

  /// No description provided for @next.
  ///
  /// In en, this message translates to:
  /// **'Next'**
  String get next;

  /// No description provided for @nextStoreMore.
  ///
  /// In en, this message translates to:
  /// **'Store it: {count} more parcel(s) for this order to come'**
  String nextStoreMore(String count);

  /// No description provided for @queues.
  ///
  /// In en, this message translates to:
  /// **'Warehouse queues'**
  String get queues;

  /// No description provided for @expected.
  ///
  /// In en, this message translates to:
  /// **'Expected'**
  String get expected;

  /// No description provided for @orders.
  ///
  /// In en, this message translates to:
  /// **'Orders'**
  String get orders;

  /// No description provided for @shipments.
  ///
  /// In en, this message translates to:
  /// **'Shipments'**
  String get shipments;

  /// No description provided for @searchQueue.
  ///
  /// In en, this message translates to:
  /// **'Search this queue'**
  String get searchQueue;

  /// No description provided for @status.
  ///
  /// In en, this message translates to:
  /// **'Status'**
  String get status;

  /// No description provided for @allStatuses.
  ///
  /// In en, this message translates to:
  /// **'All statuses'**
  String get allStatuses;

  /// No description provided for @clearFilters.
  ///
  /// In en, this message translates to:
  /// **'Clear filters'**
  String get clearFilters;

  /// No description provided for @noMatches.
  ///
  /// In en, this message translates to:
  /// **'No records match these filters'**
  String get noMatches;

  /// No description provided for @noExpected.
  ///
  /// In en, this message translates to:
  /// **'No expected parcels'**
  String get noExpected;

  /// No description provided for @emptyWarehouse.
  ///
  /// In en, this message translates to:
  /// **'Warehouse is empty'**
  String get emptyWarehouse;

  /// No description provided for @noOrders.
  ///
  /// In en, this message translates to:
  /// **'No orders'**
  String get noOrders;

  /// No description provided for @noShipments.
  ///
  /// In en, this message translates to:
  /// **'No shipments'**
  String get noShipments;

  /// No description provided for @readyToShip.
  ///
  /// In en, this message translates to:
  /// **'Ready to ship'**
  String get readyToShip;

  /// No description provided for @awaitingParcels.
  ///
  /// In en, this message translates to:
  /// **'Awaiting parcels'**
  String get awaitingParcels;

  /// No description provided for @needsAttention.
  ///
  /// In en, this message translates to:
  /// **'Needs attention'**
  String get needsAttention;

  /// No description provided for @storedWait.
  ///
  /// In en, this message translates to:
  /// **'Stored — wait for customer'**
  String get storedWait;

  /// No description provided for @inTransit.
  ///
  /// In en, this message translates to:
  /// **'In transit'**
  String get inTransit;

  /// No description provided for @delivered.
  ///
  /// In en, this message translates to:
  /// **'Delivered'**
  String get delivered;

  /// No description provided for @carrier.
  ///
  /// In en, this message translates to:
  /// **'Carrier'**
  String get carrier;

  /// No description provided for @shop.
  ///
  /// In en, this message translates to:
  /// **'Shop'**
  String get shop;

  /// No description provided for @order.
  ///
  /// In en, this message translates to:
  /// **'Order'**
  String get order;

  /// No description provided for @product.
  ///
  /// In en, this message translates to:
  /// **'Product'**
  String get product;

  /// No description provided for @receivedAt.
  ///
  /// In en, this message translates to:
  /// **'Received at'**
  String get receivedAt;

  /// No description provided for @recipient.
  ///
  /// In en, this message translates to:
  /// **'Recipient'**
  String get recipient;

  /// No description provided for @destination.
  ///
  /// In en, this message translates to:
  /// **'Destination'**
  String get destination;

  /// No description provided for @items.
  ///
  /// In en, this message translates to:
  /// **'Items'**
  String get items;

  /// No description provided for @parcels.
  ///
  /// In en, this message translates to:
  /// **'Parcels'**
  String get parcels;

  /// No description provided for @shippedAt.
  ///
  /// In en, this message translates to:
  /// **'Shipped at'**
  String get shippedAt;

  /// No description provided for @orderId.
  ///
  /// In en, this message translates to:
  /// **'Order ID'**
  String get orderId;

  /// No description provided for @link.
  ///
  /// In en, this message translates to:
  /// **'Link'**
  String get link;

  /// No description provided for @stepIn.
  ///
  /// In en, this message translates to:
  /// **'{n}/{m} in'**
  String stepIn(num n, num m);

  /// No description provided for @stepPhotos.
  ///
  /// In en, this message translates to:
  /// **'Photos'**
  String get stepPhotos;

  /// No description provided for @stepChecked.
  ///
  /// In en, this message translates to:
  /// **'Checked'**
  String get stepChecked;

  /// No description provided for @stepPack.
  ///
  /// In en, this message translates to:
  /// **'Pack & ship'**
  String get stepPack;

  /// No description provided for @extraProtection.
  ///
  /// In en, this message translates to:
  /// **'Extra protection'**
  String get extraProtection;

  /// No description provided for @removeBoxes.
  ///
  /// In en, this message translates to:
  /// **'Remove boxes'**
  String get removeBoxes;

  /// No description provided for @photoRequested.
  ///
  /// In en, this message translates to:
  /// **'Photo inspection requested'**
  String get photoRequested;

  /// No description provided for @awaitingApproval.
  ///
  /// In en, this message translates to:
  /// **'Awaiting buyer approval'**
  String get awaitingApproval;

  /// No description provided for @buyerApproved.
  ///
  /// In en, this message translates to:
  /// **'Buyer approved photos'**
  String get buyerApproved;

  /// No description provided for @buyerProblem.
  ///
  /// In en, this message translates to:
  /// **'Buyer reported a problem'**
  String get buyerProblem;

  /// No description provided for @resolved.
  ///
  /// In en, this message translates to:
  /// **'Resolved'**
  String get resolved;

  /// No description provided for @moreReady.
  ///
  /// In en, this message translates to:
  /// **'+{count} more ready for this customer'**
  String moreReady(String count);

  /// No description provided for @ship.
  ///
  /// In en, this message translates to:
  /// **'Ship…'**
  String get ship;

  /// No description provided for @addPhotos.
  ///
  /// In en, this message translates to:
  /// **'Add inspection photos'**
  String get addPhotos;

  /// No description provided for @replacePhotos.
  ///
  /// In en, this message translates to:
  /// **'Replace inspection photos'**
  String get replacePhotos;

  /// No description provided for @inspectionPhotos.
  ///
  /// In en, this message translates to:
  /// **'Inspection photos'**
  String get inspectionPhotos;

  /// No description provided for @takePhoto.
  ///
  /// In en, this message translates to:
  /// **'Take a photo'**
  String get takePhoto;

  /// No description provided for @choosePhotos.
  ///
  /// In en, this message translates to:
  /// **'Choose photos'**
  String get choosePhotos;

  /// No description provided for @sendPhotos.
  ///
  /// In en, this message translates to:
  /// **'Send photos to buyer'**
  String get sendPhotos;

  /// No description provided for @remove.
  ///
  /// In en, this message translates to:
  /// **'Remove'**
  String get remove;

  /// No description provided for @maxPhotos.
  ///
  /// In en, this message translates to:
  /// **'Up to 8 photos per order'**
  String get maxPhotos;

  /// No description provided for @photoTooLarge.
  ///
  /// In en, this message translates to:
  /// **'A photo is too large'**
  String get photoTooLarge;

  /// No description provided for @photoUnreadable.
  ///
  /// In en, this message translates to:
  /// **'Could not read the photo'**
  String get photoUnreadable;

  /// No description provided for @photosSent.
  ///
  /// In en, this message translates to:
  /// **'Photos sent to the buyer'**
  String get photosSent;

  /// No description provided for @shipOrder.
  ///
  /// In en, this message translates to:
  /// **'Ship order {ref}'**
  String shipOrder(String ref);

  /// No description provided for @itemsCount.
  ///
  /// In en, this message translates to:
  /// **'{count} item(s)'**
  String itemsCount(String count);

  /// No description provided for @sameBox.
  ///
  /// In en, this message translates to:
  /// **'Same customer and address — put in the same box?'**
  String get sameBox;

  /// No description provided for @oneBox.
  ///
  /// In en, this message translates to:
  /// **'One box costs less: the customer gets the shipping saving back automatically.'**
  String get oneBox;

  /// No description provided for @boxCm.
  ///
  /// In en, this message translates to:
  /// **'Box L×W×H (cm)'**
  String get boxCm;

  /// No description provided for @length.
  ///
  /// In en, this message translates to:
  /// **'Length'**
  String get length;

  /// No description provided for @width.
  ///
  /// In en, this message translates to:
  /// **'Width'**
  String get width;

  /// No description provided for @height.
  ///
  /// In en, this message translates to:
  /// **'Height'**
  String get height;

  /// No description provided for @getPrices.
  ///
  /// In en, this message translates to:
  /// **'Get courier prices'**
  String get getPrices;

  /// No description provided for @askingCouriers.
  ///
  /// In en, this message translates to:
  /// **'Asking couriers…'**
  String get askingCouriers;

  /// No description provided for @orByHand.
  ///
  /// In en, this message translates to:
  /// **'Or ship by hand'**
  String get orByHand;

  /// No description provided for @courierDetails.
  ///
  /// In en, this message translates to:
  /// **'Courier details'**
  String get courierDetails;

  /// No description provided for @courier.
  ///
  /// In en, this message translates to:
  /// **'Courier'**
  String get courier;

  /// No description provided for @courierCost.
  ///
  /// In en, this message translates to:
  /// **'Courier cost (what you paid)'**
  String get courierCost;

  /// No description provided for @costHint.
  ///
  /// In en, this message translates to:
  /// **'for profit reports'**
  String get costHint;

  /// No description provided for @shipByHand.
  ///
  /// In en, this message translates to:
  /// **'Ship by hand'**
  String get shipByHand;

  /// No description provided for @weightFirst.
  ///
  /// In en, this message translates to:
  /// **'Enter the weight first'**
  String get weightFirst;

  /// No description provided for @noPrices.
  ///
  /// In en, this message translates to:
  /// **'No prices returned.'**
  String get noPrices;

  /// No description provided for @arrives.
  ///
  /// In en, this message translates to:
  /// **'Arrives {date}'**
  String arrives(String date);

  /// No description provided for @via.
  ///
  /// In en, this message translates to:
  /// **'via {name}'**
  String via(String name);

  /// No description provided for @priceOnly.
  ///
  /// In en, this message translates to:
  /// **'Price only'**
  String get priceOnly;

  /// No description provided for @buyLabel.
  ///
  /// In en, this message translates to:
  /// **'Buy label'**
  String get buyLabel;

  /// No description provided for @booking.
  ///
  /// In en, this message translates to:
  /// **'Booking…'**
  String get booking;

  /// No description provided for @confirmLabel.
  ///
  /// In en, this message translates to:
  /// **'Book {service} for {price}? The courier will charge your account.'**
  String confirmLabel(String service, String price);

  /// No description provided for @labelUnsure.
  ///
  /// In en, this message translates to:
  /// **'The courier did not answer in time. The label may already be booked: check the Shipments list before trying again.'**
  String get labelUnsure;

  /// No description provided for @shippedDone.
  ///
  /// In en, this message translates to:
  /// **'Shipped ✓'**
  String get shippedDone;

  /// No description provided for @printLabel.
  ///
  /// In en, this message translates to:
  /// **'Print label'**
  String get printLabel;

  /// No description provided for @noLabel.
  ///
  /// In en, this message translates to:
  /// **'The courier did not return a label — print it from their website.'**
  String get noLabel;

  /// No description provided for @label.
  ///
  /// In en, this message translates to:
  /// **'Label'**
  String get label;

  /// No description provided for @cost.
  ///
  /// In en, this message translates to:
  /// **'cost {amount}'**
  String cost(String amount);

  /// No description provided for @other.
  ///
  /// In en, this message translates to:
  /// **'Other'**
  String get other;

  /// No description provided for @confirmDelivery.
  ///
  /// In en, this message translates to:
  /// **'Confirm delivery'**
  String get confirmDelivery;

  /// No description provided for @confirmDeliveryAsk.
  ///
  /// In en, this message translates to:
  /// **'Confirm this order was delivered to the buyer?'**
  String get confirmDeliveryAsk;

  /// No description provided for @scanBarcode.
  ///
  /// In en, this message translates to:
  /// **'Scan barcode'**
  String get scanBarcode;

  /// No description provided for @pointCamera.
  ///
  /// In en, this message translates to:
  /// **'Point the camera at the barcode on the parcel.'**
  String get pointCamera;

  /// No description provided for @cameraRefused.
  ///
  /// In en, this message translates to:
  /// **'Camera permission was refused. Allow the camera for Kinan Warehouse in the phone’s settings, or type the number.'**
  String get cameraRefused;

  /// No description provided for @cameraError.
  ///
  /// In en, this message translates to:
  /// **'The camera could not start. Type the number or use a Bluetooth scanner.'**
  String get cameraError;

  /// No description provided for @torch.
  ///
  /// In en, this message translates to:
  /// **'Light'**
  String get torch;

  /// No description provided for @customerStorage.
  ///
  /// In en, this message translates to:
  /// **'Customer storage'**
  String get customerStorage;

  /// No description provided for @customerServices.
  ///
  /// In en, this message translates to:
  /// **'Customer services'**
  String get customerServices;

  /// No description provided for @noStorage.
  ///
  /// In en, this message translates to:
  /// **'No customer parcels in storage'**
  String get noStorage;

  /// No description provided for @noServices.
  ///
  /// In en, this message translates to:
  /// **'No services to do'**
  String get noServices;

  /// No description provided for @bookedKinanShip.
  ///
  /// In en, this message translates to:
  /// **'Booked with Kinan Ship'**
  String get bookedKinanShip;

  /// No description provided for @toMeasure.
  ///
  /// In en, this message translates to:
  /// **'To measure'**
  String get toMeasure;

  /// No description provided for @toDo.
  ///
  /// In en, this message translates to:
  /// **'To do'**
  String get toDo;

  /// No description provided for @waitingCustomer.
  ///
  /// In en, this message translates to:
  /// **'Waiting for the customer'**
  String get waitingCustomer;

  /// No description provided for @customerProblem.
  ///
  /// In en, this message translates to:
  /// **'Customer reported a problem'**
  String get customerProblem;

  /// No description provided for @combineBox.
  ///
  /// In en, this message translates to:
  /// **'Combine into one box'**
  String get combineBox;

  /// No description provided for @photoInspection.
  ///
  /// In en, this message translates to:
  /// **'Photo inspection'**
  String get photoInspection;

  /// No description provided for @combineAsk.
  ///
  /// In en, this message translates to:
  /// **'Combine the chosen parcels into one box? This cannot be undone here.'**
  String get combineAsk;

  /// No description provided for @combineDoneAsk.
  ///
  /// In en, this message translates to:
  /// **'Are all these parcels in one box now? This cannot be undone here.'**
  String get combineDoneAsk;

  /// No description provided for @chooseTwo.
  ///
  /// In en, this message translates to:
  /// **'Choose at least 2 parcels'**
  String get chooseTwo;

  /// No description provided for @boxWeight.
  ///
  /// In en, this message translates to:
  /// **'Weight of the box (g)'**
  String get boxWeight;

  /// No description provided for @measure.
  ///
  /// In en, this message translates to:
  /// **'Measure'**
  String get measure;

  /// No description provided for @saveSize.
  ///
  /// In en, this message translates to:
  /// **'Save size'**
  String get saveSize;

  /// No description provided for @sizeInvalid.
  ///
  /// In en, this message translates to:
  /// **'Each side must be above 0 and up to 270 cm'**
  String get sizeInvalid;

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

  /// No description provided for @kinanPackaging.
  ///
  /// In en, this message translates to:
  /// **'KINAN packaging'**
  String get kinanPackaging;

  /// No description provided for @kinanPackagingOptional.
  ///
  /// In en, this message translates to:
  /// **'KINAN packaging (optional)'**
  String get kinanPackagingOptional;

  /// No description provided for @packagingRequired.
  ///
  /// In en, this message translates to:
  /// **'Repack this parcel in Kinan packaging, then choose its size'**
  String get packagingRequired;

  /// No description provided for @choose.
  ///
  /// In en, this message translates to:
  /// **'Choose'**
  String get choose;

  /// No description provided for @box.
  ///
  /// In en, this message translates to:
  /// **'Box'**
  String get box;

  /// No description provided for @bag.
  ///
  /// In en, this message translates to:
  /// **'Bag'**
  String get bag;

  /// No description provided for @otherSize.
  ///
  /// In en, this message translates to:
  /// **'Other size'**
  String get otherSize;

  /// No description provided for @markSent.
  ///
  /// In en, this message translates to:
  /// **'Mark as sent'**
  String get markSent;

  /// No description provided for @handed.
  ///
  /// In en, this message translates to:
  /// **'Handed to the carrier'**
  String get handed;

  /// No description provided for @handedAsk.
  ///
  /// In en, this message translates to:
  /// **'Has the carrier taken this parcel, with the label on it?'**
  String get handedAsk;

  /// No description provided for @shipReady.
  ///
  /// In en, this message translates to:
  /// **'Put the label on the parcel and give it to the carrier'**
  String get shipReady;

  /// No description provided for @shipUnpaid.
  ///
  /// In en, this message translates to:
  /// **'Waiting for the customer to pay'**
  String get shipUnpaid;

  /// No description provided for @shipPaid.
  ///
  /// In en, this message translates to:
  /// **'Paid. Get it ready; the office books the carrier'**
  String get shipPaid;

  /// No description provided for @shipChecking.
  ///
  /// In en, this message translates to:
  /// **'Wait: the office is checking this booking'**
  String get shipChecking;

  /// No description provided for @customerNote.
  ///
  /// In en, this message translates to:
  /// **'Customer note'**
  String get customerNote;

  /// No description provided for @cancelAsked.
  ///
  /// In en, this message translates to:
  /// **'The customer asked to cancel. Wait for the office'**
  String get cancelAsked;

  /// No description provided for @photoN.
  ///
  /// In en, this message translates to:
  /// **'Photo {n}'**
  String photoN(String n);

  /// No description provided for @maxPhotosSix.
  ///
  /// In en, this message translates to:
  /// **'Up to 6 photos'**
  String get maxPhotosSix;

  /// No description provided for @importDuty.
  ///
  /// In en, this message translates to:
  /// **'Import duty'**
  String get importDuty;

  /// No description provided for @dutyWho.
  ///
  /// In en, this message translates to:
  /// **'Who pays the import duty and tax?'**
  String get dutyWho;

  /// No description provided for @dutyHint.
  ///
  /// In en, this message translates to:
  /// **'It depends on the courier and the service. The customer sees this on the order.'**
  String get dutyHint;

  /// No description provided for @dutyUnsure.
  ///
  /// In en, this message translates to:
  /// **'Not sure'**
  String get dutyUnsure;

  /// No description provided for @dutyKinan.
  ///
  /// In en, this message translates to:
  /// **'Kinan pays'**
  String get dutyKinan;

  /// No description provided for @dutyCustomer.
  ///
  /// In en, this message translates to:
  /// **'The customer pays'**
  String get dutyCustomer;

  /// No description provided for @dutyAsk.
  ///
  /// In en, this message translates to:
  /// **'The customer will read “Nothing to pay on delivery”. Did the courier confirm that Kinan pays the duty and tax?'**
  String get dutyAsk;

  /// No description provided for @ddpUnconfirmed.
  ///
  /// In en, this message translates to:
  /// **'DDP asked for, not confirmed by the carrier'**
  String get ddpUnconfirmed;

  /// No description provided for @labelBought.
  ///
  /// In en, this message translates to:
  /// **'A label was bought, but the order was not marked as shipped'**
  String get labelBought;

  /// No description provided for @labelBuying.
  ///
  /// In en, this message translates to:
  /// **'A label for this order is already being made. Wait a moment and refresh.'**
  String get labelBuying;

  /// No description provided for @labelUnclear.
  ///
  /// In en, this message translates to:
  /// **'The last label purchase had no clear answer'**
  String get labelUnclear;

  /// No description provided for @labelLook.
  ///
  /// In en, this message translates to:
  /// **'Look for this shipment on the courier’s website. If it is booked, enter its tracking number below. If not, tap the button.'**
  String get labelLook;

  /// No description provided for @nothingBooked.
  ///
  /// In en, this message translates to:
  /// **'Nothing is booked'**
  String get nothingBooked;

  /// No description provided for @nothingBookedAsk.
  ///
  /// In en, this message translates to:
  /// **'Did you check on the courier’s website that nothing is booked for this order?'**
  String get nothingBookedAsk;

  /// No description provided for @ourWarehouses.
  ///
  /// In en, this message translates to:
  /// **'Our warehouses'**
  String get ourWarehouses;

  /// No description provided for @warehouse.
  ///
  /// In en, this message translates to:
  /// **'Warehouse'**
  String get warehouse;

  /// No description provided for @notSet.
  ///
  /// In en, this message translates to:
  /// **'Not set'**
  String get notSet;

  /// No description provided for @noAddressYet.
  ///
  /// In en, this message translates to:
  /// **'Street address not added yet: do not send parcels here'**
  String get noAddressYet;
}

class _WarehouseLocalizationsDelegate extends LocalizationsDelegate<WarehouseLocalizations> {
  const _WarehouseLocalizationsDelegate();

  @override
  Future<WarehouseLocalizations> load(Locale locale) {
    return SynchronousFuture<WarehouseLocalizations>(lookupWarehouseLocalizations(locale));
  }

  @override
  bool isSupported(Locale locale) => <String>['ar', 'de', 'en', 'es', 'fr', 'it'].contains(locale.languageCode);

  @override
  bool shouldReload(_WarehouseLocalizationsDelegate old) => false;
}

WarehouseLocalizations lookupWarehouseLocalizations(Locale locale) {
  // Lookup logic when only language code is specified.
  switch (locale.languageCode) {
    case 'ar':
      return WarehouseLocalizationsAr();
    case 'de':
      return WarehouseLocalizationsDe();
    case 'en':
      return WarehouseLocalizationsEn();
    case 'es':
      return WarehouseLocalizationsEs();
    case 'fr':
      return WarehouseLocalizationsFr();
    case 'it':
      return WarehouseLocalizationsIt();
  }

  throw FlutterError(
    'WarehouseLocalizations.delegate failed to load unsupported locale "$locale". This is likely '
    'an issue with the localizations generation tool. Please file an issue '
    'on GitHub with a reproducible sample app and the gen-l10n configuration '
    'that was used.',
  );
}
