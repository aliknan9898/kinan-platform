import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:material_ui/material_ui.dart' show GlobalMaterialLocalizations;
import 'package:intl/intl.dart' as intl;

import 'account_localizations_ar.dart';
import 'account_localizations_de.dart';
import 'account_localizations_en.dart';
import 'account_localizations_es.dart';
import 'account_localizations_fr.dart';
import 'account_localizations_it.dart';

// ignore_for_file: type=lint

/// Callers can lookup localized strings with an instance of AccountLocalizations
/// returned by `AccountLocalizations.of(context)`.
///
/// Applications need to include `AccountLocalizations.delegate()` in their app's
/// `localizationDelegates` list, and the locales they support in the app's
/// `supportedLocales` list. For example:
///
/// ```dart
/// import 'l10n/account_localizations.dart';
///
/// return MaterialApp(
///   localizationsDelegates: AccountLocalizations.localizationsDelegates,
///   supportedLocales: AccountLocalizations.supportedLocales,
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
/// be consistent with the languages listed in the AccountLocalizations.supportedLocales
/// property.
abstract class AccountLocalizations {
  AccountLocalizations(String locale)
    : localeName = intl.Intl.canonicalizedLocale(locale.toString());

  final String localeName;

  static AccountLocalizations of(BuildContext context) {
    return Localizations.of<AccountLocalizations>(
      context,
      AccountLocalizations,
    )!;
  }

  static const LocalizationsDelegate<AccountLocalizations> delegate =
      _AccountLocalizationsDelegate();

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

  /// No description provided for @title.
  ///
  /// In en, this message translates to:
  /// **'Delete your account'**
  String get title;

  /// No description provided for @intro.
  ///
  /// In en, this message translates to:
  /// **'This is your account in every Kinan app and on kinan.shop. Deleting it is permanent and cannot be undone.'**
  String get intro;

  /// No description provided for @removedHeading.
  ///
  /// In en, this message translates to:
  /// **'Deleted straight away'**
  String get removedHeading;

  /// No description provided for @removedProfile.
  ///
  /// In en, this message translates to:
  /// **'Your profile: name, email address, phone number and saved addresses'**
  String get removedProfile;

  /// No description provided for @removedSignIn.
  ///
  /// In en, this message translates to:
  /// **'Your sign-in on every device, and the link to Apple, Google or Facebook'**
  String get removedSignIn;

  /// No description provided for @removedCards.
  ///
  /// In en, this message translates to:
  /// **'Saved payment cards'**
  String get removedCards;

  /// No description provided for @removedOther.
  ///
  /// In en, this message translates to:
  /// **'Your cart, wishlist, followed shops, interests and likes, and what this app keeps on this phone'**
  String get removedOther;

  /// No description provided for @removedReviews.
  ///
  /// In en, this message translates to:
  /// **'Reviews and questions you wrote stay on the products without your name'**
  String get removedReviews;

  /// No description provided for @keptHeading.
  ///
  /// In en, this message translates to:
  /// **'Kept because the law requires it'**
  String get keptHeading;

  /// No description provided for @keptBody.
  ///
  /// In en, this message translates to:
  /// **'Records of orders, shipments and payments, including their delivery details, are kept for as long as tax and accounting law requires.'**
  String get keptBody;

  /// No description provided for @checkFailed.
  ///
  /// In en, this message translates to:
  /// **'We couldn\'t check your account. Check your connection and try again.'**
  String get checkFailed;

  /// No description provided for @retry.
  ///
  /// In en, this message translates to:
  /// **'Try again'**
  String get retry;

  /// No description provided for @blockedOrders.
  ///
  /// In en, this message translates to:
  /// **'You have an order on its way. You can delete the account once it is delivered or cancelled.'**
  String get blockedOrders;

  /// No description provided for @blockedReturns.
  ///
  /// In en, this message translates to:
  /// **'You have an open return. You can delete the account once it is finished.'**
  String get blockedReturns;

  /// No description provided for @refundBalance.
  ///
  /// In en, this message translates to:
  /// **'You still have a refund balance of {amount}. It is lost when the account is deleted.'**
  String refundBalance(String amount);

  /// No description provided for @refundForfeit.
  ///
  /// In en, this message translates to:
  /// **'I give up my refund balance'**
  String get refundForfeit;

  /// No description provided for @understand.
  ///
  /// In en, this message translates to:
  /// **'I understand that my account will be deleted permanently'**
  String get understand;

  /// No description provided for @password.
  ///
  /// In en, this message translates to:
  /// **'Password'**
  String get password;

  /// No description provided for @passwordHelp.
  ///
  /// In en, this message translates to:
  /// **'Enter your password to confirm it\'s you.'**
  String get passwordHelp;

  /// No description provided for @reauthHelp.
  ///
  /// In en, this message translates to:
  /// **'To confirm it\'s you, sign in again to the same account.'**
  String get reauthHelp;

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

  /// No description provided for @googleWaiting.
  ///
  /// In en, this message translates to:
  /// **'Finish in the browser. The account is deleted when you come back.'**
  String get googleWaiting;

  /// No description provided for @done.
  ///
  /// In en, this message translates to:
  /// **'Your account has been deleted.'**
  String get done;

  /// No description provided for @sessionEnded.
  ///
  /// In en, this message translates to:
  /// **'You\'ve been signed out. If your account still exists, sign in and try again.'**
  String get sessionEnded;

  /// No description provided for @wrongPassword.
  ///
  /// In en, this message translates to:
  /// **'That password isn\'t correct.'**
  String get wrongPassword;

  /// No description provided for @confirmAgain.
  ///
  /// In en, this message translates to:
  /// **'Please confirm it\'s you again, then delete the account.'**
  String get confirmAgain;

  /// No description provided for @otherAccount.
  ///
  /// In en, this message translates to:
  /// **'That sign-in belongs to a different account. Use the account you are signed in with.'**
  String get otherAccount;

  /// No description provided for @notAllowed.
  ///
  /// In en, this message translates to:
  /// **'This account can\'t be deleted from the app. Please contact support.'**
  String get notAllowed;

  /// No description provided for @failed.
  ///
  /// In en, this message translates to:
  /// **'We couldn\'t reach Kinan. Your account may not have been deleted. Try again.'**
  String get failed;

  /// No description provided for @continueWithFacebook.
  ///
  /// In en, this message translates to:
  /// **'Continue with Facebook'**
  String get continueWithFacebook;

  /// No description provided for @continueWithWhatsApp.
  ///
  /// In en, this message translates to:
  /// **'Continue with WhatsApp'**
  String get continueWithWhatsApp;

  /// No description provided for @whatsAppTitle.
  ///
  /// In en, this message translates to:
  /// **'Sign in with WhatsApp'**
  String get whatsAppTitle;

  /// No description provided for @mobileNumber.
  ///
  /// In en, this message translates to:
  /// **'Mobile number'**
  String get mobileNumber;

  /// No description provided for @whatsAppHelp.
  ///
  /// In en, this message translates to:
  /// **'With the country code. We send you a 6-digit code on WhatsApp.'**
  String get whatsAppHelp;

  /// No description provided for @sendCode.
  ///
  /// In en, this message translates to:
  /// **'Send code'**
  String get sendCode;

  /// No description provided for @codeSentTo.
  ///
  /// In en, this message translates to:
  /// **'We sent a code to {phone}'**
  String codeSentTo(String phone);

  /// No description provided for @sixDigitCode.
  ///
  /// In en, this message translates to:
  /// **'6-digit code'**
  String get sixDigitCode;

  /// No description provided for @nameForNew.
  ///
  /// In en, this message translates to:
  /// **'Your name (new customers)'**
  String get nameForNew;

  /// No description provided for @signInWithCode.
  ///
  /// In en, this message translates to:
  /// **'Sign in'**
  String get signInWithCode;

  /// No description provided for @confirmCode.
  ///
  /// In en, this message translates to:
  /// **'Confirm'**
  String get confirmCode;

  /// No description provided for @newCode.
  ///
  /// In en, this message translates to:
  /// **'Send a new code'**
  String get newCode;

  /// No description provided for @browserWaiting.
  ///
  /// In en, this message translates to:
  /// **'Finish signing in in the browser, then come back here.'**
  String get browserWaiting;

  /// No description provided for @report.
  ///
  /// In en, this message translates to:
  /// **'Report'**
  String get report;

  /// No description provided for @reportTitle.
  ///
  /// In en, this message translates to:
  /// **'Report this'**
  String get reportTitle;

  /// No description provided for @reportHint.
  ///
  /// In en, this message translates to:
  /// **'Tell us what is wrong. Our team checks every report. Your name is not shown to anyone.'**
  String get reportHint;

  /// No description provided for @reportOffensive.
  ///
  /// In en, this message translates to:
  /// **'Offensive or hateful'**
  String get reportOffensive;

  /// No description provided for @reportSexual.
  ///
  /// In en, this message translates to:
  /// **'Sexual content'**
  String get reportSexual;

  /// No description provided for @reportIllegal.
  ///
  /// In en, this message translates to:
  /// **'Illegal or dangerous'**
  String get reportIllegal;

  /// No description provided for @reportMisleading.
  ///
  /// In en, this message translates to:
  /// **'False or misleading'**
  String get reportMisleading;

  /// No description provided for @reportSpam.
  ///
  /// In en, this message translates to:
  /// **'Spam'**
  String get reportSpam;

  /// No description provided for @reportOther.
  ///
  /// In en, this message translates to:
  /// **'Something else'**
  String get reportOther;

  /// No description provided for @reportNote.
  ///
  /// In en, this message translates to:
  /// **'Add details (optional)'**
  String get reportNote;

  /// No description provided for @reportSend.
  ///
  /// In en, this message translates to:
  /// **'Send report'**
  String get reportSend;

  /// No description provided for @reportSent.
  ///
  /// In en, this message translates to:
  /// **'Thank you. Our team will check it.'**
  String get reportSent;

  /// No description provided for @reportFailed.
  ///
  /// In en, this message translates to:
  /// **'The report could not be sent. Try again, or write to us from kinan.shop/contact.'**
  String get reportFailed;
}

class _AccountLocalizationsDelegate
    extends LocalizationsDelegate<AccountLocalizations> {
  const _AccountLocalizationsDelegate();

  @override
  Future<AccountLocalizations> load(Locale locale) {
    return SynchronousFuture<AccountLocalizations>(
      lookupAccountLocalizations(locale),
    );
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
  bool shouldReload(_AccountLocalizationsDelegate old) => false;
}

AccountLocalizations lookupAccountLocalizations(Locale locale) {
  // Lookup logic when only language code is specified.
  switch (locale.languageCode) {
    case 'ar':
      return AccountLocalizationsAr();
    case 'de':
      return AccountLocalizationsDe();
    case 'en':
      return AccountLocalizationsEn();
    case 'es':
      return AccountLocalizationsEs();
    case 'fr':
      return AccountLocalizationsFr();
    case 'it':
      return AccountLocalizationsIt();
  }

  throw FlutterError(
    'AccountLocalizations.delegate failed to load unsupported locale "$locale". This is likely '
    'an issue with the localizations generation tool. Please file an issue '
    'on GitHub with a reproducible sample app and the gen-l10n configuration '
    'that was used.',
  );
}
