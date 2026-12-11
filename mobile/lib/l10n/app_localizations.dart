import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:material_ui/material_ui.dart' show GlobalMaterialLocalizations;
import 'package:intl/intl.dart' as intl;

import 'app_localizations_ar.dart';
import 'app_localizations_en.dart';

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
  AppLocalizations(String locale) : localeName = intl.Intl.canonicalizedLocale(locale.toString());

  final String localeName;

  static AppLocalizations of(BuildContext context) {
    return Localizations.of<AppLocalizations>(context, AppLocalizations)!;
  }

  static const LocalizationsDelegate<AppLocalizations> delegate = _AppLocalizationsDelegate();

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
  /// **'KINAN'**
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

  /// No description provided for @linkComingSoon.
  ///
  /// In en, this message translates to:
  /// **'Details for this page arrive in a later update of the app.'**
  String get linkComingSoon;

  /// No description provided for @notificationView.
  ///
  /// In en, this message translates to:
  /// **'View'**
  String get notificationView;
}

class _AppLocalizationsDelegate extends LocalizationsDelegate<AppLocalizations> {
  const _AppLocalizationsDelegate();

  @override
  Future<AppLocalizations> load(Locale locale) {
    return SynchronousFuture<AppLocalizations>(lookupAppLocalizations(locale));
  }

  @override
  bool isSupported(Locale locale) => <String>['ar', 'en'].contains(locale.languageCode);

  @override
  bool shouldReload(_AppLocalizationsDelegate old) => false;
}

AppLocalizations lookupAppLocalizations(Locale locale) {
  // Lookup logic when only language code is specified.
  switch (locale.languageCode) {
    case 'ar':
      return AppLocalizationsAr();
    case 'en':
      return AppLocalizationsEn();
  }

  throw FlutterError(
    'AppLocalizations.delegate failed to load unsupported locale "$locale". This is likely '
    'an issue with the localizations generation tool. Please file an issue '
    'on GitHub with a reproducible sample app and the gen-l10n configuration '
    'that was used.',
  );
}
