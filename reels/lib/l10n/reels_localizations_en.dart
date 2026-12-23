// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'reels_localizations.dart';

// ignore_for_file: type=lint

/// The translations for English (`en`).
class ReelsLocalizationsEn extends ReelsLocalizations {
  ReelsLocalizationsEn([String locale = 'en']) : super(locale);

  @override
  String get appTitle => 'KINAN Reels';

  @override
  String get configError => 'This copy of KINAN Reels was built for a different server. Install the official app.';

  @override
  String get loading => 'Loading reels…';

  @override
  String follow(String shop) {
    return 'Follow $shop';
  }

  @override
  String followingShop(String shop) {
    return 'Following $shop';
  }

  @override
  String openShopNamed(String shop) {
    return 'Open $shop';
  }

  @override
  String get signInToFollow => 'Sign in to follow shops';

  @override
  String get following => 'Following';

  @override
  String get unfollowed => 'Unfollowed';

  @override
  String get searchReels => 'Search reels';

  @override
  String get searchHint => 'Search products, categories or shops';

  @override
  String get search => 'Search';

  @override
  String get categories => 'Categories';

  @override
  String noMatch(String query) {
    return 'No reels match “$query”';
  }

  @override
  String get tryOtherWords => 'Try other words, or clear the search.';

  @override
  String get clearSearch => 'Clear search';

  @override
  String get settings => 'Reels settings';

  @override
  String get signIn => 'Sign in';

  @override
  String get createAccount => 'Create account';

  @override
  String get signOut => 'Sign out';

  @override
  String get buy => 'Buy';

  @override
  String get like => 'Like';

  @override
  String get save => 'Save';

  @override
  String get share => 'Share';

  @override
  String get notInterested => 'Not interested';

  @override
  String get ddp => 'Delivered Duty Paid (DDP): duties and taxes are included — no fees on delivery.';

  @override
  String get addToCart => 'Add to cart';

  @override
  String get buyNow => 'Buy now';

  @override
  String get quantity => 'Quantity';

  @override
  String get less => 'Less';

  @override
  String get moreQty => 'More';

  @override
  String get soldOut => 'Sold out';

  @override
  String choose(String option) {
    return 'Choose $option';
  }

  @override
  String get chooseOption => 'Choose an option';

  @override
  String get addedToCart => 'Added to your cart';

  @override
  String get viewCart => 'View cart';

  @override
  String get close => 'Close';

  @override
  String get saved => 'Saved';

  @override
  String get unsaved => 'Removed from saved';

  @override
  String get signInToSave => 'Sign in to save products';

  @override
  String get fewer => 'We will show you fewer reels like this';

  @override
  String get undo => 'Undo';

  @override
  String get whatLike => 'What do you like?';

  @override
  String get pickThree => 'Pick at least 3 so your first reels fit you. You can change this any time in Reels settings.';

  @override
  String get choicesOnDevice => 'Your choices stay on this device until you sign in; then they are kept with your Kinan account.';

  @override
  String get choicesOnAccount =>
      'Your choices are kept with your Kinan account. You can turn the personal feed off or reset it in Reels settings.';

  @override
  String get continueLabel => 'Continue';

  @override
  String get skip => 'Skip';

  @override
  String selected(String count) {
    return '$count selected';
  }

  @override
  String reelsCount(String count) {
    return '$count reels';
  }

  @override
  String get personalFeed => 'Personal feed';

  @override
  String get personalHint => 'Reels follow what you watch, like and buy. Off: newest reels and deals first.';

  @override
  String get interests => 'Your interests';

  @override
  String get editInterests => 'Edit interests';

  @override
  String get resetFeed => 'Reset my feed';

  @override
  String get resetHint => 'This clears what Reels learned about you and your interests.';

  @override
  String get feedReset => 'Your feed was reset';

  @override
  String signedInAs(String name) {
    return 'Signed in as $name';
  }

  @override
  String get guest => 'Guest: your choices stay on this device.';

  @override
  String get oneAccount => 'One Kinan account opens Kinan Shop, Reels and the other Kinan apps.';

  @override
  String get openShop => 'Open the shop';

  @override
  String get account => 'Account';

  @override
  String get cart => 'Cart';

  @override
  String cartCount(String count) {
    return 'Cart ($count)';
  }

  @override
  String get noReels => 'No reels right now';

  @override
  String get newProducts => 'New products appear here as soon as they go live in the shop.';

  @override
  String get loadFailed => 'Reels could not load. Check your connection.';

  @override
  String get tryAgain => 'Try again';

  @override
  String get paused => 'Reels are paused';

  @override
  String get cycled => 'You have seen everything — here they are again.';

  @override
  String get pausedNow => 'Paused';

  @override
  String get cancel => 'Cancel';

  @override
  String get language => 'Language';

  @override
  String get theme => 'Appearance';

  @override
  String get light => 'Light';

  @override
  String get dark => 'Dark';

  @override
  String get deliverTo => 'Deliver to';

  @override
  String get notChosen => 'Not chosen';

  @override
  String get legal => 'Legal notice';

  @override
  String get privacy => 'Privacy';

  @override
  String get terms => 'Terms';

  @override
  String get deleteAccount => 'Delete account';

  @override
  String get signInTitle => 'Sign in to Kinan';

  @override
  String get signInHint => 'The same account as Kinan Shop. You can watch reels without one.';

  @override
  String get email => 'Email';

  @override
  String get password => 'Password';

  @override
  String get forgotPassword => 'Forgot your password?';

  @override
  String get continueWithApple => 'Continue with Apple';

  @override
  String get continueWithGoogle => 'Continue with Google';

  @override
  String get googleWaiting => 'Finish signing in with Google in the browser, then come back here.';

  @override
  String get acceptTerms => 'By signing in you accept the Terms and the Privacy policy of Kinan.';

  @override
  String get customerOnly => 'This is a seller or staff account. Sign in with your customer account.';

  @override
  String get footer => '© 2026 KINAN COMMERCE LTD. All rights reserved. Company no. 17613327.';
}
