import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:material_ui/material_ui.dart' show GlobalMaterialLocalizations;
import 'package:intl/intl.dart' as intl;

import 'seller_localizations_ar.dart';
import 'seller_localizations_de.dart';
import 'seller_localizations_en.dart';
import 'seller_localizations_es.dart';
import 'seller_localizations_fr.dart';
import 'seller_localizations_it.dart';

// ignore_for_file: type=lint

/// Callers can lookup localized strings with an instance of SellerLocalizations
/// returned by `SellerLocalizations.of(context)`.
///
/// Applications need to include `SellerLocalizations.delegate()` in their app's
/// `localizationDelegates` list, and the locales they support in the app's
/// `supportedLocales` list. For example:
///
/// ```dart
/// import 'l10n/seller_localizations.dart';
///
/// return MaterialApp(
///   localizationsDelegates: SellerLocalizations.localizationsDelegates,
///   supportedLocales: SellerLocalizations.supportedLocales,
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
/// be consistent with the languages listed in the SellerLocalizations.supportedLocales
/// property.
abstract class SellerLocalizations {
  SellerLocalizations(String locale) : localeName = intl.Intl.canonicalizedLocale(locale.toString());

  final String localeName;

  static SellerLocalizations of(BuildContext context) {
    return Localizations.of<SellerLocalizations>(context, SellerLocalizations)!;
  }

  static const LocalizationsDelegate<SellerLocalizations> delegate = _SellerLocalizationsDelegate();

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

  /// No description provided for @configError.
  ///
  /// In en, this message translates to:
  /// **'This build has an invalid configuration. Contact support.'**
  String get configError;

  /// No description provided for @parcelTitle.
  ///
  /// In en, this message translates to:
  /// **'Parcel'**
  String get parcelTitle;

  /// No description provided for @deadlineTitle.
  ///
  /// In en, this message translates to:
  /// **'Payment deadline'**
  String get deadlineTitle;

  /// No description provided for @trackingCollectedByCarrier.
  ///
  /// In en, this message translates to:
  /// **'Collected by carrier'**
  String get trackingCollectedByCarrier;

  /// No description provided for @trackingDepartedFromOrigin.
  ///
  /// In en, this message translates to:
  /// **'Departed from origin'**
  String get trackingDepartedFromOrigin;

  /// No description provided for @trackingArrivedAtDestination.
  ///
  /// In en, this message translates to:
  /// **'Arrived at destination'**
  String get trackingArrivedAtDestination;

  /// No description provided for @trackingOutForDelivery.
  ///
  /// In en, this message translates to:
  /// **'Out for delivery'**
  String get trackingOutForDelivery;

  /// No description provided for @trackingReadyForPickup.
  ///
  /// In en, this message translates to:
  /// **'Ready for pickup'**
  String get trackingReadyForPickup;

  /// No description provided for @trackingDeliveryAttemptUnsuccessful.
  ///
  /// In en, this message translates to:
  /// **'Delivery attempt unsuccessful'**
  String get trackingDeliveryAttemptUnsuccessful;

  /// No description provided for @trackingReturningToSender.
  ///
  /// In en, this message translates to:
  /// **'Returning to sender'**
  String get trackingReturningToSender;

  /// No description provided for @trackingShipmentUpdate.
  ///
  /// In en, this message translates to:
  /// **'Shipment update'**
  String get trackingShipmentUpdate;

  /// No description provided for @shopActive.
  ///
  /// In en, this message translates to:
  /// **'active'**
  String get shopActive;

  /// No description provided for @shopPaused.
  ///
  /// In en, this message translates to:
  /// **'paused'**
  String get shopPaused;

  /// No description provided for @shopPending.
  ///
  /// In en, this message translates to:
  /// **'pending'**
  String get shopPending;

  /// No description provided for @shopSuspended.
  ///
  /// In en, this message translates to:
  /// **'suspended'**
  String get shopSuspended;

  /// No description provided for @supplierIssue.
  ///
  /// In en, this message translates to:
  /// **'Kinan is sorting out a supplier issue with this order — nothing to do on your side'**
  String get supplierIssue;

  /// No description provided for @hideSelected.
  ///
  /// In en, this message translates to:
  /// **'Remove the selected orders from your list? Kinan keeps the records.'**
  String get hideSelected;

  /// No description provided for @pickPage.
  ///
  /// In en, this message translates to:
  /// **'Select page'**
  String get pickPage;

  /// No description provided for @bulkWarning.
  ///
  /// In en, this message translates to:
  /// **'Remove selected products? Buyers will no longer see them. Past orders are unaffected. Linked eBay listings may also end.'**
  String get bulkWarning;

  /// No description provided for @supplierNotice.
  ///
  /// In en, this message translates to:
  /// **'Connect your supplier account'**
  String get supplierNotice;

  /// No description provided for @supplierRenew.
  ///
  /// In en, this message translates to:
  /// **'Renew your supplier connection'**
  String get supplierRenew;

  /// No description provided for @ebayNotice.
  ///
  /// In en, this message translates to:
  /// **'Sell on eBay'**
  String get ebayNotice;

  /// No description provided for @websiteOnlyNotice.
  ///
  /// In en, this message translates to:
  /// **'Managed on the Seller Center website.'**
  String get websiteOnlyNotice;

  /// No description provided for @historySales.
  ///
  /// In en, this message translates to:
  /// **'Sales'**
  String get historySales;

  /// No description provided for @historyFee.
  ///
  /// In en, this message translates to:
  /// **'Kinan commission'**
  String get historyFee;

  /// No description provided for @historyRefund.
  ///
  /// In en, this message translates to:
  /// **'Refund'**
  String get historyRefund;

  /// No description provided for @historyNet.
  ///
  /// In en, this message translates to:
  /// **'You earn'**
  String get historyNet;

  /// No description provided for @historyEmpty.
  ///
  /// In en, this message translates to:
  /// **'No earnings yet.'**
  String get historyEmpty;

  /// No description provided for @appTitle.
  ///
  /// In en, this message translates to:
  /// **'Kinan Seller'**
  String get appTitle;

  /// No description provided for @brandSeller.
  ///
  /// In en, this message translates to:
  /// **'Seller'**
  String get brandSeller;

  /// No description provided for @navDashboard.
  ///
  /// In en, this message translates to:
  /// **'Dashboard'**
  String get navDashboard;

  /// No description provided for @navHome.
  ///
  /// In en, this message translates to:
  /// **'Home'**
  String get navHome;

  /// No description provided for @navProducts.
  ///
  /// In en, this message translates to:
  /// **'Products'**
  String get navProducts;

  /// No description provided for @navAdd.
  ///
  /// In en, this message translates to:
  /// **'Add'**
  String get navAdd;

  /// No description provided for @navOrders.
  ///
  /// In en, this message translates to:
  /// **'Orders'**
  String get navOrders;

  /// No description provided for @navEarnings.
  ///
  /// In en, this message translates to:
  /// **'Earnings'**
  String get navEarnings;

  /// No description provided for @navAccount.
  ///
  /// In en, this message translates to:
  /// **'Account'**
  String get navAccount;

  /// No description provided for @signInTitle.
  ///
  /// In en, this message translates to:
  /// **'Sign in to sell on Kinan'**
  String get signInTitle;

  /// No description provided for @signInHint.
  ///
  /// In en, this message translates to:
  /// **'Already shopping on Kinan? You can use the same email or Gmail — your shop is a separate account.'**
  String get signInHint;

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

  /// No description provided for @openShop.
  ///
  /// In en, this message translates to:
  /// **'Open a shop'**
  String get openShop;

  /// No description provided for @openShopHint.
  ///
  /// In en, this message translates to:
  /// **'New shops are opened on the website: Kinan checks every new seller before they can publish.'**
  String get openShopHint;

  /// No description provided for @notSeller.
  ///
  /// In en, this message translates to:
  /// **'This is not a seller account. Customers shop at the Kinan store.'**
  String get notSeller;

  /// No description provided for @goToStore.
  ///
  /// In en, this message translates to:
  /// **'Go to the Kinan store'**
  String get goToStore;

  /// No description provided for @npTitle.
  ///
  /// In en, this message translates to:
  /// **'Choose your own password'**
  String get npTitle;

  /// No description provided for @npBody.
  ///
  /// In en, this message translates to:
  /// **'You signed in with a temporary password. Choose a new one (at least 10 characters) to open your shop.'**
  String get npBody;

  /// No description provided for @npCurrent.
  ///
  /// In en, this message translates to:
  /// **'Temporary password'**
  String get npCurrent;

  /// No description provided for @npNew.
  ///
  /// In en, this message translates to:
  /// **'New password'**
  String get npNew;

  /// No description provided for @npAgain.
  ///
  /// In en, this message translates to:
  /// **'New password again'**
  String get npAgain;

  /// No description provided for @npMismatch.
  ///
  /// In en, this message translates to:
  /// **'The two new passwords are not the same'**
  String get npMismatch;

  /// No description provided for @npShort.
  ///
  /// In en, this message translates to:
  /// **'At least 10 characters'**
  String get npShort;

  /// No description provided for @npSave.
  ///
  /// In en, this message translates to:
  /// **'Save and continue'**
  String get npSave;

  /// No description provided for @npSaved.
  ///
  /// In en, this message translates to:
  /// **'Password saved'**
  String get npSaved;

  /// No description provided for @termsTitle.
  ///
  /// In en, this message translates to:
  /// **'Please accept the Seller Terms'**
  String get termsTitle;

  /// No description provided for @termsBody.
  ///
  /// In en, this message translates to:
  /// **'To keep selling on Kinan, read and accept the current Seller Terms (version {version}). They explain what you may sell, how orders, commission and payouts work, and your rights.'**
  String termsBody(String version);

  /// No description provided for @termsCheck.
  ///
  /// In en, this message translates to:
  /// **'I have read and accept the Seller Terms and the Privacy Policy, and I confirm that I will only sell legal, safe and genuine products.'**
  String get termsCheck;

  /// No description provided for @termsRead.
  ///
  /// In en, this message translates to:
  /// **'Read the Seller Terms'**
  String get termsRead;

  /// No description provided for @privacyRead.
  ///
  /// In en, this message translates to:
  /// **'Read the Privacy Policy'**
  String get privacyRead;

  /// No description provided for @termsAccept.
  ///
  /// In en, this message translates to:
  /// **'Accept and continue'**
  String get termsAccept;

  /// No description provided for @termsTick.
  ///
  /// In en, this message translates to:
  /// **'Please tick the box to accept the Seller Terms'**
  String get termsTick;

  /// No description provided for @verifyReviewTitle.
  ///
  /// In en, this message translates to:
  /// **'Your application is being reviewed'**
  String get verifyReviewTitle;

  /// No description provided for @verifyReviewBody.
  ///
  /// In en, this message translates to:
  /// **'Kinan checks your details and documents, usually within 1–2 working days. We will email you and you can start adding products as soon as your shop is approved.'**
  String get verifyReviewBody;

  /// No description provided for @verifyTitle.
  ///
  /// In en, this message translates to:
  /// **'Confirm who you are'**
  String get verifyTitle;

  /// No description provided for @verifyBody.
  ///
  /// In en, this message translates to:
  /// **'To keep Kinan safe for customers, every seller confirms who they are before opening a shop. It takes about 3 minutes.'**
  String get verifyBody;

  /// No description provided for @verifyRejected.
  ///
  /// In en, this message translates to:
  /// **'Please correct your application'**
  String get verifyRejected;

  /// No description provided for @verifyOnWeb.
  ///
  /// In en, this message translates to:
  /// **'Verify on the website'**
  String get verifyOnWeb;

  /// No description provided for @checkAgain.
  ///
  /// In en, this message translates to:
  /// **'Check again'**
  String get checkAgain;

  /// No description provided for @bannerPaused.
  ///
  /// In en, this message translates to:
  /// **'Your shop is paused'**
  String get bannerPaused;

  /// No description provided for @bannerPausedBody.
  ///
  /// In en, this message translates to:
  /// **'Kinan has switched your shop off for now: your products are hidden from buyers. Your orders and earnings are safe. Contact Kinan support to switch it back on.'**
  String get bannerPausedBody;

  /// No description provided for @bannerSuspended.
  ///
  /// In en, this message translates to:
  /// **'Your shop is suspended'**
  String get bannerSuspended;

  /// No description provided for @bannerSuspendedBody.
  ///
  /// In en, this message translates to:
  /// **'Your products are hidden from buyers. Contact Kinan support for details.'**
  String get bannerSuspendedBody;

  /// No description provided for @hello.
  ///
  /// In en, this message translates to:
  /// **'Hello, {name}'**
  String hello(String name);

  /// No description provided for @helloSub.
  ///
  /// In en, this message translates to:
  /// **'Here’s what needs your attention today.'**
  String get helloSub;

  /// No description provided for @kpiLive.
  ///
  /// In en, this message translates to:
  /// **'Live products'**
  String get kpiLive;

  /// No description provided for @kpiReview.
  ///
  /// In en, this message translates to:
  /// **'In review'**
  String get kpiReview;

  /// No description provided for @kpiChanges.
  ///
  /// In en, this message translates to:
  /// **'Needs changes'**
  String get kpiChanges;

  /// No description provided for @kpiOrders.
  ///
  /// In en, this message translates to:
  /// **'Orders'**
  String get kpiOrders;

  /// No description provided for @kpiAvailable.
  ///
  /// In en, this message translates to:
  /// **'Available to pay out'**
  String get kpiAvailable;

  /// No description provided for @kpiOnTheWay.
  ///
  /// In en, this message translates to:
  /// **'On the way'**
  String get kpiOnTheWay;

  /// No description provided for @attention.
  ///
  /// In en, this message translates to:
  /// **'Needs attention'**
  String get attention;

  /// No description provided for @attnOpen.
  ///
  /// In en, this message translates to:
  /// **'{count} open'**
  String attnOpen(int count);

  /// No description provided for @attnNone.
  ///
  /// In en, this message translates to:
  /// **'Nothing needs you right now.'**
  String get attnNone;

  /// No description provided for @attnPay.
  ///
  /// In en, this message translates to:
  /// **'Orders waiting for your supplier payment'**
  String get attnPay;

  /// No description provided for @attnProblems.
  ///
  /// In en, this message translates to:
  /// **'Orders with a purchase problem'**
  String get attnProblems;

  /// No description provided for @attnRejected.
  ///
  /// In en, this message translates to:
  /// **'Products that need changes'**
  String get attnRejected;

  /// No description provided for @attnUnavailable.
  ///
  /// In en, this message translates to:
  /// **'Products unavailable at the supplier'**
  String get attnUnavailable;

  /// No description provided for @attnSync.
  ///
  /// In en, this message translates to:
  /// **'Products whose last price or stock update failed'**
  String get attnSync;

  /// No description provided for @attnPreparing.
  ///
  /// In en, this message translates to:
  /// **'Orders being prepared'**
  String get attnPreparing;

  /// No description provided for @attnReview.
  ///
  /// In en, this message translates to:
  /// **'Products in review'**
  String get attnReview;

  /// No description provided for @attnMoney.
  ///
  /// In en, this message translates to:
  /// **'Money ready to withdraw: {amount}'**
  String attnMoney(String amount);

  /// No description provided for @withdraw.
  ///
  /// In en, this message translates to:
  /// **'Withdraw'**
  String get withdraw;

  /// No description provided for @recentOrders.
  ///
  /// In en, this message translates to:
  /// **'Recent orders'**
  String get recentOrders;

  /// No description provided for @seeAll.
  ///
  /// In en, this message translates to:
  /// **'See all'**
  String get seeAll;

  /// No description provided for @noOrdersYet.
  ///
  /// In en, this message translates to:
  /// **'No orders yet. Once buyers order your products, they appear here.'**
  String get noOrdersYet;

  /// No description provided for @productsTitle.
  ///
  /// In en, this message translates to:
  /// **'Products'**
  String get productsTitle;

  /// No description provided for @fAll.
  ///
  /// In en, this message translates to:
  /// **'All'**
  String get fAll;

  /// No description provided for @fLive.
  ///
  /// In en, this message translates to:
  /// **'Live'**
  String get fLive;

  /// No description provided for @fReview.
  ///
  /// In en, this message translates to:
  /// **'In review'**
  String get fReview;

  /// No description provided for @fChanges.
  ///
  /// In en, this message translates to:
  /// **'Needs changes'**
  String get fChanges;

  /// No description provided for @fPaused.
  ///
  /// In en, this message translates to:
  /// **'Paused'**
  String get fPaused;

  /// No description provided for @stUnavailable.
  ///
  /// In en, this message translates to:
  /// **'Unavailable from supplier'**
  String get stUnavailable;

  /// No description provided for @options.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 option} other{{count} options}}'**
  String options(int count);

  /// No description provided for @kinanNote.
  ///
  /// In en, this message translates to:
  /// **'Kinan’s note: {note}'**
  String kinanNote(String note);

  /// No description provided for @pause.
  ///
  /// In en, this message translates to:
  /// **'Pause'**
  String get pause;

  /// No description provided for @goLive.
  ///
  /// In en, this message translates to:
  /// **'Go live'**
  String get goLive;

  /// No description provided for @removeProduct.
  ///
  /// In en, this message translates to:
  /// **'Remove from shop'**
  String get removeProduct;

  /// No description provided for @productLive.
  ///
  /// In en, this message translates to:
  /// **'Product is live'**
  String get productLive;

  /// No description provided for @productPaused.
  ///
  /// In en, this message translates to:
  /// **'Product paused'**
  String get productPaused;

  /// No description provided for @removeConfirm.
  ///
  /// In en, this message translates to:
  /// **'Remove this product from your shop? Buyers won’t see it any more; past orders are not affected.'**
  String get removeConfirm;

  /// No description provided for @removed.
  ///
  /// In en, this message translates to:
  /// **'Product removed'**
  String get removed;

  /// No description provided for @cancel.
  ///
  /// In en, this message translates to:
  /// **'Cancel'**
  String get cancel;

  /// No description provided for @kinanCatalogue.
  ///
  /// In en, this message translates to:
  /// **'Kinan catalogue · Kinan ships it'**
  String get kinanCatalogue;

  /// No description provided for @productsEmpty.
  ///
  /// In en, this message translates to:
  /// **'No products yet'**
  String get productsEmpty;

  /// No description provided for @productsEmptyFiltered.
  ///
  /// In en, this message translates to:
  /// **'Nothing in this list'**
  String get productsEmptyFiltered;

  /// No description provided for @productsReviewNote.
  ///
  /// In en, this message translates to:
  /// **'New products and changes to titles, descriptions or photos are reviewed by Kinan before buyers see them. Price changes go live right away.'**
  String get productsReviewNote;

  /// No description provided for @previous.
  ///
  /// In en, this message translates to:
  /// **'Previous'**
  String get previous;

  /// No description provided for @next.
  ///
  /// In en, this message translates to:
  /// **'Next'**
  String get next;

  /// No description provided for @pageOf.
  ///
  /// In en, this message translates to:
  /// **'Page {page} / {pages}'**
  String pageOf(int page, int pages);

  /// No description provided for @ordersTitle.
  ///
  /// In en, this message translates to:
  /// **'Orders'**
  String get ordersTitle;

  /// No description provided for @ordersPrivacy.
  ///
  /// In en, this message translates to:
  /// **'Buyer names and addresses stay private. Kinan takes care of delivery to the buyer.'**
  String get ordersPrivacy;

  /// No description provided for @ordersEmpty.
  ///
  /// In en, this message translates to:
  /// **'No orders yet'**
  String get ordersEmpty;

  /// No description provided for @ordersEmptyBody.
  ///
  /// In en, this message translates to:
  /// **'Paid orders for your products appear here.'**
  String get ordersEmptyBody;

  /// No description provided for @noOpenOrders.
  ///
  /// In en, this message translates to:
  /// **'No open orders'**
  String get noOpenOrders;

  /// No description provided for @cancelledOrders.
  ///
  /// In en, this message translates to:
  /// **'Cancelled orders'**
  String get cancelledOrders;

  /// No description provided for @supplierStatus.
  ///
  /// In en, this message translates to:
  /// **'Supplier: {status}'**
  String supplierStatus(String status);

  /// No description provided for @items.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 item} other{{count} items}}'**
  String items(int count);

  /// No description provided for @earningsTitle.
  ///
  /// In en, this message translates to:
  /// **'Earnings'**
  String get earningsTitle;

  /// No description provided for @eOnTheWay.
  ///
  /// In en, this message translates to:
  /// **'On the way (order not delivered yet)'**
  String get eOnTheWay;

  /// No description provided for @eAvailable.
  ///
  /// In en, this message translates to:
  /// **'Available to withdraw'**
  String get eAvailable;

  /// No description provided for @eInProgress.
  ///
  /// In en, this message translates to:
  /// **'Withdrawal in progress'**
  String get eInProgress;

  /// No description provided for @eWithdrawn.
  ///
  /// In en, this message translates to:
  /// **'Withdrawn'**
  String get eWithdrawn;

  /// No description provided for @flowOnTheWay.
  ///
  /// In en, this message translates to:
  /// **'On the way'**
  String get flowOnTheWay;

  /// No description provided for @flowOnTheWayBody.
  ///
  /// In en, this message translates to:
  /// **'Order paid, not delivered yet'**
  String get flowOnTheWayBody;

  /// No description provided for @flowAvailable.
  ///
  /// In en, this message translates to:
  /// **'Available'**
  String get flowAvailable;

  /// No description provided for @flowAvailableBody.
  ///
  /// In en, this message translates to:
  /// **'Delivered and the return window has ended'**
  String get flowAvailableBody;

  /// No description provided for @flowInProgress.
  ///
  /// In en, this message translates to:
  /// **'Withdrawal in progress'**
  String get flowInProgress;

  /// No description provided for @flowInProgressBody.
  ///
  /// In en, this message translates to:
  /// **'You asked for a payout; Kinan sends it'**
  String get flowInProgressBody;

  /// No description provided for @flowWithdrawn.
  ///
  /// In en, this message translates to:
  /// **'Withdrawn'**
  String get flowWithdrawn;

  /// No description provided for @flowWithdrawnBody.
  ///
  /// In en, this message translates to:
  /// **'Sent to your payout account'**
  String get flowWithdrawnBody;

  /// No description provided for @payoutsTitle.
  ///
  /// In en, this message translates to:
  /// **'Payouts'**
  String get payoutsTitle;

  /// No description provided for @psRequested.
  ///
  /// In en, this message translates to:
  /// **'Requested'**
  String get psRequested;

  /// No description provided for @psProcessing.
  ///
  /// In en, this message translates to:
  /// **'Sending'**
  String get psProcessing;

  /// No description provided for @psPaid.
  ///
  /// In en, this message translates to:
  /// **'Sent'**
  String get psPaid;

  /// No description provided for @psDeclined.
  ///
  /// In en, this message translates to:
  /// **'Declined'**
  String get psDeclined;

  /// No description provided for @entriesTitle.
  ///
  /// In en, this message translates to:
  /// **'Recent earnings'**
  String get entriesTitle;

  /// No description provided for @esPending.
  ///
  /// In en, this message translates to:
  /// **'On the way'**
  String get esPending;

  /// No description provided for @esPayable.
  ///
  /// In en, this message translates to:
  /// **'Available'**
  String get esPayable;

  /// No description provided for @esPaid.
  ///
  /// In en, this message translates to:
  /// **'Paid out'**
  String get esPaid;

  /// No description provided for @payoutsOnWeb.
  ///
  /// In en, this message translates to:
  /// **'Payout accounts and withdrawals are managed in the Seller Center on the website.'**
  String get payoutsOnWeb;

  /// No description provided for @openPayouts.
  ///
  /// In en, this message translates to:
  /// **'Open payouts on the website'**
  String get openPayouts;

  /// No description provided for @accountTitle.
  ///
  /// In en, this message translates to:
  /// **'Account'**
  String get accountTitle;

  /// No description provided for @language.
  ///
  /// In en, this message translates to:
  /// **'Language'**
  String get language;

  /// No description provided for @theme.
  ///
  /// In en, this message translates to:
  /// **'Theme'**
  String get theme;

  /// No description provided for @themeSystem.
  ///
  /// In en, this message translates to:
  /// **'System'**
  String get themeSystem;

  /// No description provided for @themeLight.
  ///
  /// In en, this message translates to:
  /// **'Light'**
  String get themeLight;

  /// No description provided for @themeDark.
  ///
  /// In en, this message translates to:
  /// **'Dark'**
  String get themeDark;

  /// No description provided for @openSellerCenter.
  ///
  /// In en, this message translates to:
  /// **'Open Seller Center on the website'**
  String get openSellerCenter;

  /// No description provided for @sellerTerms.
  ///
  /// In en, this message translates to:
  /// **'Seller Terms'**
  String get sellerTerms;

  /// No description provided for @privacy.
  ///
  /// In en, this message translates to:
  /// **'Privacy Policy'**
  String get privacy;

  /// No description provided for @signOut.
  ///
  /// In en, this message translates to:
  /// **'Sign out'**
  String get signOut;

  /// No description provided for @retry.
  ///
  /// In en, this message translates to:
  /// **'Try again'**
  String get retry;

  /// No description provided for @shopSettings.
  ///
  /// In en, this message translates to:
  /// **'Shop settings'**
  String get shopSettings;

  /// No description provided for @shopName.
  ///
  /// In en, this message translates to:
  /// **'Shop name'**
  String get shopName;

  /// No description provided for @shopNameRequired.
  ///
  /// In en, this message translates to:
  /// **'Enter your shop name'**
  String get shopNameRequired;

  /// No description provided for @shopDescription.
  ///
  /// In en, this message translates to:
  /// **'Shop description'**
  String get shopDescription;

  /// No description provided for @shopDescriptionHint.
  ///
  /// In en, this message translates to:
  /// **'What you sell and why customers will love it'**
  String get shopDescriptionHint;

  /// No description provided for @returnPolicy.
  ///
  /// In en, this message translates to:
  /// **'Return policy'**
  String get returnPolicy;

  /// No description provided for @returnPolicyNote.
  ///
  /// In en, this message translates to:
  /// **'Shown on your shop page and on every product. Keep it clear — international returns are expensive.'**
  String get returnPolicyNote;

  /// No description provided for @defaultMarkup.
  ///
  /// In en, this message translates to:
  /// **'Default markup on supplier cost (%)'**
  String get defaultMarkup;

  /// No description provided for @markupInvalid.
  ///
  /// In en, this message translates to:
  /// **'Enter a markup from 0 to 500'**
  String get markupInvalid;

  /// No description provided for @save.
  ///
  /// In en, this message translates to:
  /// **'Save'**
  String get save;

  /// No description provided for @settingsSaved.
  ///
  /// In en, this message translates to:
  /// **'Settings saved'**
  String get settingsSaved;

  /// No description provided for @commissionLine.
  ///
  /// In en, this message translates to:
  /// **'Commission: {profit}% of profit ({price}% of the price on products you ship yourself) · Status: {status}'**
  String commissionLine(String profit, String price, String status);

  /// No description provided for @shopMediaOnWeb.
  ///
  /// In en, this message translates to:
  /// **'The logo, cover and shop sections are edited in the Seller Center on the website.'**
  String get shopMediaOnWeb;

  /// No description provided for @yourShopInKinan.
  ///
  /// In en, this message translates to:
  /// **'Your shop in Kinan Shop'**
  String get yourShopInKinan;

  /// No description provided for @yourShopInKinanBody.
  ///
  /// In en, this message translates to:
  /// **'See your store the way customers do.'**
  String get yourShopInKinanBody;

  /// No description provided for @viewShop.
  ///
  /// In en, this message translates to:
  /// **'View shop'**
  String get viewShop;

  /// No description provided for @displayPrefs.
  ///
  /// In en, this message translates to:
  /// **'Display preferences'**
  String get displayPrefs;

  /// No description provided for @statsTitle.
  ///
  /// In en, this message translates to:
  /// **'Last 30 days'**
  String get statsTitle;

  /// No description provided for @statsLine.
  ///
  /// In en, this message translates to:
  /// **'{views} views · {orders} orders · {revenue}'**
  String statsLine(int views, int orders, String revenue);

  /// No description provided for @statProduct.
  ///
  /// In en, this message translates to:
  /// **'Product'**
  String get statProduct;

  /// No description provided for @statViews.
  ///
  /// In en, this message translates to:
  /// **'Views'**
  String get statViews;

  /// No description provided for @statOrders.
  ///
  /// In en, this message translates to:
  /// **'Orders'**
  String get statOrders;

  /// No description provided for @statConversion.
  ///
  /// In en, this message translates to:
  /// **'Conversion'**
  String get statConversion;

  /// No description provided for @statsEmpty.
  ///
  /// In en, this message translates to:
  /// **'Views of your products will appear here.'**
  String get statsEmpty;

  /// No description provided for @statsChartLabel.
  ///
  /// In en, this message translates to:
  /// **'Views per day'**
  String get statsChartLabel;

  /// No description provided for @removeFromList.
  ///
  /// In en, this message translates to:
  /// **'Remove from my list'**
  String get removeFromList;

  /// No description provided for @removedFromList.
  ///
  /// In en, this message translates to:
  /// **'Removed from your list'**
  String get removedFromList;

  /// No description provided for @removeAllCancelled.
  ///
  /// In en, this message translates to:
  /// **'Remove all cancelled from my list'**
  String get removeAllCancelled;

  /// No description provided for @removeAllCancelledConfirm.
  ///
  /// In en, this message translates to:
  /// **'Remove all cancelled orders from your list? Kinan keeps its records; they just stop showing here.'**
  String get removeAllCancelledConfirm;

  /// No description provided for @removedCount.
  ///
  /// In en, this message translates to:
  /// **'{count} removed from your list'**
  String removedCount(int count);

  /// No description provided for @statementTitle.
  ///
  /// In en, this message translates to:
  /// **'Account statement'**
  String get statementTitle;

  /// No description provided for @statementBody.
  ///
  /// In en, this message translates to:
  /// **'A PDF of your sales, Kinan commission, refunds and withdrawals for a period, with your balance.'**
  String get statementBody;

  /// No description provided for @periodThisMonth.
  ///
  /// In en, this message translates to:
  /// **'This month'**
  String get periodThisMonth;

  /// No description provided for @periodLastMonth.
  ///
  /// In en, this message translates to:
  /// **'Last month'**
  String get periodLastMonth;

  /// No description provided for @periodLast3Months.
  ///
  /// In en, this message translates to:
  /// **'Last 3 months'**
  String get periodLast3Months;

  /// No description provided for @periodThisYear.
  ///
  /// In en, this message translates to:
  /// **'This year'**
  String get periodThisYear;

  /// No description provided for @dateFrom.
  ///
  /// In en, this message translates to:
  /// **'From'**
  String get dateFrom;

  /// No description provided for @dateTo.
  ///
  /// In en, this message translates to:
  /// **'To'**
  String get dateTo;

  /// No description provided for @downloadPdf.
  ///
  /// In en, this message translates to:
  /// **'Download PDF'**
  String get downloadPdf;

  /// No description provided for @statementFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not make the statement'**
  String get statementFailed;

  /// No description provided for @statementDates.
  ///
  /// In en, this message translates to:
  /// **'The start date is after the end date'**
  String get statementDates;

  /// No description provided for @messages.
  ///
  /// In en, this message translates to:
  /// **'Messages'**
  String get messages;

  /// No description provided for @send.
  ///
  /// In en, this message translates to:
  /// **'Send'**
  String get send;

  /// No description provided for @you.
  ///
  /// In en, this message translates to:
  /// **'You'**
  String get you;

  /// No description provided for @writeToCustomer.
  ///
  /// In en, this message translates to:
  /// **'Write to the customer'**
  String get writeToCustomer;

  /// No description provided for @noOrderMessages.
  ///
  /// In en, this message translates to:
  /// **'No messages yet. Customers can write to you about this order.'**
  String get noOrderMessages;

  /// No description provided for @editPrices.
  ///
  /// In en, this message translates to:
  /// **'Edit prices'**
  String get editPrices;

  /// No description provided for @changePrice.
  ///
  /// In en, this message translates to:
  /// **'Change price'**
  String get changePrice;

  /// No description provided for @prices.
  ///
  /// In en, this message translates to:
  /// **'Prices'**
  String get prices;

  /// No description provided for @markup.
  ///
  /// In en, this message translates to:
  /// **'Markup'**
  String get markup;

  /// No description provided for @applyToAll.
  ///
  /// In en, this message translates to:
  /// **'Apply to all'**
  String get applyToAll;

  /// No description provided for @supplierCost.
  ///
  /// In en, this message translates to:
  /// **'Supplier cost'**
  String get supplierCost;

  /// No description provided for @kinanPrice.
  ///
  /// In en, this message translates to:
  /// **'Kinan price'**
  String get kinanPrice;

  /// No description provided for @stock.
  ///
  /// In en, this message translates to:
  /// **'Stock'**
  String get stock;

  /// No description provided for @standardOption.
  ///
  /// In en, this message translates to:
  /// **'Standard'**
  String get standardOption;

  /// No description provided for @yourPrice.
  ///
  /// In en, this message translates to:
  /// **'Your price ({currency})'**
  String yourPrice(String currency);

  /// No description provided for @marginNote.
  ///
  /// In en, this message translates to:
  /// **'Margin is before Kinan’s commission ({pct}% of the profit). Cost uses ¥{rate} = 1 {currency}.'**
  String marginNote(String pct, String rate, String currency);

  /// No description provided for @everyOptionNeedsPrice.
  ///
  /// In en, this message translates to:
  /// **'Every option needs a price.'**
  String get everyOptionNeedsPrice;

  /// No description provided for @priceAboveKinan.
  ///
  /// In en, this message translates to:
  /// **'The price must be higher than the Kinan price ({price})'**
  String priceAboveKinan(String price);

  /// No description provided for @saveChanges.
  ///
  /// In en, this message translates to:
  /// **'Save changes'**
  String get saveChanges;

  /// No description provided for @pricesUpdated.
  ///
  /// In en, this message translates to:
  /// **'Prices updated'**
  String get pricesUpdated;

  /// No description provided for @pricesGoLive.
  ///
  /// In en, this message translates to:
  /// **'Price changes go live right away. Changing the title, description or photos sends the product back to review.'**
  String get pricesGoLive;

  /// No description provided for @refreshCostStock.
  ///
  /// In en, this message translates to:
  /// **'Refresh cost and stock'**
  String get refreshCostStock;

  /// No description provided for @costStockUpdated.
  ///
  /// In en, this message translates to:
  /// **'Cost and stock updated'**
  String get costStockUpdated;

  /// No description provided for @editDetailsOnWeb.
  ///
  /// In en, this message translates to:
  /// **'Edit title, description and photos on the website'**
  String get editDetailsOnWeb;

  /// No description provided for @kinanCatalogTitle.
  ///
  /// In en, this message translates to:
  /// **'Kinan catalogue'**
  String get kinanCatalogTitle;

  /// No description provided for @catalogIntro.
  ///
  /// In en, this message translates to:
  /// **'{count} products ready to sell. You pay the Kinan price only when a customer buys; your profit is your price − the Kinan price − Kinan’s commission. Delivery is added at checkout.'**
  String catalogIntro(int count);

  /// No description provided for @searchProducts.
  ///
  /// In en, this message translates to:
  /// **'Search products'**
  String get searchProducts;

  /// No description provided for @search.
  ///
  /// In en, this message translates to:
  /// **'Search'**
  String get search;

  /// No description provided for @allDepartments.
  ///
  /// In en, this message translates to:
  /// **'All departments'**
  String get allDepartments;

  /// No description provided for @nothingFound.
  ///
  /// In en, this message translates to:
  /// **'Nothing found'**
  String get nothingFound;

  /// No description provided for @catalogEmptyHint.
  ///
  /// In en, this message translates to:
  /// **'Try another word or department.'**
  String get catalogEmptyHint;

  /// No description provided for @priceFrom.
  ///
  /// In en, this message translates to:
  /// **'(from)'**
  String get priceFrom;

  /// No description provided for @deliveryDays.
  ///
  /// In en, this message translates to:
  /// **'delivery {days} days'**
  String deliveryDays(int days);

  /// No description provided for @inYourShop.
  ///
  /// In en, this message translates to:
  /// **'In your shop'**
  String get inYourShop;

  /// No description provided for @addToMyShop.
  ///
  /// In en, this message translates to:
  /// **'Add to my shop'**
  String get addToMyShop;

  /// No description provided for @addedToShop.
  ///
  /// In en, this message translates to:
  /// **'Added to your shop — it is live'**
  String get addedToShop;

  /// No description provided for @otherStoresSelling.
  ///
  /// In en, this message translates to:
  /// **'Other stores selling this product'**
  String get otherStoresSelling;

  /// No description provided for @youCanStillAdd.
  ///
  /// In en, this message translates to:
  /// **'You can still add it and set your own price.'**
  String get youCanStillAdd;

  /// No description provided for @yourProfit.
  ///
  /// In en, this message translates to:
  /// **'Your profit*'**
  String get yourProfit;

  /// No description provided for @profitNote.
  ///
  /// In en, this message translates to:
  /// **'*Before Kinan’s commission: {pct}% of this profit.'**
  String profitNote(String pct);

  /// No description provided for @deliveryToCustomer.
  ///
  /// In en, this message translates to:
  /// **'Delivery to the customer: about {days} days.'**
  String deliveryToCustomer(int days);

  /// No description provided for @addManually.
  ///
  /// In en, this message translates to:
  /// **'Add a product manually'**
  String get addManually;

  /// No description provided for @editProduct.
  ///
  /// In en, this message translates to:
  /// **'Edit product'**
  String get editProduct;

  /// No description provided for @shopNotActiveForProducts.
  ///
  /// In en, this message translates to:
  /// **'Your shop must be approved before adding products.'**
  String get shopNotActiveForProducts;

  /// No description provided for @photoLinkHttps.
  ///
  /// In en, this message translates to:
  /// **'Photo links must start with https://'**
  String get photoLinkHttps;

  /// No description provided for @upToSixPhotos.
  ///
  /// In en, this message translates to:
  /// **'Up to 6 photos'**
  String get upToSixPhotos;

  /// No description provided for @enterTitle.
  ///
  /// In en, this message translates to:
  /// **'Enter a product title'**
  String get enterTitle;

  /// No description provided for @addOnePhoto.
  ///
  /// In en, this message translates to:
  /// **'Add at least one photo'**
  String get addOnePhoto;

  /// No description provided for @chooseCategory.
  ///
  /// In en, this message translates to:
  /// **'Choose a category'**
  String get chooseCategory;

  /// No description provided for @invalidWeight.
  ///
  /// In en, this message translates to:
  /// **'Invalid weight'**
  String get invalidWeight;

  /// No description provided for @enterPriceFor.
  ///
  /// In en, this message translates to:
  /// **'Enter a price for {name}'**
  String enterPriceFor(String name);

  /// No description provided for @optionNumber.
  ///
  /// In en, this message translates to:
  /// **'option {n}'**
  String optionNumber(int n);

  /// No description provided for @nameEveryOption.
  ///
  /// In en, this message translates to:
  /// **'Give every option a name (e.g. size or colour)'**
  String get nameEveryOption;

  /// No description provided for @invalidStock.
  ///
  /// In en, this message translates to:
  /// **'Invalid stock'**
  String get invalidStock;

  /// No description provided for @invalidCost.
  ///
  /// In en, this message translates to:
  /// **'Invalid cost'**
  String get invalidCost;

  /// No description provided for @sentForReview.
  ///
  /// In en, this message translates to:
  /// **'Sent to Kinan for review'**
  String get sentForReview;

  /// No description provided for @saved.
  ///
  /// In en, this message translates to:
  /// **'Saved'**
  String get saved;

  /// No description provided for @aliexpressShipsDirect.
  ///
  /// In en, this message translates to:
  /// **'Ships straight from AliExpress to the customer (about {days} days). Cost is in {currency}.'**
  String aliexpressShipsDirect(String days, String currency);

  /// No description provided for @taobaoShipsWarehouse.
  ///
  /// In en, this message translates to:
  /// **'Ships to Kinan’s China warehouse, is checked, then sent to the customer with their other items. Cost is in CNY (¥).'**
  String get taobaoShipsWarehouse;

  /// No description provided for @whereFrom.
  ///
  /// In en, this message translates to:
  /// **'Where does it come from?'**
  String get whereFrom;

  /// No description provided for @taobao.
  ///
  /// In en, this message translates to:
  /// **'Taobao'**
  String get taobao;

  /// No description provided for @supplierPlatform.
  ///
  /// In en, this message translates to:
  /// **'Supplier platform'**
  String get supplierPlatform;

  /// No description provided for @aliexpress.
  ///
  /// In en, this message translates to:
  /// **'AliExpress'**
  String get aliexpress;

  /// No description provided for @aliexpressLink.
  ///
  /// In en, this message translates to:
  /// **'AliExpress link'**
  String get aliexpressLink;

  /// No description provided for @taobaoLink.
  ///
  /// In en, this message translates to:
  /// **'Taobao / Tmall link'**
  String get taobaoLink;

  /// No description provided for @supplierLink.
  ///
  /// In en, this message translates to:
  /// **'Supplier link'**
  String get supplierLink;

  /// No description provided for @pasteProductLink.
  ///
  /// In en, this message translates to:
  /// **'Paste the product link or share text'**
  String get pasteProductLink;

  /// No description provided for @onlyKinanSeesLink.
  ///
  /// In en, this message translates to:
  /// **'Only Kinan sees this — we use it to buy the item when it sells.'**
  String get onlyKinanSeesLink;

  /// No description provided for @titleForCustomers.
  ///
  /// In en, this message translates to:
  /// **'Title (shown to customers)'**
  String get titleForCustomers;

  /// No description provided for @photos.
  ///
  /// In en, this message translates to:
  /// **'Photos'**
  String get photos;

  /// No description provided for @photosHint.
  ///
  /// In en, this message translates to:
  /// **'Up to 6. Use your own photos or ones you have the right to use.'**
  String get photosHint;

  /// No description provided for @noPhotosYet.
  ///
  /// In en, this message translates to:
  /// **'No photos yet'**
  String get noPhotosYet;

  /// No description provided for @removePhoto.
  ///
  /// In en, this message translates to:
  /// **'Remove photo'**
  String get removePhoto;

  /// No description provided for @photoLinkHint.
  ///
  /// In en, this message translates to:
  /// **'https://… photo link'**
  String get photoLinkHint;

  /// No description provided for @addPhotoLink.
  ///
  /// In en, this message translates to:
  /// **'Add photo'**
  String get addPhotoLink;

  /// No description provided for @photoRights.
  ///
  /// In en, this message translates to:
  /// **'Add a photo link (https). Adding photos from the phone is on the website for now.'**
  String get photoRights;

  /// No description provided for @optionsAndPrices.
  ///
  /// In en, this message translates to:
  /// **'Options and prices'**
  String get optionsAndPrices;

  /// No description provided for @optionsHint.
  ///
  /// In en, this message translates to:
  /// **'One row per size or colour. Your cost is optional and private — it helps Kinan check your margin.'**
  String get optionsHint;

  /// No description provided for @addOption.
  ///
  /// In en, this message translates to:
  /// **'+ Add option'**
  String get addOption;

  /// No description provided for @category.
  ///
  /// In en, this message translates to:
  /// **'Category'**
  String get category;

  /// No description provided for @choose.
  ///
  /// In en, this message translates to:
  /// **'Choose…'**
  String get choose;

  /// No description provided for @weightPerItem.
  ///
  /// In en, this message translates to:
  /// **'Weight per item (kg)'**
  String get weightPerItem;

  /// No description provided for @weightHint.
  ///
  /// In en, this message translates to:
  /// **'Used to price shipping. Leave empty to use 0.5 kg.'**
  String get weightHint;

  /// No description provided for @description.
  ///
  /// In en, this message translates to:
  /// **'Description'**
  String get description;

  /// No description provided for @searchKeywords.
  ///
  /// In en, this message translates to:
  /// **'Search keywords'**
  String get searchKeywords;

  /// No description provided for @keywordsHint.
  ///
  /// In en, this message translates to:
  /// **'Separate with commas. Customers who search these words find your product.'**
  String get keywordsHint;

  /// No description provided for @arabicTitleDescription.
  ///
  /// In en, this message translates to:
  /// **'Arabic title and description (optional)'**
  String get arabicTitleDescription;

  /// No description provided for @arabicHint.
  ///
  /// In en, this message translates to:
  /// **'Leave empty and Kinan translates your product into Arabic automatically. Write it yourself for the best result.'**
  String get arabicHint;

  /// No description provided for @arabicTitle.
  ///
  /// In en, this message translates to:
  /// **'Arabic title'**
  String get arabicTitle;

  /// No description provided for @arabicDescription.
  ///
  /// In en, this message translates to:
  /// **'Arabic description'**
  String get arabicDescription;

  /// No description provided for @submitForReview.
  ///
  /// In en, this message translates to:
  /// **'Submit for review'**
  String get submitForReview;

  /// No description provided for @kinanReviewsNew.
  ///
  /// In en, this message translates to:
  /// **'Kinan reviews new products before customers see them.'**
  String get kinanReviewsNew;

  /// No description provided for @cost.
  ///
  /// In en, this message translates to:
  /// **'Cost'**
  String get cost;

  /// No description provided for @option.
  ///
  /// In en, this message translates to:
  /// **'Option'**
  String get option;

  /// No description provided for @optional.
  ///
  /// In en, this message translates to:
  /// **'(optional)'**
  String get optional;

  /// No description provided for @optionHint.
  ///
  /// In en, this message translates to:
  /// **'e.g. Black / XL'**
  String get optionHint;

  /// No description provided for @removeOption.
  ///
  /// In en, this message translates to:
  /// **'Remove option'**
  String get removeOption;

  /// No description provided for @price.
  ///
  /// In en, this message translates to:
  /// **'Price'**
  String get price;

  /// No description provided for @optShort.
  ///
  /// In en, this message translates to:
  /// **'opt.'**
  String get optShort;

  /// No description provided for @editDetails.
  ///
  /// In en, this message translates to:
  /// **'Edit title, description and photos'**
  String get editDetails;

  /// No description provided for @slAwaitingPayment.
  ///
  /// In en, this message translates to:
  /// **'Awaiting payment'**
  String get slAwaitingPayment;

  /// No description provided for @slPaid.
  ///
  /// In en, this message translates to:
  /// **'Paid'**
  String get slPaid;

  /// No description provided for @slPreparingYourOrder.
  ///
  /// In en, this message translates to:
  /// **'Preparing your order'**
  String get slPreparingYourOrder;

  /// No description provided for @slQualityCheck.
  ///
  /// In en, this message translates to:
  /// **'Quality check'**
  String get slQualityCheck;

  /// No description provided for @slReadyToShip.
  ///
  /// In en, this message translates to:
  /// **'Ready to ship'**
  String get slReadyToShip;

  /// No description provided for @slShipped.
  ///
  /// In en, this message translates to:
  /// **'Shipped'**
  String get slShipped;

  /// No description provided for @slDelivered.
  ///
  /// In en, this message translates to:
  /// **'Delivered'**
  String get slDelivered;

  /// No description provided for @slCancelled.
  ///
  /// In en, this message translates to:
  /// **'Cancelled'**
  String get slCancelled;

  /// No description provided for @slRefunded.
  ///
  /// In en, this message translates to:
  /// **'Refunded'**
  String get slRefunded;

  /// No description provided for @slNeedsAttention.
  ///
  /// In en, this message translates to:
  /// **'Needs attention'**
  String get slNeedsAttention;

  /// No description provided for @slKinanIsOrderingIt.
  ///
  /// In en, this message translates to:
  /// **'Kinan is ordering it'**
  String get slKinanIsOrderingIt;

  /// No description provided for @slOrderedByKinan.
  ///
  /// In en, this message translates to:
  /// **'Ordered by Kinan'**
  String get slOrderedByKinan;

  /// No description provided for @slBeingPrepared.
  ///
  /// In en, this message translates to:
  /// **'Being prepared'**
  String get slBeingPrepared;

  /// No description provided for @slShippedToTheCustomer.
  ///
  /// In en, this message translates to:
  /// **'Shipped to the customer'**
  String get slShippedToTheCustomer;

  /// No description provided for @slKinanIsReplacingTheSupplierOrder.
  ///
  /// In en, this message translates to:
  /// **'Kinan is replacing the supplier order'**
  String get slKinanIsReplacingTheSupplierOrder;

  /// No description provided for @slToBuyManuallyFromTheSupplier.
  ///
  /// In en, this message translates to:
  /// **'To buy manually from the supplier'**
  String get slToBuyManuallyFromTheSupplier;

  /// No description provided for @slBoughtWaitingForSupplierShipment.
  ///
  /// In en, this message translates to:
  /// **'Bought — waiting for supplier shipment'**
  String get slBoughtWaitingForSupplierShipment;

  /// No description provided for @slSubmitting.
  ///
  /// In en, this message translates to:
  /// **'Submitting'**
  String get slSubmitting;

  /// No description provided for @slBeingCreated.
  ///
  /// In en, this message translates to:
  /// **'Being created'**
  String get slBeingCreated;

  /// No description provided for @slAwaitingSellerPayment.
  ///
  /// In en, this message translates to:
  /// **'Awaiting seller payment'**
  String get slAwaitingSellerPayment;

  /// No description provided for @slPaidAwaitingSupplierShipment.
  ///
  /// In en, this message translates to:
  /// **'Paid, awaiting supplier shipment'**
  String get slPaidAwaitingSupplierShipment;

  /// No description provided for @slShippedToWarehouse.
  ///
  /// In en, this message translates to:
  /// **'Shipped to warehouse'**
  String get slShippedToWarehouse;

  /// No description provided for @slClosed.
  ///
  /// In en, this message translates to:
  /// **'Closed'**
  String get slClosed;

  /// No description provided for @slCreationFailed.
  ///
  /// In en, this message translates to:
  /// **'Creation failed'**
  String get slCreationFailed;

  /// No description provided for @slToOrderOnAliexpress.
  ///
  /// In en, this message translates to:
  /// **'To order on AliExpress'**
  String get slToOrderOnAliexpress;

  /// No description provided for @slOrderedPayItOnAliexpress.
  ///
  /// In en, this message translates to:
  /// **'Ordered — pay it on AliExpress'**
  String get slOrderedPayItOnAliexpress;

  /// No description provided for @slPaidAliexpressPreparing.
  ///
  /// In en, this message translates to:
  /// **'Paid — AliExpress preparing'**
  String get slPaidAliexpressPreparing;

  /// No description provided for @slCancelledOnAliexpress.
  ///
  /// In en, this message translates to:
  /// **'Cancelled on AliExpress'**
  String get slCancelledOnAliexpress;

  /// No description provided for @slToOrderOnCj.
  ///
  /// In en, this message translates to:
  /// **'To order on CJ'**
  String get slToOrderOnCj;

  /// No description provided for @slCreatedOnCjWaitingForPayment.
  ///
  /// In en, this message translates to:
  /// **'Created on CJ — waiting for payment'**
  String get slCreatedOnCjWaitingForPayment;

  /// No description provided for @slPaidCjIsPreparingIt.
  ///
  /// In en, this message translates to:
  /// **'Paid — CJ is preparing it'**
  String get slPaidCjIsPreparingIt;

  /// No description provided for @slCancelledOnCj.
  ///
  /// In en, this message translates to:
  /// **'Cancelled on CJ'**
  String get slCancelledOnCj;

  /// No description provided for @slToOrderOnBanggood.
  ///
  /// In en, this message translates to:
  /// **'To order on Banggood'**
  String get slToOrderOnBanggood;

  /// No description provided for @slCreatedOnBanggoodPayItOnBanggoodComApiorderlist.
  ///
  /// In en, this message translates to:
  /// **'Created on Banggood — pay it on banggood.com → ApiOrderList'**
  String get slCreatedOnBanggoodPayItOnBanggoodComApiorderlist;

  /// No description provided for @slPaidBanggoodIsPreparingIt.
  ///
  /// In en, this message translates to:
  /// **'Paid — Banggood is preparing it'**
  String get slPaidBanggoodIsPreparingIt;

  /// No description provided for @slCancelledOnBanggood.
  ///
  /// In en, this message translates to:
  /// **'Cancelled on Banggood'**
  String get slCancelledOnBanggood;

  /// No description provided for @slKinanIsHandlingIt.
  ///
  /// In en, this message translates to:
  /// **'Kinan is handling it'**
  String get slKinanIsHandlingIt;

  /// No description provided for @addProduct.
  ///
  /// In en, this message translates to:
  /// **'Add product'**
  String get addProduct;

  /// No description provided for @orderCost.
  ///
  /// In en, this message translates to:
  /// **'cost ¥{cost}'**
  String orderCost(String cost);

  /// Store icon in the header: opens the Kinan Shop app, or the shop website
  ///
  /// In en, this message translates to:
  /// **'Kinan Shop'**
  String get openKinanShop;

  /// Sign-in: opens Google's sign-in in the browser
  ///
  /// In en, this message translates to:
  /// **'Continue with Google'**
  String get continueWithGoogle;

  /// No description provided for @googleWaiting.
  ///
  /// In en, this message translates to:
  /// **'Finish signing in with Google in the browser. You will come back here by yourself.'**
  String get googleWaiting;

  /// No description provided for @orEmail.
  ///
  /// In en, this message translates to:
  /// **'Or with email and password'**
  String get orEmail;

  /// No description provided for @googleExpired.
  ///
  /// In en, this message translates to:
  /// **'Sign-in link expired. Please try again.'**
  String get googleExpired;

  /// No description provided for @googleNoSeller.
  ///
  /// In en, this message translates to:
  /// **'This Google account has no seller account yet. Open a shop on the website first.'**
  String get googleNoSeller;

  /// No description provided for @kinanCommissionLine.
  ///
  /// In en, this message translates to:
  /// **'Kinan commission ({pct}%): {amount}'**
  String kinanCommissionLine(String pct, String amount);

  /// No description provided for @netProfitLabel.
  ///
  /// In en, this message translates to:
  /// **'Your net profit per sale (estimate)'**
  String get netProfitLabel;

  /// No description provided for @navMore.
  ///
  /// In en, this message translates to:
  /// **'More'**
  String get navMore;

  /// No description provided for @orderPrivacyNote.
  ///
  /// In en, this message translates to:
  /// **'Warehouse address only — the buyer’s name and address are never shared with you. Supplier parcels go to Kinan’s warehouse.'**
  String get orderPrivacyNote;

  /// No description provided for @addFromLink.
  ///
  /// In en, this message translates to:
  /// **'Add from a product link'**
  String get addFromLink;

  /// No description provided for @productLink.
  ///
  /// In en, this message translates to:
  /// **'Product link'**
  String get productLink;

  /// No description provided for @linkSuppliers.
  ///
  /// In en, this message translates to:
  /// **'Kinan, Taobao, Tmall, AliExpress, CJdropshipping, Banggood or another shop’s page.'**
  String get linkSuppliers;

  /// No description provided for @getProductDetails.
  ///
  /// In en, this message translates to:
  /// **'Get product details'**
  String get getProductDetails;

  /// No description provided for @pasteValidLink.
  ///
  /// In en, this message translates to:
  /// **'Paste a valid product link.'**
  String get pasteValidLink;

  /// No description provided for @pasteKinanProductPage.
  ///
  /// In en, this message translates to:
  /// **'Paste the link of a product page on kinan.shop.'**
  String get pasteKinanProductPage;

  /// No description provided for @kinanNotForResale.
  ///
  /// In en, this message translates to:
  /// **'This Kinan product is not available for resale.'**
  String get kinanNotForResale;

  /// No description provided for @supplierImportOff.
  ///
  /// In en, this message translates to:
  /// **'Supplier import is disabled for this account.'**
  String get supplierImportOff;

  /// No description provided for @supplierUnavailable.
  ///
  /// In en, this message translates to:
  /// **'Supplier connection is unavailable.'**
  String get supplierUnavailable;

  /// No description provided for @alreadyHaveProduct.
  ///
  /// In en, this message translates to:
  /// **'You already have this product — opening it'**
  String get alreadyHaveProduct;

  /// No description provided for @sourcePrice.
  ///
  /// In en, this message translates to:
  /// **'Source price'**
  String get sourcePrice;

  /// No description provided for @continueManually.
  ///
  /// In en, this message translates to:
  /// **'Continue to manual review'**
  String get continueManually;

  /// No description provided for @searchToAdd.
  ///
  /// In en, this message translates to:
  /// **'Or search for products to add'**
  String get searchToAdd;

  /// No description provided for @searchToAddHint.
  ///
  /// In en, this message translates to:
  /// **'Keywords, e.g. desk lamp'**
  String get searchToAddHint;

  /// No description provided for @editBeforePublishing.
  ///
  /// In en, this message translates to:
  /// **'Edit before publishing'**
  String get editBeforePublishing;

  /// No description provided for @shipsFromWarehouse.
  ///
  /// In en, this message translates to:
  /// **'Ships from the {name} warehouse'**
  String shipsFromWarehouse(String name);

  /// No description provided for @clearTitleHint.
  ///
  /// In en, this message translates to:
  /// **'Write a clear English title. Supplier titles are often in Chinese and full of keywords.'**
  String get clearTitleHint;

  /// No description provided for @noSupplierPhotos.
  ///
  /// In en, this message translates to:
  /// **'This item comes from the supplier’s general catalog, so its original photos can’t be used. Add your own photos — buyers won’t see the product without them.'**
  String get noSupplierPhotos;

  /// No description provided for @ownPhotoLinks.
  ///
  /// In en, this message translates to:
  /// **'Your own photos (one https link per line, shown first)'**
  String get ownPhotoLinks;

  /// No description provided for @ownPhotosConfirm.
  ///
  /// In en, this message translates to:
  /// **'I own these photos or have permission to use them.'**
  String get ownPhotosConfirm;

  /// No description provided for @confirmPhotoRights.
  ///
  /// In en, this message translates to:
  /// **'Confirm that you own the photos, or remove them.'**
  String get confirmPhotoRights;

  /// No description provided for @addOwnPhoto.
  ///
  /// In en, this message translates to:
  /// **'Add at least one photo of your own for this product.'**
  String get addOwnPhoto;

  /// No description provided for @marginLabel.
  ///
  /// In en, this message translates to:
  /// **'Margin'**
  String get marginLabel;

  /// No description provided for @uploadSpreadsheet.
  ///
  /// In en, this message translates to:
  /// **'Upload a spreadsheet'**
  String get uploadSpreadsheet;

  /// No description provided for @csvIntro.
  ///
  /// In en, this message translates to:
  /// **'Many products at once from Excel or Google Sheets (saved as CSV).'**
  String get csvIntro;

  /// No description provided for @csvColumns.
  ///
  /// In en, this message translates to:
  /// **'Columns: title, price, stock, option, cost_cny, category, weight_kg, source_link, image_urls, description. Rows with the same title become one product with options. Leave the price empty to use your markup on cost_cny.'**
  String get csvColumns;

  /// No description provided for @csvTemplate.
  ///
  /// In en, this message translates to:
  /// **'Download template'**
  String get csvTemplate;

  /// No description provided for @csvChoose.
  ///
  /// In en, this message translates to:
  /// **'Choose CSV file'**
  String get csvChoose;

  /// No description provided for @csvNoRows.
  ///
  /// In en, this message translates to:
  /// **'No rows found. Check that the first line has the column names.'**
  String get csvNoRows;

  /// No description provided for @csvTooMany.
  ///
  /// In en, this message translates to:
  /// **'Up to {max} rows at a time. Split the file and upload the parts one by one.'**
  String csvTooMany(String max);

  /// No description provided for @csvNotText.
  ///
  /// In en, this message translates to:
  /// **'This file can’t be read. Save the sheet as CSV (UTF-8), up to 2 MB, and choose it again.'**
  String get csvNotText;

  /// No description provided for @csvFound.
  ///
  /// In en, this message translates to:
  /// **'{name}: rows: {rows}, products: {products}'**
  String csvFound(String name, String rows, String products);

  /// No description provided for @csvUnsure.
  ///
  /// In en, this message translates to:
  /// **'No answer came back, so some products may have been added. Check your products before uploading the file again.'**
  String get csvUnsure;

  /// No description provided for @csvCreated.
  ///
  /// In en, this message translates to:
  /// **'Products sent for review: {count}'**
  String csvCreated(String count);

  /// No description provided for @csvFailed.
  ///
  /// In en, this message translates to:
  /// **'Products with problems: {count}'**
  String csvFailed(String count);

  /// No description provided for @csvRow.
  ///
  /// In en, this message translates to:
  /// **'Row {row}, {title}: {error}'**
  String csvRow(String row, String title, String error);

  /// No description provided for @linkBandTitle.
  ///
  /// In en, this message translates to:
  /// **'Add product'**
  String get linkBandTitle;

  /// No description provided for @linkBandBody.
  ///
  /// In en, this message translates to:
  /// **'Paste a link and Kinan fills in the photos and details for you.'**
  String get linkBandBody;
}

class _SellerLocalizationsDelegate extends LocalizationsDelegate<SellerLocalizations> {
  const _SellerLocalizationsDelegate();

  @override
  Future<SellerLocalizations> load(Locale locale) {
    return SynchronousFuture<SellerLocalizations>(lookupSellerLocalizations(locale));
  }

  @override
  bool isSupported(Locale locale) => <String>['ar', 'de', 'en', 'es', 'fr', 'it'].contains(locale.languageCode);

  @override
  bool shouldReload(_SellerLocalizationsDelegate old) => false;
}

SellerLocalizations lookupSellerLocalizations(Locale locale) {
  // Lookup logic when only language code is specified.
  switch (locale.languageCode) {
    case 'ar':
      return SellerLocalizationsAr();
    case 'de':
      return SellerLocalizationsDe();
    case 'en':
      return SellerLocalizationsEn();
    case 'es':
      return SellerLocalizationsEs();
    case 'fr':
      return SellerLocalizationsFr();
    case 'it':
      return SellerLocalizationsIt();
  }

  throw FlutterError(
    'SellerLocalizations.delegate failed to load unsupported locale "$locale". This is likely '
    'an issue with the localizations generation tool. Please file an issue '
    'on GitHub with a reproducible sample app and the gen-l10n configuration '
    'that was used.',
  );
}
