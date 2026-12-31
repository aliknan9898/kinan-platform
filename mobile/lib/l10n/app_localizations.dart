import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:material_ui/material_ui.dart' show GlobalMaterialLocalizations;
import 'package:intl/intl.dart' as intl;

import 'app_localizations_ar.dart';
import 'app_localizations_de.dart';
import 'app_localizations_en.dart';
import 'app_localizations_es.dart';
import 'app_localizations_fr.dart';
import 'app_localizations_it.dart';

// ignore_for_file: type=lint

/// Callers can lookup localized strings with an instance of AppLocalizations
/// returned by `AppLocalizations.of(context)`.
///
/// Applications need to include `AppLocalizations.delegate()` in their app's
/// `localizationDelegates` list, and the locales they support in the app's
/// `supportedLocales` list. For example:
///
/// ```dart
/// import 'l10n/app_localizations.dart';
///
/// return MaterialApp(
///   localizationsDelegates: AppLocalizations.localizationsDelegates,
///   supportedLocales: AppLocalizations.supportedLocales,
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
/// be consistent with the languages listed in the AppLocalizations.supportedLocales
/// property.
abstract class AppLocalizations {
  AppLocalizations(String locale)
    : localeName = intl.Intl.canonicalizedLocale(locale.toString());

  final String localeName;

  static AppLocalizations of(BuildContext context) {
    return Localizations.of<AppLocalizations>(context, AppLocalizations)!;
  }

  static const LocalizationsDelegate<AppLocalizations> delegate =
      _AppLocalizationsDelegate();

  /// A list of this localizations delegate along with the default localizations
  /// delegates.
  ///
  /// Returns a list of localizations delegates containing this delegate along with
  /// GlobalMaterialLocalizations.delegates.
  ///
  /// Additional delegates can be added by appending to this list in
  /// MaterialApp. This list does not have to be used at all if a custom list
  /// of delegates is preferred or required.
  static const List<LocalizationsDelegate<dynamic>> localizationsDelegates =
      <LocalizationsDelegate<dynamic>>[
        delegate,
        ...GlobalMaterialLocalizations.delegates,
      ];

  /// A list of this localizations delegate's supported locales.
  static const List<Locale> supportedLocales = <Locale>[
    Locale('ar'),
    Locale('de'),
    Locale('en'),
    Locale('es'),
    Locale('fr'),
    Locale('it'),
  ];

  /// No description provided for @appTitle.
  ///
  /// In en, this message translates to:
  /// **'Kinan Shop'**
  String get appTitle;

  /// No description provided for @homeGuestGreeting.
  ///
  /// In en, this message translates to:
  /// **'Browse freely — no account needed.'**
  String get homeGuestGreeting;

  /// No description provided for @homeSignedInGreeting.
  ///
  /// In en, this message translates to:
  /// **'Signed in as {name}'**
  String homeSignedInGreeting(String name);

  /// No description provided for @homeExpired.
  ///
  /// In en, this message translates to:
  /// **'Your session ended. Sign in again at checkout — you can keep browsing.'**
  String get homeExpired;

  /// No description provided for @accountTitle.
  ///
  /// In en, this message translates to:
  /// **'Account'**
  String get accountTitle;

  /// No description provided for @signOut.
  ///
  /// In en, this message translates to:
  /// **'Sign out'**
  String get signOut;

  /// No description provided for @deleteAccountEntry.
  ///
  /// In en, this message translates to:
  /// **'Delete account'**
  String get deleteAccountEntry;

  /// No description provided for @deleteTitle.
  ///
  /// In en, this message translates to:
  /// **'Delete your account'**
  String get deleteTitle;

  /// No description provided for @deleteIntro.
  ///
  /// In en, this message translates to:
  /// **'Deleting your account is permanent. It cannot be undone.'**
  String get deleteIntro;

  /// No description provided for @deleteRemovedHeading.
  ///
  /// In en, this message translates to:
  /// **'Deleted straight away'**
  String get deleteRemovedHeading;

  /// No description provided for @deleteRemovedProfile.
  ///
  /// In en, this message translates to:
  /// **'Your profile: name, email address and phone number'**
  String get deleteRemovedProfile;

  /// No description provided for @deleteRemovedAddresses.
  ///
  /// In en, this message translates to:
  /// **'Your saved delivery addresses'**
  String get deleteRemovedAddresses;

  /// No description provided for @deleteRemovedSignIn.
  ///
  /// In en, this message translates to:
  /// **'Your sign-in sessions and the link to Sign in with Apple or Google'**
  String get deleteRemovedSignIn;

  /// No description provided for @deleteRemovedCards.
  ///
  /// In en, this message translates to:
  /// **'Saved payment cards'**
  String get deleteRemovedCards;

  /// No description provided for @deleteRemovedOther.
  ///
  /// In en, this message translates to:
  /// **'Your wishlist, cart and notification settings, and everything stored in this app on this phone'**
  String get deleteRemovedOther;

  /// No description provided for @deleteRemovedReviews.
  ///
  /// In en, this message translates to:
  /// **'Reviews you wrote stay on the products, shown as “Kinan customer”'**
  String get deleteRemovedReviews;

  /// No description provided for @deleteKeptHeading.
  ///
  /// In en, this message translates to:
  /// **'Kept because UK law requires it'**
  String get deleteKeptHeading;

  /// No description provided for @deleteKeptBody.
  ///
  /// In en, this message translates to:
  /// **'Records of completed orders and payments — including the delivery details on those orders — are kept for as long as UK tax and accounting law requires (normally 6 years). They are no longer linked to an account you can sign in to, and are used only to meet legal obligations, such as HMRC records, refunds and fraud prevention.'**
  String get deleteKeptBody;

  /// No description provided for @deleteChecking.
  ///
  /// In en, this message translates to:
  /// **'Checking your account…'**
  String get deleteChecking;

  /// No description provided for @deleteCheckFailed.
  ///
  /// In en, this message translates to:
  /// **'We couldn\'t check your account. Check your connection and try again.'**
  String get deleteCheckFailed;

  /// No description provided for @retry.
  ///
  /// In en, this message translates to:
  /// **'Try again'**
  String get retry;

  /// No description provided for @deleteBlockedOrders.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{You have 1 order on its way.} other{You have {count} orders on their way.}} You can delete the account once they are delivered or cancelled.'**
  String deleteBlockedOrders(int count);

  /// No description provided for @deleteBlockedReturns.
  ///
  /// In en, this message translates to:
  /// **'You have an open return. You can delete the account once it is finished.'**
  String get deleteBlockedReturns;

  /// No description provided for @deleteRefundBalanceNotice.
  ///
  /// In en, this message translates to:
  /// **'You still have a refund balance of {amount}. It will be lost when the account is deleted.'**
  String deleteRefundBalanceNotice(String amount);

  /// No description provided for @deleteRefundBalanceForfeit.
  ///
  /// In en, this message translates to:
  /// **'I give up my refund balance'**
  String get deleteRefundBalanceForfeit;

  /// No description provided for @deleteUnderstand.
  ///
  /// In en, this message translates to:
  /// **'I understand that my account will be deleted permanently'**
  String get deleteUnderstand;

  /// No description provided for @deletePasswordLabel.
  ///
  /// In en, this message translates to:
  /// **'Password'**
  String get deletePasswordLabel;

  /// No description provided for @deletePasswordHelp.
  ///
  /// In en, this message translates to:
  /// **'Enter your password to confirm it\'s you.'**
  String get deletePasswordHelp;

  /// No description provided for @deleteReauthHelp.
  ///
  /// In en, this message translates to:
  /// **'To confirm it\'s you, sign in again with the method you use for KINAN.'**
  String get deleteReauthHelp;

  /// No description provided for @deleteWithPassword.
  ///
  /// In en, this message translates to:
  /// **'Delete my account'**
  String get deleteWithPassword;

  /// No description provided for @deleteWithApple.
  ///
  /// In en, this message translates to:
  /// **'Confirm with Apple and delete'**
  String get deleteWithApple;

  /// No description provided for @deleteWithGoogle.
  ///
  /// In en, this message translates to:
  /// **'Confirm with Google and delete'**
  String get deleteWithGoogle;

  /// No description provided for @deletePhoneLabel.
  ///
  /// In en, this message translates to:
  /// **'Phone number'**
  String get deletePhoneLabel;

  /// No description provided for @deleteSendCode.
  ///
  /// In en, this message translates to:
  /// **'Send code'**
  String get deleteSendCode;

  /// No description provided for @deleteCodeLabel.
  ///
  /// In en, this message translates to:
  /// **'6-digit code'**
  String get deleteCodeLabel;

  /// No description provided for @deleteWithCode.
  ///
  /// In en, this message translates to:
  /// **'Confirm with code and delete'**
  String get deleteWithCode;

  /// No description provided for @deleteInProgress.
  ///
  /// In en, this message translates to:
  /// **'Deleting your account…'**
  String get deleteInProgress;

  /// No description provided for @deleteDone.
  ///
  /// In en, this message translates to:
  /// **'Your account has been deleted.'**
  String get deleteDone;

  /// No description provided for @deleteSessionEnded.
  ///
  /// In en, this message translates to:
  /// **'You\'ve been signed out. If your account still exists, sign in and try again.'**
  String get deleteSessionEnded;

  /// No description provided for @deleteErrWrongPassword.
  ///
  /// In en, this message translates to:
  /// **'That password isn\'t correct.'**
  String get deleteErrWrongPassword;

  /// No description provided for @deleteErrReauth.
  ///
  /// In en, this message translates to:
  /// **'Please confirm it\'s you again, then delete the account.'**
  String get deleteErrReauth;

  /// No description provided for @deleteErrMismatch.
  ///
  /// In en, this message translates to:
  /// **'That sign-in belongs to a different account. Use the account you are signed in with.'**
  String get deleteErrMismatch;

  /// No description provided for @deleteErrNotAllowed.
  ///
  /// In en, this message translates to:
  /// **'This account can\'t be deleted from the app. Please contact support.'**
  String get deleteErrNotAllowed;

  /// No description provided for @deleteErrNotSignedIn.
  ///
  /// In en, this message translates to:
  /// **'Sign in to delete your account.'**
  String get deleteErrNotSignedIn;

  /// No description provided for @deleteErrFailed.
  ///
  /// In en, this message translates to:
  /// **'We couldn\'t reach KINAN. Your account may not have been deleted — try again.'**
  String get deleteErrFailed;

  /// No description provided for @deleteWebLink.
  ///
  /// In en, this message translates to:
  /// **'You can also delete your account on kinan.shop (Account → Delete account).'**
  String get deleteWebLink;

  /// No description provided for @linkSignInTitle.
  ///
  /// In en, this message translates to:
  /// **'Sign in to view this'**
  String get linkSignInTitle;

  /// No description provided for @linkSignInBody.
  ///
  /// In en, this message translates to:
  /// **'This page belongs to your orders. Sign in with the account that placed the order and it opens automatically.'**
  String get linkSignInBody;

  /// No description provided for @linkProductTitle.
  ///
  /// In en, this message translates to:
  /// **'Product'**
  String get linkProductTitle;

  /// No description provided for @linkShopTitle.
  ///
  /// In en, this message translates to:
  /// **'Shop'**
  String get linkShopTitle;

  /// No description provided for @linkOrderTitle.
  ///
  /// In en, this message translates to:
  /// **'Order {id}'**
  String linkOrderTitle(String id);

  /// No description provided for @linkGroupTitle.
  ///
  /// In en, this message translates to:
  /// **'Shipment group {code}'**
  String linkGroupTitle(String code);

  /// No description provided for @linkTrackingTitle.
  ///
  /// In en, this message translates to:
  /// **'Tracking'**
  String get linkTrackingTitle;

  /// No description provided for @linkTrackingBody.
  ///
  /// In en, this message translates to:
  /// **'{carrier} {number}'**
  String linkTrackingBody(String carrier, String number);

  /// No description provided for @linkReturnTitle.
  ///
  /// In en, this message translates to:
  /// **'Return {code}'**
  String linkReturnTitle(String code);

  /// No description provided for @notificationView.
  ///
  /// In en, this message translates to:
  /// **'View'**
  String get notificationView;

  /// No description provided for @errorNetwork.
  ///
  /// In en, this message translates to:
  /// **'No connection. Check your internet and try again.'**
  String get errorNetwork;

  /// No description provided for @errorGeneric.
  ///
  /// In en, this message translates to:
  /// **'Something went wrong. Please try again.'**
  String get errorGeneric;

  /// No description provided for @ddpIncluded.
  ///
  /// In en, this message translates to:
  /// **'Duties & taxes included'**
  String get ddpIncluded;

  /// No description provided for @qtyLess.
  ///
  /// In en, this message translates to:
  /// **'Fewer'**
  String get qtyLess;

  /// No description provided for @qtyMore.
  ///
  /// In en, this message translates to:
  /// **'More'**
  String get qtyMore;

  /// No description provided for @navHome.
  ///
  /// In en, this message translates to:
  /// **'Home'**
  String get navHome;

  /// No description provided for @navSearch.
  ///
  /// In en, this message translates to:
  /// **'Search'**
  String get navSearch;

  /// No description provided for @navCart.
  ///
  /// In en, this message translates to:
  /// **'Cart'**
  String get navCart;

  /// No description provided for @navCategories.
  ///
  /// In en, this message translates to:
  /// **'Categories'**
  String get navCategories;

  /// No description provided for @navAccount.
  ///
  /// In en, this message translates to:
  /// **'Account'**
  String get navAccount;

  /// No description provided for @homeFeatured.
  ///
  /// In en, this message translates to:
  /// **'Popular now'**
  String get homeFeatured;

  /// No description provided for @homeEmpty.
  ///
  /// In en, this message translates to:
  /// **'New products are on their way.'**
  String get homeEmpty;

  /// No description provided for @homeTrust.
  ///
  /// In en, this message translates to:
  /// **'The price you see is the price you pay: import duties and VAT are included, nothing more to pay on delivery.'**
  String get homeTrust;

  /// No description provided for @searchHint.
  ///
  /// In en, this message translates to:
  /// **'Search products or shops'**
  String get searchHint;

  /// No description provided for @searchStart.
  ///
  /// In en, this message translates to:
  /// **'Search the whole KINAN catalogue.'**
  String get searchStart;

  /// No description provided for @searchNoResults.
  ///
  /// In en, this message translates to:
  /// **'No results for “{query}”'**
  String searchNoResults(String query);

  /// No description provided for @productNotAvailable.
  ///
  /// In en, this message translates to:
  /// **'Not available for delivery to your country.'**
  String get productNotAvailable;

  /// No description provided for @productOutOfStock.
  ///
  /// In en, this message translates to:
  /// **'Out of stock'**
  String get productOutOfStock;

  /// No description provided for @productChooseOption.
  ///
  /// In en, this message translates to:
  /// **'Choose an option'**
  String get productChooseOption;

  /// No description provided for @addToCart.
  ///
  /// In en, this message translates to:
  /// **'Add to cart'**
  String get addToCart;

  /// No description provided for @addedToCart.
  ///
  /// In en, this message translates to:
  /// **'Added to your cart'**
  String get addedToCart;

  /// No description provided for @viewCart.
  ///
  /// In en, this message translates to:
  /// **'View cart'**
  String get viewCart;

  /// No description provided for @productDescription.
  ///
  /// In en, this message translates to:
  /// **'Description'**
  String get productDescription;

  /// No description provided for @productSoldBy.
  ///
  /// In en, this message translates to:
  /// **'Sold by {shop}'**
  String productSoldBy(String shop);

  /// No description provided for @deliveryBusinessDays.
  ///
  /// In en, this message translates to:
  /// **'Delivered in {min}–{max} business days'**
  String deliveryBusinessDays(int min, int max);

  /// No description provided for @deliveryCalendarDays.
  ///
  /// In en, this message translates to:
  /// **'Delivered in {min}–{max} days'**
  String deliveryCalendarDays(int min, int max);

  /// No description provided for @returns14.
  ///
  /// In en, this message translates to:
  /// **'14-day returns'**
  String get returns14;

  /// No description provided for @securePayment.
  ///
  /// In en, this message translates to:
  /// **'Secure payment with Apple Pay, Google Pay or card'**
  String get securePayment;

  /// No description provided for @cartTitle.
  ///
  /// In en, this message translates to:
  /// **'Cart'**
  String get cartTitle;

  /// No description provided for @cartEmpty.
  ///
  /// In en, this message translates to:
  /// **'Your cart is empty.'**
  String get cartEmpty;

  /// No description provided for @cartStartShopping.
  ///
  /// In en, this message translates to:
  /// **'Start shopping'**
  String get cartStartShopping;

  /// No description provided for @cartRemove.
  ///
  /// In en, this message translates to:
  /// **'Remove'**
  String get cartRemove;

  /// No description provided for @cartSubtotal.
  ///
  /// In en, this message translates to:
  /// **'Subtotal'**
  String get cartSubtotal;

  /// No description provided for @cartSubtotalNote.
  ///
  /// In en, this message translates to:
  /// **'Delivery and the final total are confirmed at checkout.'**
  String get cartSubtotalNote;

  /// No description provided for @cartCheckout.
  ///
  /// In en, this message translates to:
  /// **'Check out'**
  String get cartCheckout;

  /// No description provided for @cartSyncPending.
  ///
  /// In en, this message translates to:
  /// **'Saved on this phone. It will sync with your account when you are back online.'**
  String get cartSyncPending;

  /// No description provided for @checkoutTitle.
  ///
  /// In en, this message translates to:
  /// **'Checkout'**
  String get checkoutTitle;

  /// No description provided for @checkoutAddress.
  ///
  /// In en, this message translates to:
  /// **'Delivery address'**
  String get checkoutAddress;

  /// No description provided for @fieldName.
  ///
  /// In en, this message translates to:
  /// **'Full name'**
  String get fieldName;

  /// No description provided for @fieldPhone.
  ///
  /// In en, this message translates to:
  /// **'Phone (for the courier)'**
  String get fieldPhone;

  /// No description provided for @fieldCountry.
  ///
  /// In en, this message translates to:
  /// **'Country'**
  String get fieldCountry;

  /// No description provided for @fieldCity.
  ///
  /// In en, this message translates to:
  /// **'City'**
  String get fieldCity;

  /// No description provided for @fieldLine1.
  ///
  /// In en, this message translates to:
  /// **'Address line 1'**
  String get fieldLine1;

  /// No description provided for @fieldLine2.
  ///
  /// In en, this message translates to:
  /// **'Address line 2 (optional)'**
  String get fieldLine2;

  /// No description provided for @fieldPostcode.
  ///
  /// In en, this message translates to:
  /// **'Postcode'**
  String get fieldPostcode;

  /// No description provided for @fieldRequired.
  ///
  /// In en, this message translates to:
  /// **'Required'**
  String get fieldRequired;

  /// No description provided for @checkoutDelivery.
  ///
  /// In en, this message translates to:
  /// **'Delivery'**
  String get checkoutDelivery;

  /// No description provided for @checkoutDeliveryFree.
  ///
  /// In en, this message translates to:
  /// **'Free'**
  String get checkoutDeliveryFree;

  /// No description provided for @checkoutEstimating.
  ///
  /// In en, this message translates to:
  /// **'Calculating delivery…'**
  String get checkoutEstimating;

  /// No description provided for @checkoutTotalNote.
  ///
  /// In en, this message translates to:
  /// **'Your card is charged the order total shown on the payment sheet.'**
  String get checkoutTotalNote;

  /// No description provided for @checkoutPay.
  ///
  /// In en, this message translates to:
  /// **'Place order and pay'**
  String get checkoutPay;

  /// No description provided for @checkoutPaid.
  ///
  /// In en, this message translates to:
  /// **'Payment received. Thank you!'**
  String get checkoutPaid;

  /// No description provided for @checkoutProcessing.
  ///
  /// In en, this message translates to:
  /// **'Your payment is being confirmed. Your order will update shortly.'**
  String get checkoutProcessing;

  /// No description provided for @checkoutCancelled.
  ///
  /// In en, this message translates to:
  /// **'Payment cancelled. Your order is saved: you can pay from your orders.'**
  String get checkoutCancelled;

  /// No description provided for @checkoutFailed.
  ///
  /// In en, this message translates to:
  /// **'The payment did not go through. You have not been charged.'**
  String get checkoutFailed;

  /// No description provided for @checkoutUnavailable.
  ///
  /// In en, this message translates to:
  /// **'Card payment is not available right now. Your order is saved: you can pay from your orders.'**
  String get checkoutUnavailable;

  /// No description provided for @signInTitle.
  ///
  /// In en, this message translates to:
  /// **'Sign in to continue'**
  String get signInTitle;

  /// No description provided for @signInSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Track orders, manage returns and check out.'**
  String get signInSubtitle;

  /// No description provided for @signInApple.
  ///
  /// In en, this message translates to:
  /// **'Continue with Apple'**
  String get signInApple;

  /// No description provided for @signInGoogle.
  ///
  /// In en, this message translates to:
  /// **'Continue with Google'**
  String get signInGoogle;

  /// No description provided for @signInEmail.
  ///
  /// In en, this message translates to:
  /// **'Continue with email'**
  String get signInEmail;

  /// No description provided for @fieldEmail.
  ///
  /// In en, this message translates to:
  /// **'Email'**
  String get fieldEmail;

  /// No description provided for @fieldPassword.
  ///
  /// In en, this message translates to:
  /// **'Password'**
  String get fieldPassword;

  /// No description provided for @signInSubmit.
  ///
  /// In en, this message translates to:
  /// **'Sign in'**
  String get signInSubmit;

  /// No description provided for @registerSubmit.
  ///
  /// In en, this message translates to:
  /// **'Create account'**
  String get registerSubmit;

  /// No description provided for @signInShowRegister.
  ///
  /// In en, this message translates to:
  /// **'New to KINAN? Create an account'**
  String get signInShowRegister;

  /// No description provided for @signInShowLogin.
  ///
  /// In en, this message translates to:
  /// **'Already have an account? Sign in'**
  String get signInShowLogin;

  /// No description provided for @signInFailed.
  ///
  /// In en, this message translates to:
  /// **'Sign-in failed. Please try again.'**
  String get signInFailed;

  /// No description provided for @signInWrongPassword.
  ///
  /// In en, this message translates to:
  /// **'Email or password is not correct.'**
  String get signInWrongPassword;

  /// No description provided for @signInPasswordRule.
  ///
  /// In en, this message translates to:
  /// **'At least 8 characters'**
  String get signInPasswordRule;

  /// No description provided for @ordersTitle.
  ///
  /// In en, this message translates to:
  /// **'Orders'**
  String get ordersTitle;

  /// No description provided for @ordersEmpty.
  ///
  /// In en, this message translates to:
  /// **'No orders yet.'**
  String get ordersEmpty;

  /// No description provided for @orderItems.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 item} other{{count} items}}'**
  String orderItems(int count);

  /// No description provided for @statusPendingPayment.
  ///
  /// In en, this message translates to:
  /// **'Awaiting payment'**
  String get statusPendingPayment;

  /// No description provided for @statusPaid.
  ///
  /// In en, this message translates to:
  /// **'Paid'**
  String get statusPaid;

  /// No description provided for @statusProcessing.
  ///
  /// In en, this message translates to:
  /// **'Being prepared'**
  String get statusProcessing;

  /// No description provided for @statusShipped.
  ///
  /// In en, this message translates to:
  /// **'On its way'**
  String get statusShipped;

  /// No description provided for @statusDelivered.
  ///
  /// In en, this message translates to:
  /// **'Delivered'**
  String get statusDelivered;

  /// No description provided for @statusCancelled.
  ///
  /// In en, this message translates to:
  /// **'Cancelled'**
  String get statusCancelled;

  /// No description provided for @statusRefunded.
  ///
  /// In en, this message translates to:
  /// **'Refunded'**
  String get statusRefunded;

  /// No description provided for @statusAttention.
  ///
  /// In en, this message translates to:
  /// **'Needs attention'**
  String get statusAttention;

  /// No description provided for @orderPayNow.
  ///
  /// In en, this message translates to:
  /// **'Pay now'**
  String get orderPayNow;

  /// No description provided for @orderConsolidationTitle.
  ///
  /// In en, this message translates to:
  /// **'Your parcels are combined into one delivery'**
  String get orderConsolidationTitle;

  /// No description provided for @orderParcelsArrived.
  ///
  /// In en, this message translates to:
  /// **'{arrived} of {expected} parcels at our hub'**
  String orderParcelsArrived(int arrived, int expected);

  /// No description provided for @consCollecting.
  ///
  /// In en, this message translates to:
  /// **'Collecting your parcels'**
  String get consCollecting;

  /// No description provided for @consWaiting.
  ///
  /// In en, this message translates to:
  /// **'Waiting for parcels'**
  String get consWaiting;

  /// No description provided for @consReady.
  ///
  /// In en, this message translates to:
  /// **'Being packed into one parcel'**
  String get consReady;

  /// No description provided for @consDispatched.
  ///
  /// In en, this message translates to:
  /// **'Dispatched to you'**
  String get consDispatched;

  /// No description provided for @consOnHold.
  ///
  /// In en, this message translates to:
  /// **'On hold, our team is checking'**
  String get consOnHold;

  /// No description provided for @orderShipments.
  ///
  /// In en, this message translates to:
  /// **'Parcel tracking'**
  String get orderShipments;

  /// No description provided for @orderNoTrackingYet.
  ///
  /// In en, this message translates to:
  /// **'Tracking appears here as soon as your parcel ships.'**
  String get orderNoTrackingYet;

  /// No description provided for @orderOpenCarrier.
  ///
  /// In en, this message translates to:
  /// **'Open the carrier\'s page'**
  String get orderOpenCarrier;

  /// No description provided for @orderReturn.
  ///
  /// In en, this message translates to:
  /// **'Return or report a problem'**
  String get orderReturn;

  /// No description provided for @returnsTitle.
  ///
  /// In en, this message translates to:
  /// **'Returns'**
  String get returnsTitle;

  /// No description provided for @returnsEmpty.
  ///
  /// In en, this message translates to:
  /// **'No returns.'**
  String get returnsEmpty;

  /// No description provided for @returnTypeDamaged.
  ///
  /// In en, this message translates to:
  /// **'Damaged or faulty'**
  String get returnTypeDamaged;

  /// No description provided for @returnTypeChangeOfMind.
  ///
  /// In en, this message translates to:
  /// **'Changed my mind'**
  String get returnTypeChangeOfMind;

  /// No description provided for @returnEvidence.
  ///
  /// In en, this message translates to:
  /// **'Photos or a short video'**
  String get returnEvidence;

  /// No description provided for @returnEvidenceHint.
  ///
  /// In en, this message translates to:
  /// **'Required for damaged or faulty items. Up to 6 files.'**
  String get returnEvidenceHint;

  /// No description provided for @returnAddFromLibrary.
  ///
  /// In en, this message translates to:
  /// **'Choose from library'**
  String get returnAddFromLibrary;

  /// No description provided for @returnTakePhoto.
  ///
  /// In en, this message translates to:
  /// **'Take a photo'**
  String get returnTakePhoto;

  /// No description provided for @returnNote.
  ///
  /// In en, this message translates to:
  /// **'Tell us what happened (optional)'**
  String get returnNote;

  /// No description provided for @returnSubmit.
  ///
  /// In en, this message translates to:
  /// **'Send request'**
  String get returnSubmit;

  /// No description provided for @returnSubmitted.
  ///
  /// In en, this message translates to:
  /// **'Request {code} sent. We reply within 2 business days.'**
  String returnSubmitted(String code);

  /// No description provided for @returnUploading.
  ///
  /// In en, this message translates to:
  /// **'Uploading…'**
  String get returnUploading;

  /// No description provided for @returnErrNoEvidence.
  ///
  /// In en, this message translates to:
  /// **'Add at least one photo or video of the damage.'**
  String get returnErrNoEvidence;

  /// No description provided for @returnErrTooMany.
  ///
  /// In en, this message translates to:
  /// **'Up to 6 files.'**
  String get returnErrTooMany;

  /// No description provided for @returnErrTooLarge.
  ///
  /// In en, this message translates to:
  /// **'A file is too large (photos up to 10 MB, videos up to 50 MB).'**
  String get returnErrTooLarge;

  /// No description provided for @returnErrUnsupported.
  ///
  /// In en, this message translates to:
  /// **'This file type is not supported.'**
  String get returnErrUnsupported;

  /// No description provided for @returnStatusUnderReview.
  ///
  /// In en, this message translates to:
  /// **'Under review'**
  String get returnStatusUnderReview;

  /// No description provided for @returnStatusOffered.
  ///
  /// In en, this message translates to:
  /// **'Offer ready'**
  String get returnStatusOffered;

  /// No description provided for @returnStatusApproved.
  ///
  /// In en, this message translates to:
  /// **'Approved'**
  String get returnStatusApproved;

  /// No description provided for @returnStatusAwaiting.
  ///
  /// In en, this message translates to:
  /// **'Waiting for the item'**
  String get returnStatusAwaiting;

  /// No description provided for @returnStatusRefunded.
  ///
  /// In en, this message translates to:
  /// **'Refunded'**
  String get returnStatusRefunded;

  /// No description provided for @returnStatusResolved.
  ///
  /// In en, this message translates to:
  /// **'Resolved'**
  String get returnStatusResolved;

  /// No description provided for @returnStatusRejected.
  ///
  /// In en, this message translates to:
  /// **'Not accepted'**
  String get returnStatusRejected;

  /// No description provided for @accountGuestBody.
  ///
  /// In en, this message translates to:
  /// **'Sign in to see your orders and returns.'**
  String get accountGuestBody;

  /// No description provided for @accountSignIn.
  ///
  /// In en, this message translates to:
  /// **'Sign in'**
  String get accountSignIn;

  /// No description provided for @accountOrders.
  ///
  /// In en, this message translates to:
  /// **'Orders'**
  String get accountOrders;

  /// No description provided for @accountReturns.
  ///
  /// In en, this message translates to:
  /// **'Returns'**
  String get accountReturns;

  /// No description provided for @accountCurrency.
  ///
  /// In en, this message translates to:
  /// **'Currency'**
  String get accountCurrency;

  /// No description provided for @accountCurrencyAuto.
  ///
  /// In en, this message translates to:
  /// **'Automatic'**
  String get accountCurrencyAuto;

  /// No description provided for @navShop.
  ///
  /// In en, this message translates to:
  /// **'Shop'**
  String get navShop;

  /// No description provided for @navOrders.
  ///
  /// In en, this message translates to:
  /// **'Orders'**
  String get navOrders;

  /// No description provided for @allProducts.
  ///
  /// In en, this message translates to:
  /// **'All products'**
  String get allProducts;

  /// No description provided for @apply.
  ///
  /// In en, this message translates to:
  /// **'Apply'**
  String get apply;

  /// No description provided for @backToShop.
  ///
  /// In en, this message translates to:
  /// **'Back to shop'**
  String get backToShop;

  /// No description provided for @campaignSoon.
  ///
  /// In en, this message translates to:
  /// **'Starts soon · up to {pct}% off'**
  String campaignSoon(int pct);

  /// No description provided for @campaignUpTo.
  ///
  /// In en, this message translates to:
  /// **'Up to {pct}% off · new deals every day'**
  String campaignUpTo(int pct);

  /// No description provided for @cardDays.
  ///
  /// In en, this message translates to:
  /// **'days'**
  String get cardDays;

  /// No description provided for @cardDelivery.
  ///
  /// In en, this message translates to:
  /// **'Delivery'**
  String get cardDelivery;

  /// No description provided for @changeCountry.
  ///
  /// In en, this message translates to:
  /// **'Change country'**
  String get changeCountry;

  /// No description provided for @chipAll.
  ///
  /// In en, this message translates to:
  /// **'All'**
  String get chipAll;

  /// No description provided for @clearSearch.
  ///
  /// In en, this message translates to:
  /// **'Clear'**
  String get clearSearch;

  /// No description provided for @collectionEnded.
  ///
  /// In en, this message translates to:
  /// **'This collection has ended'**
  String get collectionEnded;

  /// No description provided for @collectionEndedBody.
  ///
  /// In en, this message translates to:
  /// **'Browse everything else in the shop.'**
  String get collectionEndedBody;

  /// No description provided for @countryChanged.
  ///
  /// In en, this message translates to:
  /// **'Delivery country: {name}'**
  String countryChanged(String name);

  /// No description provided for @countryConfirm.
  ///
  /// In en, this message translates to:
  /// **'Confirm delivery country'**
  String get countryConfirm;

  /// No description provided for @countryFoot.
  ///
  /// In en, this message translates to:
  /// **'You can change your country at any time.'**
  String get countryFoot;

  /// No description provided for @countryNoMatch.
  ///
  /// In en, this message translates to:
  /// **'No country matches your search.'**
  String get countryNoMatch;

  /// No description provided for @countrySearch.
  ///
  /// In en, this message translates to:
  /// **'Search countries'**
  String get countrySearch;

  /// No description provided for @countrySub.
  ///
  /// In en, this message translates to:
  /// **'We’ll show products that ship to your country.'**
  String get countrySub;

  /// No description provided for @countrySuggested.
  ///
  /// In en, this message translates to:
  /// **'Suggested'**
  String get countrySuggested;

  /// No description provided for @countryTitle.
  ///
  /// In en, this message translates to:
  /// **'Where should we deliver your order?'**
  String get countryTitle;

  /// No description provided for @dealLabel.
  ///
  /// In en, this message translates to:
  /// **'Deal'**
  String get dealLabel;

  /// No description provided for @dealsDaily.
  ///
  /// In en, this message translates to:
  /// **'New deals every day at midnight'**
  String get dealsDaily;

  /// No description provided for @dealsFailed.
  ///
  /// In en, this message translates to:
  /// **'Deals could not load'**
  String get dealsFailed;

  /// No description provided for @deliverTo.
  ///
  /// In en, this message translates to:
  /// **'Deliver to'**
  String get deliverTo;

  /// No description provided for @deliveryCountry.
  ///
  /// In en, this message translates to:
  /// **'Delivery country'**
  String get deliveryCountry;

  /// No description provided for @departmentFast.
  ///
  /// In en, this message translates to:
  /// **'Fast delivery in Europe & UK'**
  String get departmentFast;

  /// No description provided for @departmentLine.
  ///
  /// In en, this message translates to:
  /// **'Popular products shipped fast from European and UK warehouses.'**
  String get departmentLine;

  /// No description provided for @endsIn.
  ///
  /// In en, this message translates to:
  /// **'Ends in'**
  String get endsIn;

  /// No description provided for @loadingMore.
  ///
  /// In en, this message translates to:
  /// **'Loading more products…'**
  String get loadingMore;

  /// No description provided for @maxPrice.
  ///
  /// In en, this message translates to:
  /// **'Max {symbol}'**
  String maxPrice(String symbol);

  /// No description provided for @minPrice.
  ///
  /// In en, this message translates to:
  /// **'Min {symbol}'**
  String minPrice(String symbol);

  /// No description provided for @newProductsSoon.
  ///
  /// In en, this message translates to:
  /// **'New products are on the way'**
  String get newProductsSoon;

  /// No description provided for @newProductsSoonBody.
  ///
  /// In en, this message translates to:
  /// **'Sellers are adding their first items. Check back soon.'**
  String get newProductsSoonBody;

  /// No description provided for @noDeals.
  ///
  /// In en, this message translates to:
  /// **'No deals right now'**
  String get noDeals;

  /// No description provided for @noProductsCountry.
  ///
  /// In en, this message translates to:
  /// **'No products currently ship to this country.'**
  String get noProductsCountry;

  /// No description provided for @noProductsMatch.
  ///
  /// In en, this message translates to:
  /// **'No products match'**
  String get noProductsMatch;

  /// No description provided for @noProductsMatchBody.
  ///
  /// In en, this message translates to:
  /// **'Try a different word or price range.'**
  String get noProductsMatchBody;

  /// No description provided for @noShops.
  ///
  /// In en, this message translates to:
  /// **'No shops yet'**
  String get noShops;

  /// No description provided for @noShopsBody.
  ///
  /// In en, this message translates to:
  /// **'Sellers are setting up. Check back soon.'**
  String get noShopsBody;

  /// No description provided for @priceCalculatingShipping.
  ///
  /// In en, this message translates to:
  /// **'Calculating shipping…'**
  String get priceCalculatingShipping;

  /// No description provided for @priceInclShipping.
  ///
  /// In en, this message translates to:
  /// **'Incl. shipping'**
  String get priceInclShipping;

  /// No description provided for @pricePlusShipping.
  ///
  /// In en, this message translates to:
  /// **'+ shipping'**
  String get pricePlusShipping;

  /// No description provided for @priceProductOnly.
  ///
  /// In en, this message translates to:
  /// **'Product price · shipping excluded'**
  String get priceProductOnly;

  /// No description provided for @productCount.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 product} other{{count} products}}'**
  String productCount(int count);

  /// No description provided for @productsLoadFailed.
  ///
  /// In en, this message translates to:
  /// **'Products could not load'**
  String get productsLoadFailed;

  /// No description provided for @productsTitle.
  ///
  /// In en, this message translates to:
  /// **'Products'**
  String get productsTitle;

  /// No description provided for @productsWord.
  ///
  /// In en, this message translates to:
  /// **'products'**
  String get productsWord;

  /// No description provided for @regionAmericas.
  ///
  /// In en, this message translates to:
  /// **'North America'**
  String get regionAmericas;

  /// No description provided for @regionEurope.
  ///
  /// In en, this message translates to:
  /// **'Europe'**
  String get regionEurope;

  /// No description provided for @regionOceania.
  ///
  /// In en, this message translates to:
  /// **'Oceania'**
  String get regionOceania;

  /// No description provided for @regionOther.
  ///
  /// In en, this message translates to:
  /// **'More countries'**
  String get regionOther;

  /// No description provided for @resultsFor.
  ///
  /// In en, this message translates to:
  /// **'Results for “{query}”'**
  String resultsFor(String query);

  /// No description provided for @returnPolicy.
  ///
  /// In en, this message translates to:
  /// **'Return policy'**
  String get returnPolicy;

  /// No description provided for @searchAction.
  ///
  /// In en, this message translates to:
  /// **'Search'**
  String get searchAction;

  /// No description provided for @seeAll.
  ///
  /// In en, this message translates to:
  /// **'See all'**
  String get seeAll;

  /// No description provided for @sellerCenter.
  ///
  /// In en, this message translates to:
  /// **'Seller Center'**
  String get sellerCenter;

  /// No description provided for @share.
  ///
  /// In en, this message translates to:
  /// **'Share'**
  String get share;

  /// No description provided for @shipsFromEurope.
  ///
  /// In en, this message translates to:
  /// **'Ships from Europe'**
  String get shipsFromEurope;

  /// No description provided for @shipsFromUk.
  ///
  /// In en, this message translates to:
  /// **'Ships from the UK'**
  String get shipsFromUk;

  /// No description provided for @shopByDepartment.
  ///
  /// In en, this message translates to:
  /// **'Shop by department'**
  String get shopByDepartment;

  /// No description provided for @shopTheSale.
  ///
  /// In en, this message translates to:
  /// **'Shop the sale'**
  String get shopTheSale;

  /// No description provided for @shopsIntro.
  ///
  /// In en, this message translates to:
  /// **'Independent Kinan sellers. Mix products from any of them in one cart.'**
  String get shopsIntro;

  /// No description provided for @shopsTitle.
  ///
  /// In en, this message translates to:
  /// **'Shops'**
  String get shopsTitle;

  /// No description provided for @sortLabel.
  ///
  /// In en, this message translates to:
  /// **'Sort'**
  String get sortLabel;

  /// No description provided for @sortNewest.
  ///
  /// In en, this message translates to:
  /// **'Newest'**
  String get sortNewest;

  /// No description provided for @sortPriceAsc.
  ///
  /// In en, this message translates to:
  /// **'Price: low to high'**
  String get sortPriceAsc;

  /// No description provided for @sortPriceDesc.
  ///
  /// In en, this message translates to:
  /// **'Price: high to low'**
  String get sortPriceDesc;

  /// No description provided for @themeDark.
  ///
  /// In en, this message translates to:
  /// **'Dark mode'**
  String get themeDark;

  /// No description provided for @themeLight.
  ///
  /// In en, this message translates to:
  /// **'Light mode'**
  String get themeLight;

  /// No description provided for @todaysDeals.
  ///
  /// In en, this message translates to:
  /// **'Today’s deals'**
  String get todaysDeals;

  /// No description provided for @savedAdded.
  ///
  /// In en, this message translates to:
  /// **'Saved — we’ll tell you if the price drops'**
  String get savedAdded;

  /// No description provided for @savedRemoved.
  ///
  /// In en, this message translates to:
  /// **'Removed from saved items'**
  String get savedRemoved;

  /// No description provided for @priceIncludingShipping.
  ///
  /// In en, this message translates to:
  /// **'including shipping'**
  String get priceIncludingShipping;

  /// No description provided for @priceShippingIncluded.
  ///
  /// In en, this message translates to:
  /// **'shipping included'**
  String get priceShippingIncluded;

  /// No description provided for @pieces.
  ///
  /// In en, this message translates to:
  /// **'{count} pcs'**
  String pieces(int count);

  /// No description provided for @onlyLeft.
  ///
  /// In en, this message translates to:
  /// **'Only {count} left'**
  String onlyLeft(int count);

  /// No description provided for @inStock.
  ///
  /// In en, this message translates to:
  /// **'In stock'**
  String get inStock;

  /// No description provided for @photoN.
  ///
  /// In en, this message translates to:
  /// **'Photo {n}'**
  String photoN(int n);

  /// No description provided for @soldBy.
  ///
  /// In en, this message translates to:
  /// **'Sold by'**
  String get soldBy;

  /// No description provided for @todaysDealEndsIn.
  ///
  /// In en, this message translates to:
  /// **'Today’s deal · ends in'**
  String get todaysDealEndsIn;

  /// No description provided for @optionLabel.
  ///
  /// In en, this message translates to:
  /// **'Option'**
  String get optionLabel;

  /// No description provided for @buyNow.
  ///
  /// In en, this message translates to:
  /// **'Buy now'**
  String get buyNow;

  /// No description provided for @saveLabel.
  ///
  /// In en, this message translates to:
  /// **'Save'**
  String get saveLabel;

  /// No description provided for @savedLabel.
  ///
  /// In en, this message translates to:
  /// **'Saved'**
  String get savedLabel;

  /// No description provided for @defaultReturnPolicy.
  ///
  /// In en, this message translates to:
  /// **'Returns are accepted only for items that arrive damaged or different from the listing. Contact Kinan support within 7 days of delivery with photos.'**
  String get defaultReturnPolicy;

  /// No description provided for @aboutProduct.
  ///
  /// In en, this message translates to:
  /// **'About this product'**
  String get aboutProduct;

  /// No description provided for @arrives.
  ///
  /// In en, this message translates to:
  /// **'Arrives'**
  String get arrives;

  /// No description provided for @shippingLabel.
  ///
  /// In en, this message translates to:
  /// **'Shipping:'**
  String get shippingLabel;

  /// No description provided for @shippingPriced.
  ///
  /// In en, this message translates to:
  /// **'priced for your address · tracking included'**
  String get shippingPriced;

  /// No description provided for @deliveryLabel.
  ///
  /// In en, this message translates to:
  /// **'Delivery'**
  String get deliveryLabel;

  /// No description provided for @daysRange.
  ///
  /// In en, this message translates to:
  /// **'{range} days'**
  String daysRange(String range);

  /// No description provided for @trackingLabel.
  ///
  /// In en, this message translates to:
  /// **'Tracking'**
  String get trackingLabel;

  /// No description provided for @trackingIncluded.
  ///
  /// In en, this message translates to:
  /// **'Included'**
  String get trackingIncluded;

  /// No description provided for @preparingOrder.
  ///
  /// In en, this message translates to:
  /// **'Preparing your order'**
  String get preparingOrder;

  /// No description provided for @shippingDirectNote.
  ///
  /// In en, this message translates to:
  /// **'This item is sent in its own parcel, so it may arrive separately from your other items.'**
  String get shippingDirectNote;

  /// No description provided for @shippingHubNote.
  ///
  /// In en, this message translates to:
  /// **'Every item is checked before it ships to you. You get a tracking number as soon as your parcel leaves.'**
  String get shippingHubNote;

  /// No description provided for @reviewsTitle.
  ///
  /// In en, this message translates to:
  /// **'Reviews'**
  String get reviewsTitle;

  /// No description provided for @verifiedPurchase.
  ///
  /// In en, this message translates to:
  /// **'Verified purchase'**
  String get verifiedPurchase;

  /// No description provided for @similarProducts.
  ///
  /// In en, this message translates to:
  /// **'Similar products'**
  String get similarProducts;

  /// No description provided for @landedItemShipping.
  ///
  /// In en, this message translates to:
  /// **'Item {item} + shipping {fee}'**
  String landedItemShipping(String item, String fee);

  /// No description provided for @arrivesInAbout.
  ///
  /// In en, this message translates to:
  /// **'arrives in about'**
  String get arrivesInAbout;

  /// No description provided for @shippingIncludedTitle.
  ///
  /// In en, this message translates to:
  /// **'Shipping included'**
  String get shippingIncludedTitle;

  /// No description provided for @dutiesMayApply.
  ///
  /// In en, this message translates to:
  /// **'Import duties or VAT may be charged by your country’s customs on delivery.'**
  String get dutiesMayApply;

  /// No description provided for @taxesIncludedNote.
  ///
  /// In en, this message translates to:
  /// **'Import duty and taxes for your country are included in this price — nothing more to pay on delivery.'**
  String get taxesIncludedNote;

  /// No description provided for @priceIncludes.
  ///
  /// In en, this message translates to:
  /// **'Price includes'**
  String get priceIncludes;

  /// No description provided for @importDuty.
  ///
  /// In en, this message translates to:
  /// **'import duty'**
  String get importDuty;

  /// No description provided for @customsHandlingFee.
  ///
  /// In en, this message translates to:
  /// **'customs handling fee'**
  String get customsHandlingFee;

  /// No description provided for @vatTax.
  ///
  /// In en, this message translates to:
  /// **'VAT / tax'**
  String get vatTax;

  /// No description provided for @nothingMoreOnDelivery.
  ///
  /// In en, this message translates to:
  /// **'nothing more to pay on delivery.'**
  String get nothingMoreOnDelivery;

  /// No description provided for @chargesIncludedNote.
  ///
  /// In en, this message translates to:
  /// **'Shipping and approved import charges are included in this price.'**
  String get chargesIncludedNote;

  /// No description provided for @euImportDutyNote.
  ///
  /// In en, this message translates to:
  /// **'Delivery includes the EU import duty ({fee}) — nothing more to pay on delivery.'**
  String euImportDutyNote(String fee);

  /// No description provided for @mayArriveAfterChristmas.
  ///
  /// In en, this message translates to:
  /// **'May arrive after Christmas'**
  String get mayArriveAfterChristmas;

  /// No description provided for @arrivesBeforeChristmas.
  ///
  /// In en, this message translates to:
  /// **'Arrives before Christmas'**
  String get arrivesBeforeChristmas;

  /// No description provided for @orderBy.
  ///
  /// In en, this message translates to:
  /// **'order by'**
  String get orderBy;

  /// No description provided for @cartItems.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 item} other{{count} items}}'**
  String cartItems(int count);

  /// No description provided for @cartShippingTo.
  ///
  /// In en, this message translates to:
  /// **'Shipping to {country}'**
  String cartShippingTo(String country);

  /// No description provided for @cartShippingLabel.
  ///
  /// In en, this message translates to:
  /// **'Shipping'**
  String get cartShippingLabel;

  /// No description provided for @cartAtCheckout.
  ///
  /// In en, this message translates to:
  /// **'At checkout'**
  String get cartAtCheckout;

  /// No description provided for @cartTotal.
  ///
  /// In en, this message translates to:
  /// **'Total'**
  String get cartTotal;

  /// No description provided for @cartPlusShipping.
  ///
  /// In en, this message translates to:
  /// **'+ shipping'**
  String get cartPlusShipping;

  /// No description provided for @cartShippingIncluded.
  ///
  /// In en, this message translates to:
  /// **'Included'**
  String get cartShippingIncluded;

  /// No description provided for @cartDeliveryEstimates.
  ///
  /// In en, this message translates to:
  /// **'Delivery estimates'**
  String get cartDeliveryEstimates;

  /// No description provided for @cartWarehouseDelivery.
  ///
  /// In en, this message translates to:
  /// **'Warehouse delivery'**
  String get cartWarehouseDelivery;

  /// No description provided for @cartDirectDelivery.
  ///
  /// In en, this message translates to:
  /// **'Direct delivery'**
  String get cartDirectDelivery;

  /// No description provided for @cartDeliveryUnknown.
  ///
  /// In en, this message translates to:
  /// **'Delivery time unavailable'**
  String get cartDeliveryUnknown;

  /// No description provided for @cartKeepShopping.
  ///
  /// In en, this message translates to:
  /// **'Keep shopping'**
  String get cartKeepShopping;

  /// No description provided for @cartShipsSeparately.
  ///
  /// In en, this message translates to:
  /// **'Ships separately'**
  String get cartShipsSeparately;

  /// No description provided for @cartEmptyTitle.
  ///
  /// In en, this message translates to:
  /// **'Your cart is empty'**
  String get cartEmptyTitle;

  /// No description provided for @cartEmptyBody.
  ///
  /// In en, this message translates to:
  /// **'Browse products now'**
  String get cartEmptyBody;

  /// No description provided for @cartBrowse.
  ///
  /// In en, this message translates to:
  /// **'Browse products'**
  String get cartBrowse;

  /// No description provided for @cartBlocked.
  ///
  /// In en, this message translates to:
  /// **'Some items can’t be delivered to {country}. Remove them or change the country to check out.'**
  String cartBlocked(String country);

  /// No description provided for @whyUnavailable.
  ///
  /// In en, this message translates to:
  /// **'This product can’t be shipped to this country.'**
  String get whyUnavailable;

  /// No description provided for @whyOverLimit.
  ///
  /// In en, this message translates to:
  /// **'Delivery to this country takes longer than we allow.'**
  String get whyOverLimit;

  /// No description provided for @whyPendingVerification.
  ///
  /// In en, this message translates to:
  /// **'We’re still checking delivery to this country.'**
  String get whyPendingVerification;

  /// No description provided for @whyOutOfStock.
  ///
  /// In en, this message translates to:
  /// **'This product is out of stock.'**
  String get whyOutOfStock;

  /// No description provided for @whyMarketNotOpen.
  ///
  /// In en, this message translates to:
  /// **'We don’t sell to this country yet.'**
  String get whyMarketNotOpen;

  /// No description provided for @whyNotAvailable.
  ///
  /// In en, this message translates to:
  /// **'This product is no longer available.'**
  String get whyNotAvailable;

  /// No description provided for @whyVariantNotFound.
  ///
  /// In en, this message translates to:
  /// **'This option is no longer available.'**
  String get whyVariantNotFound;

  /// No description provided for @signInToKinan.
  ///
  /// In en, this message translates to:
  /// **'Sign in to Kinan'**
  String get signInToKinan;

  /// No description provided for @createKinanAccount.
  ///
  /// In en, this message translates to:
  /// **'Create your Kinan account'**
  String get createKinanAccount;

  /// No description provided for @signInTab.
  ///
  /// In en, this message translates to:
  /// **'Sign in'**
  String get signInTab;

  /// No description provided for @createAccountTab.
  ///
  /// In en, this message translates to:
  /// **'Create account'**
  String get createAccountTab;

  /// No description provided for @forgotPassword.
  ///
  /// In en, this message translates to:
  /// **'Forgot your password?'**
  String get forgotPassword;

  /// No description provided for @registerAgree.
  ///
  /// In en, this message translates to:
  /// **'At least 8 characters. By creating an account you agree to the'**
  String get registerAgree;

  /// No description provided for @termsOfService.
  ///
  /// In en, this message translates to:
  /// **'Terms of Service'**
  String get termsOfService;

  /// No description provided for @andWord.
  ///
  /// In en, this message translates to:
  /// **'and'**
  String get andWord;

  /// No description provided for @privacyPolicy.
  ///
  /// In en, this message translates to:
  /// **'Privacy Policy'**
  String get privacyPolicy;

  /// No description provided for @fieldNameShort.
  ///
  /// In en, this message translates to:
  /// **'Name'**
  String get fieldNameShort;

  /// No description provided for @signedInToast.
  ///
  /// In en, this message translates to:
  /// **'Signed in'**
  String get signedInToast;

  /// No description provided for @welcomeToast.
  ///
  /// In en, this message translates to:
  /// **'Welcome to Kinan'**
  String get welcomeToast;

  /// No description provided for @orWithEmail.
  ///
  /// In en, this message translates to:
  /// **'or with email'**
  String get orWithEmail;

  /// No description provided for @acKinanCustomer.
  ///
  /// In en, this message translates to:
  /// **'Kinan customer'**
  String get acKinanCustomer;

  /// No description provided for @acKinanId.
  ///
  /// In en, this message translates to:
  /// **'Kinan ID'**
  String get acKinanId;

  /// No description provided for @acKinanIdCopied.
  ///
  /// In en, this message translates to:
  /// **'Kinan ID copied'**
  String get acKinanIdCopied;

  /// No description provided for @acYourOrders.
  ///
  /// In en, this message translates to:
  /// **'Your orders'**
  String get acYourOrders;

  /// No description provided for @acProfileSecurity.
  ///
  /// In en, this message translates to:
  /// **'Profile and security'**
  String get acProfileSecurity;

  /// No description provided for @acYourName.
  ///
  /// In en, this message translates to:
  /// **'Your name'**
  String get acYourName;

  /// No description provided for @acEmail.
  ///
  /// In en, this message translates to:
  /// **'E-mail'**
  String get acEmail;

  /// No description provided for @acSaveName.
  ///
  /// In en, this message translates to:
  /// **'Save name'**
  String get acSaveName;

  /// No description provided for @acChangePassword.
  ///
  /// In en, this message translates to:
  /// **'Change password'**
  String get acChangePassword;

  /// No description provided for @acCurrentPassword.
  ///
  /// In en, this message translates to:
  /// **'Current password'**
  String get acCurrentPassword;

  /// No description provided for @acNewPassword.
  ///
  /// In en, this message translates to:
  /// **'New password'**
  String get acNewPassword;

  /// No description provided for @acPasswordHint.
  ///
  /// In en, this message translates to:
  /// **'At least 8 characters. You stay signed in here; other devices are signed out.'**
  String get acPasswordHint;

  /// No description provided for @acPasswordChanged.
  ///
  /// In en, this message translates to:
  /// **'Password changed'**
  String get acPasswordChanged;

  /// No description provided for @acDeleteMyAccount.
  ///
  /// In en, this message translates to:
  /// **'Delete my account'**
  String get acDeleteMyAccount;

  /// No description provided for @acDeliveryAddresses.
  ///
  /// In en, this message translates to:
  /// **'Delivery addresses'**
  String get acDeliveryAddresses;

  /// No description provided for @acAddressesIntro.
  ///
  /// In en, this message translates to:
  /// **'Choose where your orders go. Prices with shipping follow the chosen address.'**
  String get acAddressesIntro;

  /// No description provided for @acShippingHere.
  ///
  /// In en, this message translates to:
  /// **'Shipping here'**
  String get acShippingHere;

  /// No description provided for @acAddAddress.
  ///
  /// In en, this message translates to:
  /// **'+ Add an address'**
  String get acAddAddress;

  /// No description provided for @acNoAddress.
  ///
  /// In en, this message translates to:
  /// **'No address yet.'**
  String get acNoAddress;

  /// No description provided for @acRemoveAddress.
  ///
  /// In en, this message translates to:
  /// **'Remove this address?'**
  String get acRemoveAddress;

  /// No description provided for @acShipsHereToast.
  ///
  /// In en, this message translates to:
  /// **'Orders will ship to this address'**
  String get acShipsHereToast;

  /// No description provided for @acEditAddress.
  ///
  /// In en, this message translates to:
  /// **'Edit address'**
  String get acEditAddress;

  /// No description provided for @acSaveAddress.
  ///
  /// In en, this message translates to:
  /// **'Save address'**
  String get acSaveAddress;

  /// No description provided for @acAddressLabel.
  ///
  /// In en, this message translates to:
  /// **'Name for this address (optional)'**
  String get acAddressLabel;

  /// No description provided for @acAddressLabelHint.
  ///
  /// In en, this message translates to:
  /// **'Home, Work…'**
  String get acAddressLabelHint;

  /// No description provided for @acEdit.
  ///
  /// In en, this message translates to:
  /// **'Edit'**
  String get acEdit;

  /// No description provided for @acLine1.
  ///
  /// In en, this message translates to:
  /// **'Street and number'**
  String get acLine1;

  /// No description provided for @acLine2.
  ///
  /// In en, this message translates to:
  /// **'Apartment, building (optional)'**
  String get acLine2;

  /// No description provided for @acState.
  ///
  /// In en, this message translates to:
  /// **'State / province (optional)'**
  String get acState;

  /// No description provided for @acPostcode.
  ///
  /// In en, this message translates to:
  /// **'Postcode'**
  String get acPostcode;

  /// No description provided for @acSavedShops.
  ///
  /// In en, this message translates to:
  /// **'Saved items and shops'**
  String get acSavedShops;

  /// No description provided for @acShops.
  ///
  /// In en, this message translates to:
  /// **'Shops'**
  String get acShops;

  /// No description provided for @acAllShops.
  ///
  /// In en, this message translates to:
  /// **'All Kinan shops'**
  String get acAllShops;

  /// No description provided for @acSavedItems.
  ///
  /// In en, this message translates to:
  /// **'Saved items'**
  String get acSavedItems;

  /// No description provided for @acSavedItemsSub.
  ///
  /// In en, this message translates to:
  /// **'We email you when a price drops or an item is back'**
  String get acSavedItemsSub;

  /// No description provided for @acPreferences.
  ///
  /// In en, this message translates to:
  /// **'Preferences'**
  String get acPreferences;

  /// No description provided for @acLanguage.
  ///
  /// In en, this message translates to:
  /// **'Language'**
  String get acLanguage;

  /// No description provided for @acLanguageSub.
  ///
  /// In en, this message translates to:
  /// **'The app and our emails use this language.'**
  String get acLanguageSub;

  /// No description provided for @acCurrency.
  ///
  /// In en, this message translates to:
  /// **'Currency'**
  String get acCurrency;

  /// No description provided for @acCurrencySub.
  ///
  /// In en, this message translates to:
  /// **'Prices are shown and charged in this currency.'**
  String get acCurrencySub;

  /// No description provided for @acAuto.
  ///
  /// In en, this message translates to:
  /// **'Auto'**
  String get acAuto;

  /// No description provided for @acHelp.
  ///
  /// In en, this message translates to:
  /// **'Help and support'**
  String get acHelp;

  /// No description provided for @acTrackOrReturn.
  ///
  /// In en, this message translates to:
  /// **'Track an order or ask for a return'**
  String get acTrackOrReturn;

  /// No description provided for @acTrackOrReturnSub.
  ///
  /// In en, this message translates to:
  /// **'Open the order, then Track parcel or Return'**
  String get acTrackOrReturnSub;

  /// No description provided for @acEmailSupport.
  ///
  /// In en, this message translates to:
  /// **'E-mail support'**
  String get acEmailSupport;

  /// No description provided for @acLegal.
  ///
  /// In en, this message translates to:
  /// **'Terms and privacy'**
  String get acLegal;

  /// No description provided for @acTermsSub.
  ///
  /// In en, this message translates to:
  /// **'Orders, delivery, returns and refunds'**
  String get acTermsSub;

  /// No description provided for @acPrivacySub.
  ///
  /// In en, this message translates to:
  /// **'What we keep about you and why'**
  String get acPrivacySub;

  /// No description provided for @acLegalNotice.
  ///
  /// In en, this message translates to:
  /// **'Legal notice'**
  String get acLegalNotice;

  /// No description provided for @acLegalNoticeSub.
  ///
  /// In en, this message translates to:
  /// **'Who runs Kinan'**
  String get acLegalNoticeSub;

  /// No description provided for @acWantToSell.
  ///
  /// In en, this message translates to:
  /// **'Want to sell on Kinan?'**
  String get acWantToSell;

  /// No description provided for @acOpenSellerCenter.
  ///
  /// In en, this message translates to:
  /// **'Open the Seller Center'**
  String get acOpenSellerCenter;

  /// No description provided for @acSaved.
  ///
  /// In en, this message translates to:
  /// **'Saved'**
  String get acSaved;

  /// No description provided for @acNothingSaved.
  ///
  /// In en, this message translates to:
  /// **'Nothing saved yet'**
  String get acNothingSaved;

  /// No description provided for @acNothingSavedSub.
  ///
  /// In en, this message translates to:
  /// **'Tap Save on any product to keep it here.'**
  String get acNothingSavedSub;

  /// No description provided for @acSavedIntro.
  ///
  /// In en, this message translates to:
  /// **'We email you when one of these gets cheaper or comes back in stock.'**
  String get acSavedIntro;

  /// No description provided for @acPriceDropped.
  ///
  /// In en, this message translates to:
  /// **'Price dropped from {price}'**
  String acPriceDropped(String price);

  /// No description provided for @acCancel.
  ///
  /// In en, this message translates to:
  /// **'Cancel'**
  String get acCancel;

  /// No description provided for @acBackToAccount.
  ///
  /// In en, this message translates to:
  /// **'Account'**
  String get acBackToAccount;

  /// No description provided for @ordYourOrders.
  ///
  /// In en, this message translates to:
  /// **'Your orders'**
  String get ordYourOrders;

  /// No description provided for @ordEmptyTitle.
  ///
  /// In en, this message translates to:
  /// **'No orders yet'**
  String get ordEmptyTitle;

  /// No description provided for @ordEmptyBody.
  ///
  /// In en, this message translates to:
  /// **'When you place an order, you can follow it here.'**
  String get ordEmptyBody;

  /// No description provided for @ordStartShopping.
  ///
  /// In en, this message translates to:
  /// **'Start shopping'**
  String get ordStartShopping;

  /// No description provided for @ordAwaitingPayment.
  ///
  /// In en, this message translates to:
  /// **'This order is waiting for payment.'**
  String get ordAwaitingPayment;

  /// No description provided for @ordPlaced.
  ///
  /// In en, this message translates to:
  /// **'Placed {date}'**
  String ordPlaced(String date);

  /// No description provided for @ordDiscount.
  ///
  /// In en, this message translates to:
  /// **'Discount'**
  String get ordDiscount;

  /// No description provided for @ordDeliveryAddress.
  ///
  /// In en, this message translates to:
  /// **'Delivery address'**
  String get ordDeliveryAddress;

  /// No description provided for @ordCancel.
  ///
  /// In en, this message translates to:
  /// **'Cancel order'**
  String get ordCancel;

  /// No description provided for @ordCancelConfirm.
  ///
  /// In en, this message translates to:
  /// **'Cancel this order? If you already paid, you will be refunded.'**
  String get ordCancelConfirm;

  /// No description provided for @ordCancelled.
  ///
  /// In en, this message translates to:
  /// **'Order cancelled'**
  String get ordCancelled;

  /// No description provided for @ordKeep.
  ///
  /// In en, this message translates to:
  /// **'Keep order'**
  String get ordKeep;

  /// No description provided for @journeyPaid.
  ///
  /// In en, this message translates to:
  /// **'Order confirmed'**
  String get journeyPaid;

  /// No description provided for @journeyPrep.
  ///
  /// In en, this message translates to:
  /// **'Preparing your order'**
  String get journeyPrep;

  /// No description provided for @journeyCheck.
  ///
  /// In en, this message translates to:
  /// **'Quality check'**
  String get journeyCheck;

  /// No description provided for @journeyPacked.
  ///
  /// In en, this message translates to:
  /// **'Checked and packed'**
  String get journeyPacked;

  /// No description provided for @journeySent.
  ///
  /// In en, this message translates to:
  /// **'Dispatched — in transit to you'**
  String get journeySent;

  /// No description provided for @journeyDirect.
  ///
  /// In en, this message translates to:
  /// **'On its way to you'**
  String get journeyDirect;

  /// No description provided for @parcelSeparate.
  ///
  /// In en, this message translates to:
  /// **'Separate parcel'**
  String get parcelSeparate;

  /// No description provided for @parcelDelivery.
  ///
  /// In en, this message translates to:
  /// **'Delivery'**
  String get parcelDelivery;

  /// No description provided for @parcelTrack.
  ///
  /// In en, this message translates to:
  /// **'Track parcel'**
  String get parcelTrack;

  /// No description provided for @orderHeld.
  ///
  /// In en, this message translates to:
  /// **'Stored in our warehouse'**
  String get orderHeld;

  /// No description provided for @qcTitle.
  ///
  /// In en, this message translates to:
  /// **'Photos from our warehouse'**
  String get qcTitle;

  /// No description provided for @qcWait.
  ///
  /// In en, this message translates to:
  /// **'Photo inspection requested'**
  String get qcWait;

  /// No description provided for @qcAccept.
  ///
  /// In en, this message translates to:
  /// **'Looks good — ship it'**
  String get qcAccept;

  /// No description provided for @qcProblem.
  ///
  /// In en, this message translates to:
  /// **'Report a problem'**
  String get qcProblem;

  /// No description provided for @deliveryIssue.
  ///
  /// In en, this message translates to:
  /// **'Report a delivery problem'**
  String get deliveryIssue;

  /// No description provided for @parcelLate.
  ///
  /// In en, this message translates to:
  /// **'Parcel is late'**
  String get parcelLate;

  /// No description provided for @parcelMissing.
  ///
  /// In en, this message translates to:
  /// **'Marked delivered but not received'**
  String get parcelMissing;

  /// No description provided for @parcelDamage.
  ///
  /// In en, this message translates to:
  /// **'Parcel arrived damaged'**
  String get parcelDamage;

  /// No description provided for @parcelOther.
  ///
  /// In en, this message translates to:
  /// **'Other delivery problem'**
  String get parcelOther;

  /// No description provided for @parcelAll.
  ///
  /// In en, this message translates to:
  /// **'Entire order'**
  String get parcelAll;

  /// No description provided for @orderChat.
  ///
  /// In en, this message translates to:
  /// **'Messages'**
  String get orderChat;

  /// No description provided for @orderSupport.
  ///
  /// In en, this message translates to:
  /// **'Kinan support'**
  String get orderSupport;

  /// No description provided for @orderSend.
  ///
  /// In en, this message translates to:
  /// **'Send'**
  String get orderSend;

  /// No description provided for @orderReview.
  ///
  /// In en, this message translates to:
  /// **'Write a review'**
  String get orderReview;

  /// No description provided for @orderGallery.
  ///
  /// In en, this message translates to:
  /// **'From gallery'**
  String get orderGallery;

  /// No description provided for @orderInvoice.
  ///
  /// In en, this message translates to:
  /// **'Invoice (PDF)'**
  String get orderInvoice;

  /// No description provided for @orderSent.
  ///
  /// In en, this message translates to:
  /// **'Sent'**
  String get orderSent;

  /// No description provided for @checkoutRegion.
  ///
  /// In en, this message translates to:
  /// **'State / province (optional)'**
  String get checkoutRegion;

  /// No description provided for @checkoutCoupon.
  ///
  /// In en, this message translates to:
  /// **'Coupon code (optional)'**
  String get checkoutCoupon;

  /// No description provided for @ordersSelect.
  ///
  /// In en, this message translates to:
  /// **'Select'**
  String get ordersSelect;

  /// No description provided for @ordersAll.
  ///
  /// In en, this message translates to:
  /// **'Select all'**
  String get ordersAll;

  /// No description provided for @ordersHide.
  ///
  /// In en, this message translates to:
  /// **'Delete'**
  String get ordersHide;

  /// No description provided for @ordersConfirm.
  ///
  /// In en, this message translates to:
  /// **'Delete the selected orders from your list? Your receipts and records are kept.'**
  String get ordersConfirm;

  /// No description provided for @ordersHidden.
  ///
  /// In en, this message translates to:
  /// **'Deleted from your list'**
  String get ordersHidden;

  /// No description provided for @ordersStored.
  ///
  /// In en, this message translates to:
  /// **'Stored'**
  String get ordersStored;

  /// No description provided for @offlineBanner.
  ///
  /// In en, this message translates to:
  /// **'You\'re offline'**
  String get offlineBanner;

  /// No description provided for @guestTrack.
  ///
  /// In en, this message translates to:
  /// **'Track order'**
  String get guestTrack;

  /// No description provided for @guestRef.
  ///
  /// In en, this message translates to:
  /// **'Order reference'**
  String get guestRef;

  /// No description provided for @guestInvalid.
  ///
  /// In en, this message translates to:
  /// **'Enter both the order reference and your email.'**
  String get guestInvalid;

  /// No description provided for @guestNoParcel.
  ///
  /// In en, this message translates to:
  /// **'No parcel has left yet.'**
  String get guestNoParcel;

  /// No description provided for @guestHistory.
  ///
  /// In en, this message translates to:
  /// **'Order history'**
  String get guestHistory;

  /// No description provided for @photoSearch.
  ///
  /// In en, this message translates to:
  /// **'Search by photo'**
  String get photoSearch;

  /// No description provided for @assistantTitle.
  ///
  /// In en, this message translates to:
  /// **'Shopping assistant'**
  String get assistantTitle;

  /// No description provided for @assistantIntro.
  ///
  /// In en, this message translates to:
  /// **'Hi! Tell me what you are looking for, for example \"a gift for my mum under 30\", and I will find it in KINAN.'**
  String get assistantIntro;

  /// No description provided for @assistantHint.
  ///
  /// In en, this message translates to:
  /// **'Type a message'**
  String get assistantHint;

  /// No description provided for @assistantSend.
  ///
  /// In en, this message translates to:
  /// **'Send'**
  String get assistantSend;

  /// No description provided for @photoCamera.
  ///
  /// In en, this message translates to:
  /// **'Take a photo'**
  String get photoCamera;

  /// No description provided for @photoGallery.
  ///
  /// In en, this message translates to:
  /// **'Choose from gallery'**
  String get photoGallery;

  /// No description provided for @photoCameraUnavailable.
  ///
  /// In en, this message translates to:
  /// **'The camera is not available on this device. Choose a photo from the gallery instead.'**
  String get photoCameraUnavailable;

  /// No description provided for @photoEmpty.
  ///
  /// In en, this message translates to:
  /// **'No matching products'**
  String get photoEmpty;

  /// No description provided for @photoUnavailable.
  ///
  /// In en, this message translates to:
  /// **'Price unavailable'**
  String get photoUnavailable;

  /// No description provided for @photoDetails.
  ///
  /// In en, this message translates to:
  /// **'View product'**
  String get photoDetails;

  /// No description provided for @reqTitle.
  ///
  /// In en, this message translates to:
  /// **'Request a product'**
  String get reqTitle;

  /// No description provided for @reqLink.
  ///
  /// In en, this message translates to:
  /// **'Product link'**
  String get reqLink;

  /// No description provided for @reqName.
  ///
  /// In en, this message translates to:
  /// **'Product name (optional)'**
  String get reqName;

  /// No description provided for @reqPrice.
  ///
  /// In en, this message translates to:
  /// **'Price on the page (¥)'**
  String get reqPrice;

  /// No description provided for @reqQty.
  ///
  /// In en, this message translates to:
  /// **'Quantity'**
  String get reqQty;

  /// No description provided for @reqVariant.
  ///
  /// In en, this message translates to:
  /// **'Size, colour or option'**
  String get reqVariant;

  /// No description provided for @reqNotes.
  ///
  /// In en, this message translates to:
  /// **'Notes for Kinan (optional)'**
  String get reqNotes;

  /// No description provided for @reqList.
  ///
  /// In en, this message translates to:
  /// **'Your requests'**
  String get reqList;

  /// No description provided for @reqEmpty.
  ///
  /// In en, this message translates to:
  /// **'No requests yet'**
  String get reqEmpty;

  /// No description provided for @reqWait.
  ///
  /// In en, this message translates to:
  /// **'Waiting for Kinan’s price'**
  String get reqWait;

  /// No description provided for @reqReady.
  ///
  /// In en, this message translates to:
  /// **'Price ready'**
  String get reqReady;

  /// No description provided for @reqListed.
  ///
  /// In en, this message translates to:
  /// **'Now in the shop'**
  String get reqListed;

  /// No description provided for @reqDeclined.
  ///
  /// In en, this message translates to:
  /// **'Not available'**
  String get reqDeclined;

  /// No description provided for @reqBuy.
  ///
  /// In en, this message translates to:
  /// **'Buy now'**
  String get reqBuy;

  /// No description provided for @recentLabel.
  ///
  /// In en, this message translates to:
  /// **'Recent searches'**
  String get recentLabel;

  /// No description provided for @pairLabel.
  ///
  /// In en, this message translates to:
  /// **'Bought together'**
  String get pairLabel;

  /// No description provided for @footerCatalog.
  ///
  /// In en, this message translates to:
  /// **'Catalogue'**
  String get footerCatalog;

  /// No description provided for @footerAbout.
  ///
  /// In en, this message translates to:
  /// **'About Kinan'**
  String get footerAbout;

  /// No description provided for @footerSeller.
  ///
  /// In en, this message translates to:
  /// **'Seller Terms'**
  String get footerSeller;

  /// No description provided for @pushChoice.
  ///
  /// In en, this message translates to:
  /// **'Notifications'**
  String get pushChoice;

  /// No description provided for @onboardingSkip.
  ///
  /// In en, this message translates to:
  /// **'Skip'**
  String get onboardingSkip;

  /// No description provided for @launchGoodMorning.
  ///
  /// In en, this message translates to:
  /// **'Good morning'**
  String get launchGoodMorning;

  /// No description provided for @launchGoodAfternoon.
  ///
  /// In en, this message translates to:
  /// **'Good afternoon'**
  String get launchGoodAfternoon;

  /// No description provided for @launchGoodEvening.
  ///
  /// In en, this message translates to:
  /// **'Good evening'**
  String get launchGoodEvening;

  /// No description provided for @launchWait.
  ///
  /// In en, this message translates to:
  /// **'One moment, the shop is getting ready'**
  String get launchWait;

  /// No description provided for @onboardingNext.
  ///
  /// In en, this message translates to:
  /// **'Next'**
  String get onboardingNext;

  /// No description provided for @onboardingStart.
  ///
  /// In en, this message translates to:
  /// **'Start shopping'**
  String get onboardingStart;

  /// No description provided for @onboardingDdpTitle.
  ///
  /// In en, this message translates to:
  /// **'Duties included, where marked'**
  String get onboardingDdpTitle;

  /// No description provided for @onboardingDdpBody.
  ///
  /// In en, this message translates to:
  /// **'Products marked DDP show the full price at checkout — duties and taxes included, no fees on delivery.'**
  String get onboardingDdpBody;

  /// No description provided for @onboardingCartTitle.
  ///
  /// In en, this message translates to:
  /// **'One cart, many shops'**
  String get onboardingCartTitle;

  /// No description provided for @onboardingCartBody.
  ///
  /// In en, this message translates to:
  /// **'Add products from different sellers and pay once. We group your delivery for you.'**
  String get onboardingCartBody;

  /// No description provided for @onboardingTrackTitle.
  ///
  /// In en, this message translates to:
  /// **'Follow every step'**
  String get onboardingTrackTitle;

  /// No description provided for @onboardingTrackBody.
  ///
  /// In en, this message translates to:
  /// **'Paid, preparing, shipped, delivered — you always know where your order is.'**
  String get onboardingTrackBody;

  /// No description provided for @onboardingProgress.
  ///
  /// In en, this message translates to:
  /// **'Step {current} of {total}'**
  String onboardingProgress(int current, int total);

  /// No description provided for @signInGuestTrack.
  ///
  /// In en, this message translates to:
  /// **'Track an order without signing in'**
  String get signInGuestTrack;

  /// No description provided for @reportProduct.
  ///
  /// In en, this message translates to:
  /// **'Report this product'**
  String get reportProduct;

  /// No description provided for @aiConsentTitle.
  ///
  /// In en, this message translates to:
  /// **'Before you use AI'**
  String get aiConsentTitle;

  /// No description provided for @aiConsentBody.
  ///
  /// In en, this message translates to:
  /// **'To find products for you, Kinan sends what you type here and the photos you choose to AI services: OpenAI, Anthropic or Google. Do not include personal details. AI answers can be wrong.'**
  String get aiConsentBody;

  /// No description provided for @aiConsentPrivacy.
  ///
  /// In en, this message translates to:
  /// **'Read the privacy policy'**
  String get aiConsentPrivacy;

  /// No description provided for @aiConsentAgree.
  ///
  /// In en, this message translates to:
  /// **'Agree and continue'**
  String get aiConsentAgree;

  /// No description provided for @aiNote.
  ///
  /// In en, this message translates to:
  /// **'AI answers can be wrong. Messages go to OpenAI, Anthropic or Google.'**
  String get aiNote;

  /// No description provided for @weeklyOffers.
  ///
  /// In en, this message translates to:
  /// **'Weekly offers in the app'**
  String get weeklyOffers;

  /// No description provided for @qaTitle.
  ///
  /// In en, this message translates to:
  /// **'Questions & answers'**
  String get qaTitle;

  /// No description provided for @qaHint.
  ///
  /// In en, this message translates to:
  /// **'Ask about size, material, delivery…'**
  String get qaHint;

  /// No description provided for @qaAsk.
  ///
  /// In en, this message translates to:
  /// **'Ask'**
  String get qaAsk;

  /// No description provided for @qaNote.
  ///
  /// In en, this message translates to:
  /// **'Kinan’s assistant answers right away from the product details; if it cannot, Kinan answers soon.'**
  String get qaNote;

  /// No description provided for @qaByAssistant.
  ///
  /// In en, this message translates to:
  /// **'Answered by Kinan’s assistant'**
  String get qaByAssistant;

  /// No description provided for @qaByKinan.
  ///
  /// In en, this message translates to:
  /// **'Answered by Kinan'**
  String get qaByKinan;

  /// No description provided for @qaWaiting.
  ///
  /// In en, this message translates to:
  /// **'Waiting for an answer'**
  String get qaWaiting;

  /// No description provided for @qaTooShort.
  ///
  /// In en, this message translates to:
  /// **'Write your question'**
  String get qaTooShort;

  /// No description provided for @emailCodeTitle.
  ///
  /// In en, this message translates to:
  /// **'Confirm your email'**
  String get emailCodeTitle;

  /// No description provided for @emailCodeSentTo.
  ///
  /// In en, this message translates to:
  /// **'We sent a code to'**
  String get emailCodeSentTo;

  /// No description provided for @emailCodeHint.
  ///
  /// In en, this message translates to:
  /// **'The code works for 10 minutes. If you do not see the email, look in your spam folder.'**
  String get emailCodeHint;

  /// No description provided for @emailCodeAgain.
  ///
  /// In en, this message translates to:
  /// **'Send a new code'**
  String get emailCodeAgain;

  /// No description provided for @emailCodeNew.
  ///
  /// In en, this message translates to:
  /// **'We sent a new code'**
  String get emailCodeNew;

  /// No description provided for @emailCodeOther.
  ///
  /// In en, this message translates to:
  /// **'Use another email'**
  String get emailCodeOther;

  /// No description provided for @storedNote.
  ///
  /// In en, this message translates to:
  /// **'We keep it and ship it in one box with your other stored orders.'**
  String get storedNote;

  /// No description provided for @storedShip.
  ///
  /// In en, this message translates to:
  /// **'Ship my stored orders now'**
  String get storedShip;

  /// No description provided for @storedShipped.
  ///
  /// In en, this message translates to:
  /// **'Stored orders that will ship together: {count}'**
  String storedShipped(String count);

  /// No description provided for @homeHeroTitle.
  ///
  /// In en, this message translates to:
  /// **'All the shops in one cart'**
  String get homeHeroTitle;

  /// No description provided for @homeHeroBody.
  ///
  /// In en, this message translates to:
  /// **'Order from different sellers and pay once. We bring your order together and you follow every step.'**
  String get homeHeroBody;

  /// No description provided for @homeStart.
  ///
  /// In en, this message translates to:
  /// **'Start shopping'**
  String get homeStart;

  /// No description provided for @homePriceTitle.
  ///
  /// In en, this message translates to:
  /// **'See the shipping cost before you pay'**
  String get homePriceTitle;

  /// No description provided for @homePriceBody.
  ///
  /// In en, this message translates to:
  /// **'Products marked DDP include duties and taxes, with nothing to pay on delivery.'**
  String get homePriceBody;

  /// No description provided for @homeCartTitle.
  ///
  /// In en, this message translates to:
  /// **'One cart for many shops'**
  String get homeCartTitle;

  /// No description provided for @homeCartBody.
  ///
  /// In en, this message translates to:
  /// **'Pay once, and we bring your parcels together.'**
  String get homeCartBody;

  /// No description provided for @homeTrackTitle.
  ///
  /// In en, this message translates to:
  /// **'Follow every step'**
  String get homeTrackTitle;

  /// No description provided for @homeTrackBody.
  ///
  /// In en, this message translates to:
  /// **'From payment to your door.'**
  String get homeTrackBody;

  /// No description provided for @savedUndo.
  ///
  /// In en, this message translates to:
  /// **'Undo'**
  String get savedUndo;

  /// No description provided for @savedPriceDropped.
  ///
  /// In en, this message translates to:
  /// **'Price dropped'**
  String get savedPriceDropped;

  /// No description provided for @savedCheaperBy.
  ///
  /// In en, this message translates to:
  /// **'Cheaper by {amount} since you saved it'**
  String savedCheaperBy(String amount);

  /// No description provided for @savedEmailWhenBack.
  ///
  /// In en, this message translates to:
  /// **'We email you when it is back'**
  String get savedEmailWhenBack;

  /// No description provided for @savedRemoveLabel.
  ///
  /// In en, this message translates to:
  /// **'Remove from saved items'**
  String get savedRemoveLabel;
}

class _AppLocalizationsDelegate
    extends LocalizationsDelegate<AppLocalizations> {
  const _AppLocalizationsDelegate();

  @override
  Future<AppLocalizations> load(Locale locale) {
    return SynchronousFuture<AppLocalizations>(lookupAppLocalizations(locale));
  }

  @override
  bool isSupported(Locale locale) => <String>[
    'ar',
    'de',
    'en',
    'es',
    'fr',
    'it',
  ].contains(locale.languageCode);

  @override
  bool shouldReload(_AppLocalizationsDelegate old) => false;
}

AppLocalizations lookupAppLocalizations(Locale locale) {
  // Lookup logic when only language code is specified.
  switch (locale.languageCode) {
    case 'ar':
      return AppLocalizationsAr();
    case 'de':
      return AppLocalizationsDe();
    case 'en':
      return AppLocalizationsEn();
    case 'es':
      return AppLocalizationsEs();
    case 'fr':
      return AppLocalizationsFr();
    case 'it':
      return AppLocalizationsIt();
  }

  throw FlutterError(
    'AppLocalizations.delegate failed to load unsupported locale "$locale". This is likely '
    'an issue with the localizations generation tool. Please file an issue '
    'on GitHub with a reproducible sample app and the gen-l10n configuration '
    'that was used.',
  );
}
