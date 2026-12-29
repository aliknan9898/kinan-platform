import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:material_ui/material_ui.dart' show GlobalMaterialLocalizations;
import 'package:intl/intl.dart' as intl;

import 'reels_localizations_ar.dart';
import 'reels_localizations_de.dart';
import 'reels_localizations_en.dart';
import 'reels_localizations_es.dart';
import 'reels_localizations_fr.dart';
import 'reels_localizations_it.dart';

// ignore_for_file: type=lint

/// Callers can lookup localized strings with an instance of ReelsLocalizations
/// returned by `ReelsLocalizations.of(context)`.
///
/// Applications need to include `ReelsLocalizations.delegate()` in their app's
/// `localizationDelegates` list, and the locales they support in the app's
/// `supportedLocales` list. For example:
///
/// ```dart
/// import 'l10n/reels_localizations.dart';
///
/// return MaterialApp(
///   localizationsDelegates: ReelsLocalizations.localizationsDelegates,
///   supportedLocales: ReelsLocalizations.supportedLocales,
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
/// be consistent with the languages listed in the ReelsLocalizations.supportedLocales
/// property.
abstract class ReelsLocalizations {
  ReelsLocalizations(String locale) : localeName = intl.Intl.canonicalizedLocale(locale.toString());

  final String localeName;

  static ReelsLocalizations of(BuildContext context) {
    return Localizations.of<ReelsLocalizations>(context, ReelsLocalizations)!;
  }

  static const LocalizationsDelegate<ReelsLocalizations> delegate = _ReelsLocalizationsDelegate();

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
  /// **'KINAN Reels'**
  String get appTitle;

  /// No description provided for @configError.
  ///
  /// In en, this message translates to:
  /// **'This copy of KINAN Reels was built for a different server. Install the official app.'**
  String get configError;

  /// No description provided for @loading.
  ///
  /// In en, this message translates to:
  /// **'Loading reels…'**
  String get loading;

  /// No description provided for @follow.
  ///
  /// In en, this message translates to:
  /// **'Follow {shop}'**
  String follow(String shop);

  /// No description provided for @followingShop.
  ///
  /// In en, this message translates to:
  /// **'Following {shop}'**
  String followingShop(String shop);

  /// No description provided for @openShopNamed.
  ///
  /// In en, this message translates to:
  /// **'Open {shop}'**
  String openShopNamed(String shop);

  /// No description provided for @signInToFollow.
  ///
  /// In en, this message translates to:
  /// **'Sign in to follow shops'**
  String get signInToFollow;

  /// No description provided for @following.
  ///
  /// In en, this message translates to:
  /// **'Following'**
  String get following;

  /// No description provided for @unfollowed.
  ///
  /// In en, this message translates to:
  /// **'Unfollowed'**
  String get unfollowed;

  /// No description provided for @searchReels.
  ///
  /// In en, this message translates to:
  /// **'Search reels'**
  String get searchReels;

  /// No description provided for @searchHint.
  ///
  /// In en, this message translates to:
  /// **'Search products, categories or shops'**
  String get searchHint;

  /// No description provided for @search.
  ///
  /// In en, this message translates to:
  /// **'Search'**
  String get search;

  /// No description provided for @categories.
  ///
  /// In en, this message translates to:
  /// **'Categories'**
  String get categories;

  /// No description provided for @noMatch.
  ///
  /// In en, this message translates to:
  /// **'No reels match “{query}”'**
  String noMatch(String query);

  /// No description provided for @tryOtherWords.
  ///
  /// In en, this message translates to:
  /// **'Try other words, or clear the search.'**
  String get tryOtherWords;

  /// No description provided for @clearSearch.
  ///
  /// In en, this message translates to:
  /// **'Clear search'**
  String get clearSearch;

  /// No description provided for @settings.
  ///
  /// In en, this message translates to:
  /// **'Reels settings'**
  String get settings;

  /// No description provided for @signIn.
  ///
  /// In en, this message translates to:
  /// **'Sign in'**
  String get signIn;

  /// No description provided for @createAccount.
  ///
  /// In en, this message translates to:
  /// **'Create account'**
  String get createAccount;

  /// No description provided for @signOut.
  ///
  /// In en, this message translates to:
  /// **'Sign out'**
  String get signOut;

  /// No description provided for @buy.
  ///
  /// In en, this message translates to:
  /// **'Buy'**
  String get buy;

  /// No description provided for @like.
  ///
  /// In en, this message translates to:
  /// **'Like'**
  String get like;

  /// No description provided for @save.
  ///
  /// In en, this message translates to:
  /// **'Save'**
  String get save;

  /// No description provided for @share.
  ///
  /// In en, this message translates to:
  /// **'Share'**
  String get share;

  /// No description provided for @notInterested.
  ///
  /// In en, this message translates to:
  /// **'Not interested'**
  String get notInterested;

  /// No description provided for @ddp.
  ///
  /// In en, this message translates to:
  /// **'Delivered Duty Paid (DDP): duties and taxes are included — no fees on delivery.'**
  String get ddp;

  /// No description provided for @addToCart.
  ///
  /// In en, this message translates to:
  /// **'Add to cart'**
  String get addToCart;

  /// No description provided for @buyNow.
  ///
  /// In en, this message translates to:
  /// **'Buy now'**
  String get buyNow;

  /// No description provided for @quantity.
  ///
  /// In en, this message translates to:
  /// **'Quantity'**
  String get quantity;

  /// No description provided for @less.
  ///
  /// In en, this message translates to:
  /// **'Less'**
  String get less;

  /// No description provided for @moreQty.
  ///
  /// In en, this message translates to:
  /// **'More'**
  String get moreQty;

  /// No description provided for @soldOut.
  ///
  /// In en, this message translates to:
  /// **'Sold out'**
  String get soldOut;

  /// No description provided for @choose.
  ///
  /// In en, this message translates to:
  /// **'Choose {option}'**
  String choose(String option);

  /// No description provided for @chooseOption.
  ///
  /// In en, this message translates to:
  /// **'Choose an option'**
  String get chooseOption;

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

  /// No description provided for @close.
  ///
  /// In en, this message translates to:
  /// **'Close'**
  String get close;

  /// No description provided for @saved.
  ///
  /// In en, this message translates to:
  /// **'Saved'**
  String get saved;

  /// No description provided for @unsaved.
  ///
  /// In en, this message translates to:
  /// **'Removed from saved'**
  String get unsaved;

  /// No description provided for @signInToSave.
  ///
  /// In en, this message translates to:
  /// **'Sign in to save products'**
  String get signInToSave;

  /// No description provided for @fewer.
  ///
  /// In en, this message translates to:
  /// **'We will show you fewer reels like this'**
  String get fewer;

  /// No description provided for @undo.
  ///
  /// In en, this message translates to:
  /// **'Undo'**
  String get undo;

  /// No description provided for @whatLike.
  ///
  /// In en, this message translates to:
  /// **'What do you like?'**
  String get whatLike;

  /// No description provided for @pickThree.
  ///
  /// In en, this message translates to:
  /// **'Pick at least 3 so your first reels fit you. You can change this any time in Reels settings.'**
  String get pickThree;

  /// No description provided for @choicesOnDevice.
  ///
  /// In en, this message translates to:
  /// **'Your choices stay on this device until you sign in; then they are kept with your Kinan account.'**
  String get choicesOnDevice;

  /// No description provided for @choicesOnAccount.
  ///
  /// In en, this message translates to:
  /// **'Your choices are kept with your Kinan account. You can turn the personal feed off or reset it in Reels settings.'**
  String get choicesOnAccount;

  /// No description provided for @continueLabel.
  ///
  /// In en, this message translates to:
  /// **'Continue'**
  String get continueLabel;

  /// No description provided for @skip.
  ///
  /// In en, this message translates to:
  /// **'Skip'**
  String get skip;

  /// No description provided for @selected.
  ///
  /// In en, this message translates to:
  /// **'{count} selected'**
  String selected(String count);

  /// No description provided for @reelsCount.
  ///
  /// In en, this message translates to:
  /// **'{count} reels'**
  String reelsCount(String count);

  /// No description provided for @personalFeed.
  ///
  /// In en, this message translates to:
  /// **'Personal feed'**
  String get personalFeed;

  /// No description provided for @personalHint.
  ///
  /// In en, this message translates to:
  /// **'Reels follow what you watch, like and buy. Off: newest reels and deals first.'**
  String get personalHint;

  /// No description provided for @interests.
  ///
  /// In en, this message translates to:
  /// **'Your interests'**
  String get interests;

  /// No description provided for @editInterests.
  ///
  /// In en, this message translates to:
  /// **'Edit interests'**
  String get editInterests;

  /// No description provided for @resetFeed.
  ///
  /// In en, this message translates to:
  /// **'Reset my feed'**
  String get resetFeed;

  /// No description provided for @resetHint.
  ///
  /// In en, this message translates to:
  /// **'This clears what Reels learned about you and your interests.'**
  String get resetHint;

  /// No description provided for @feedReset.
  ///
  /// In en, this message translates to:
  /// **'Your feed was reset'**
  String get feedReset;

  /// No description provided for @signedInAs.
  ///
  /// In en, this message translates to:
  /// **'Signed in as {name}'**
  String signedInAs(String name);

  /// No description provided for @guest.
  ///
  /// In en, this message translates to:
  /// **'Guest: your choices stay on this device.'**
  String get guest;

  /// No description provided for @oneAccount.
  ///
  /// In en, this message translates to:
  /// **'One Kinan account opens Kinan Shop, Reels and the other Kinan apps.'**
  String get oneAccount;

  /// No description provided for @openShop.
  ///
  /// In en, this message translates to:
  /// **'Open the shop'**
  String get openShop;

  /// No description provided for @account.
  ///
  /// In en, this message translates to:
  /// **'Account'**
  String get account;

  /// No description provided for @cart.
  ///
  /// In en, this message translates to:
  /// **'Cart'**
  String get cart;

  /// No description provided for @cartCount.
  ///
  /// In en, this message translates to:
  /// **'Cart ({count})'**
  String cartCount(String count);

  /// No description provided for @noReels.
  ///
  /// In en, this message translates to:
  /// **'No reels right now'**
  String get noReels;

  /// No description provided for @newProducts.
  ///
  /// In en, this message translates to:
  /// **'New products appear here as soon as they go live in the shop.'**
  String get newProducts;

  /// No description provided for @loadFailed.
  ///
  /// In en, this message translates to:
  /// **'Reels could not load. Check your connection.'**
  String get loadFailed;

  /// No description provided for @tryAgain.
  ///
  /// In en, this message translates to:
  /// **'Try again'**
  String get tryAgain;

  /// No description provided for @paused.
  ///
  /// In en, this message translates to:
  /// **'Reels are paused'**
  String get paused;

  /// No description provided for @cycled.
  ///
  /// In en, this message translates to:
  /// **'You have seen everything — here they are again.'**
  String get cycled;

  /// No description provided for @pausedNow.
  ///
  /// In en, this message translates to:
  /// **'Paused'**
  String get pausedNow;

  /// No description provided for @cancel.
  ///
  /// In en, this message translates to:
  /// **'Cancel'**
  String get cancel;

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

  /// No description provided for @deliverTo.
  ///
  /// In en, this message translates to:
  /// **'Deliver to'**
  String get deliverTo;

  /// No description provided for @notChosen.
  ///
  /// In en, this message translates to:
  /// **'Not chosen'**
  String get notChosen;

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

  /// No description provided for @terms.
  ///
  /// In en, this message translates to:
  /// **'Terms'**
  String get terms;

  /// No description provided for @deleteAccount.
  ///
  /// In en, this message translates to:
  /// **'Delete account'**
  String get deleteAccount;

  /// No description provided for @signInTitle.
  ///
  /// In en, this message translates to:
  /// **'Sign in to Kinan'**
  String get signInTitle;

  /// No description provided for @signInHint.
  ///
  /// In en, this message translates to:
  /// **'The same account as Kinan Shop. You can watch reels without one.'**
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

  /// No description provided for @forgotPassword.
  ///
  /// In en, this message translates to:
  /// **'Forgot your password?'**
  String get forgotPassword;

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

  /// No description provided for @acceptTerms.
  ///
  /// In en, this message translates to:
  /// **'By signing in you accept the Terms and the Privacy policy of Kinan.'**
  String get acceptTerms;

  /// No description provided for @customerOnly.
  ///
  /// In en, this message translates to:
  /// **'This is a seller or staff account. Sign in with your customer account.'**
  String get customerOnly;

  /// No description provided for @footer.
  ///
  /// In en, this message translates to:
  /// **'© 2026 KINAN COMMERCE LTD. All rights reserved. Company no. 17613327.'**
  String get footer;
}

class _ReelsLocalizationsDelegate extends LocalizationsDelegate<ReelsLocalizations> {
  const _ReelsLocalizationsDelegate();

  @override
  Future<ReelsLocalizations> load(Locale locale) {
    return SynchronousFuture<ReelsLocalizations>(lookupReelsLocalizations(locale));
  }

  @override
  bool isSupported(Locale locale) => <String>['ar', 'de', 'en', 'es', 'fr', 'it'].contains(locale.languageCode);

  @override
  bool shouldReload(_ReelsLocalizationsDelegate old) => false;
}

ReelsLocalizations lookupReelsLocalizations(Locale locale) {
  // Lookup logic when only language code is specified.
  switch (locale.languageCode) {
    case 'ar':
      return ReelsLocalizationsAr();
    case 'de':
      return ReelsLocalizationsDe();
    case 'en':
      return ReelsLocalizationsEn();
    case 'es':
      return ReelsLocalizationsEs();
    case 'fr':
      return ReelsLocalizationsFr();
    case 'it':
      return ReelsLocalizationsIt();
  }

  throw FlutterError(
    'ReelsLocalizations.delegate failed to load unsupported locale "$locale". This is likely '
    'an issue with the localizations generation tool. Please file an issue '
    'on GitHub with a reproducible sample app and the gen-l10n configuration '
    'that was used.',
  );
}
