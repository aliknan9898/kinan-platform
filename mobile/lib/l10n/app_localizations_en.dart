// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for English (`en`).
class AppLocalizationsEn extends AppLocalizations {
  AppLocalizationsEn([String locale = 'en']) : super(locale);

  @override
  String get appTitle => 'Kinan Shop';

  @override
  String get homeGuestGreeting => 'Browse freely — no account needed.';

  @override
  String homeSignedInGreeting(String name) {
    return 'Signed in as $name';
  }

  @override
  String get homeExpired =>
      'Your session ended. Sign in again at checkout — you can keep browsing.';

  @override
  String get accountTitle => 'Account';

  @override
  String get signOut => 'Sign out';

  @override
  String get deleteAccountEntry => 'Delete account';

  @override
  String get deleteTitle => 'Delete your account';

  @override
  String get deleteIntro =>
      'Deleting your account is permanent. It cannot be undone.';

  @override
  String get deleteRemovedHeading => 'Deleted straight away';

  @override
  String get deleteRemovedProfile =>
      'Your profile: name, email address and phone number';

  @override
  String get deleteRemovedAddresses => 'Your saved delivery addresses';

  @override
  String get deleteRemovedSignIn =>
      'Your sign-in sessions and the link to Sign in with Apple or Google';

  @override
  String get deleteRemovedCards => 'Saved payment cards';

  @override
  String get deleteRemovedOther =>
      'Your wishlist, cart and notification settings, and everything stored in this app on this phone';

  @override
  String get deleteRemovedReviews =>
      'Reviews you wrote stay on the products, shown as “Kinan customer”';

  @override
  String get deleteKeptHeading => 'Kept because UK law requires it';

  @override
  String get deleteKeptBody =>
      'Records of completed orders and payments — including the delivery details on those orders — are kept for as long as UK tax and accounting law requires (normally 6 years). They are no longer linked to an account you can sign in to, and are used only to meet legal obligations, such as HMRC records, refunds and fraud prevention.';

  @override
  String get deleteChecking => 'Checking your account…';

  @override
  String get deleteCheckFailed =>
      'We couldn\'t check your account. Check your connection and try again.';

  @override
  String get retry => 'Try again';

  @override
  String deleteBlockedOrders(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'You have $count orders on their way.',
      one: 'You have 1 order on its way.',
    );
    return '$_temp0 You can delete the account once they are delivered or cancelled.';
  }

  @override
  String get deleteBlockedReturns =>
      'You have an open return. You can delete the account once it is finished.';

  @override
  String deleteRefundBalanceNotice(String amount) {
    return 'You still have a refund balance of $amount. It will be lost when the account is deleted.';
  }

  @override
  String get deleteRefundBalanceForfeit => 'I give up my refund balance';

  @override
  String get deleteUnderstand =>
      'I understand that my account will be deleted permanently';

  @override
  String get deletePasswordLabel => 'Password';

  @override
  String get deletePasswordHelp => 'Enter your password to confirm it\'s you.';

  @override
  String get deleteReauthHelp =>
      'To confirm it\'s you, sign in again with the method you use for KINAN.';

  @override
  String get deleteWithPassword => 'Delete my account';

  @override
  String get deleteWithApple => 'Confirm with Apple and delete';

  @override
  String get deleteWithGoogle => 'Confirm with Google and delete';

  @override
  String get deletePhoneLabel => 'Phone number';

  @override
  String get deleteSendCode => 'Send code';

  @override
  String get deleteCodeLabel => '6-digit code';

  @override
  String get deleteWithCode => 'Confirm with code and delete';

  @override
  String get deleteInProgress => 'Deleting your account…';

  @override
  String get deleteDone => 'Your account has been deleted.';

  @override
  String get deleteSessionEnded =>
      'You\'ve been signed out. If your account still exists, sign in and try again.';

  @override
  String get deleteErrWrongPassword => 'That password isn\'t correct.';

  @override
  String get deleteErrReauth =>
      'Please confirm it\'s you again, then delete the account.';

  @override
  String get deleteErrMismatch =>
      'That sign-in belongs to a different account. Use the account you are signed in with.';

  @override
  String get deleteErrNotAllowed =>
      'This account can\'t be deleted from the app. Please contact support.';

  @override
  String get deleteErrNotSignedIn => 'Sign in to delete your account.';

  @override
  String get deleteErrFailed =>
      'We couldn\'t reach KINAN. Your account may not have been deleted — try again.';

  @override
  String get deleteWebLink =>
      'You can also delete your account on kinan.shop (Account → Delete account).';

  @override
  String get linkSignInTitle => 'Sign in to view this';

  @override
  String get linkSignInBody =>
      'This page belongs to your orders. Sign in with the account that placed the order and it opens automatically.';

  @override
  String get linkProductTitle => 'Product';

  @override
  String get linkShopTitle => 'Shop';

  @override
  String linkOrderTitle(String id) {
    return 'Order $id';
  }

  @override
  String linkGroupTitle(String code) {
    return 'Shipment group $code';
  }

  @override
  String get linkTrackingTitle => 'Tracking';

  @override
  String linkTrackingBody(String carrier, String number) {
    return '$carrier $number';
  }

  @override
  String linkReturnTitle(String code) {
    return 'Return $code';
  }

  @override
  String get notificationView => 'View';

  @override
  String get errorNetwork =>
      'No connection. Check your internet and try again.';

  @override
  String get errorGeneric => 'Something went wrong. Please try again.';

  @override
  String get ddpIncluded => 'Duties & taxes included';

  @override
  String get qtyLess => 'Fewer';

  @override
  String get qtyMore => 'More';

  @override
  String get navHome => 'Home';

  @override
  String get navSearch => 'Search';

  @override
  String get navCart => 'Cart';

  @override
  String get navCategories => 'Categories';

  @override
  String get navAccount => 'Account';

  @override
  String get homeFeatured => 'Popular now';

  @override
  String get homeEmpty => 'New products are on their way.';

  @override
  String get homeTrust =>
      'The price you see is the price you pay: import duties and VAT are included, nothing more to pay on delivery.';

  @override
  String get searchHint => 'Search products or shops';

  @override
  String get searchStart => 'Search the whole KINAN catalogue.';

  @override
  String searchNoResults(String query) {
    return 'No results for “$query”';
  }

  @override
  String get productNotAvailable =>
      'Not available for delivery to your country.';

  @override
  String get productOutOfStock => 'Out of stock';

  @override
  String get productChooseOption => 'Choose an option';

  @override
  String get addToCart => 'Add to cart';

  @override
  String get addedToCart => 'Added to your cart';

  @override
  String get viewCart => 'View cart';

  @override
  String get productDescription => 'Description';

  @override
  String productSoldBy(String shop) {
    return 'Sold by $shop';
  }

  @override
  String deliveryBusinessDays(int min, int max) {
    return 'Delivered in $min–$max business days';
  }

  @override
  String deliveryCalendarDays(int min, int max) {
    return 'Delivered in $min–$max days';
  }

  @override
  String get returns14 => '14-day returns';

  @override
  String get securePayment =>
      'Secure payment with Apple Pay, Google Pay or card';

  @override
  String get cartTitle => 'Cart';

  @override
  String get cartEmpty => 'Your cart is empty.';

  @override
  String get cartStartShopping => 'Start shopping';

  @override
  String get cartRemove => 'Remove';

  @override
  String get cartSubtotal => 'Subtotal';

  @override
  String get cartSubtotalNote =>
      'Delivery and the final total are confirmed at checkout.';

  @override
  String get cartCheckout => 'Check out';

  @override
  String get cartSyncPending =>
      'Saved on this phone. It will sync with your account when you are back online.';

  @override
  String get checkoutTitle => 'Checkout';

  @override
  String get checkoutAddress => 'Delivery address';

  @override
  String get fieldName => 'Full name';

  @override
  String get fieldPhone => 'Phone (for the courier)';

  @override
  String get fieldCountry => 'Country';

  @override
  String get fieldCity => 'City';

  @override
  String get fieldLine1 => 'Address line 1';

  @override
  String get fieldLine2 => 'Address line 2 (optional)';

  @override
  String get fieldPostcode => 'Postcode';

  @override
  String get fieldRequired => 'Required';

  @override
  String get checkoutDelivery => 'Delivery';

  @override
  String get checkoutDeliveryFree => 'Free';

  @override
  String get checkoutEstimating => 'Calculating delivery…';

  @override
  String get checkoutTotalNote =>
      'Your card is charged the order total shown on the payment sheet.';

  @override
  String get checkoutPay => 'Place order and pay';

  @override
  String get checkoutPaid => 'Payment received. Thank you!';

  @override
  String get checkoutProcessing =>
      'Your payment is being confirmed. Your order will update shortly.';

  @override
  String get checkoutCancelled =>
      'Payment cancelled. Your order is saved: you can pay from your orders.';

  @override
  String get checkoutFailed =>
      'The payment did not go through. You have not been charged.';

  @override
  String get checkoutUnavailable =>
      'Card payment is not available right now. Your order is saved: you can pay from your orders.';

  @override
  String get signInTitle => 'Sign in to continue';

  @override
  String get signInSubtitle => 'Track orders, manage returns and check out.';

  @override
  String get signInApple => 'Continue with Apple';

  @override
  String get signInGoogle => 'Continue with Google';

  @override
  String get signInEmail => 'Continue with email';

  @override
  String get fieldEmail => 'Email';

  @override
  String get fieldPassword => 'Password';

  @override
  String get signInSubmit => 'Sign in';

  @override
  String get registerSubmit => 'Create account';

  @override
  String get signInShowRegister => 'New to KINAN? Create an account';

  @override
  String get signInShowLogin => 'Already have an account? Sign in';

  @override
  String get signInFailed => 'Sign-in failed. Please try again.';

  @override
  String get signInWrongPassword => 'Email or password is not correct.';

  @override
  String get signInPasswordRule => 'At least 8 characters';

  @override
  String get ordersTitle => 'Orders';

  @override
  String get ordersEmpty => 'No orders yet.';

  @override
  String orderItems(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count items',
      one: '1 item',
    );
    return '$_temp0';
  }

  @override
  String get statusPendingPayment => 'Awaiting payment';

  @override
  String get statusPaid => 'Paid';

  @override
  String get statusProcessing => 'Being prepared';

  @override
  String get statusShipped => 'On its way';

  @override
  String get statusDelivered => 'Delivered';

  @override
  String get statusCancelled => 'Cancelled';

  @override
  String get statusRefunded => 'Refunded';

  @override
  String get statusAttention => 'Needs attention';

  @override
  String get orderPayNow => 'Pay now';

  @override
  String get orderConsolidationTitle =>
      'Your parcels are combined into one delivery';

  @override
  String orderParcelsArrived(int arrived, int expected) {
    return '$arrived of $expected parcels at our hub';
  }

  @override
  String get consCollecting => 'Collecting your parcels';

  @override
  String get consWaiting => 'Waiting for parcels';

  @override
  String get consReady => 'Being packed into one parcel';

  @override
  String get consDispatched => 'Dispatched to you';

  @override
  String get consOnHold => 'On hold, our team is checking';

  @override
  String get orderShipments => 'Parcel tracking';

  @override
  String get orderNoTrackingYet =>
      'Tracking appears here as soon as your parcel ships.';

  @override
  String get orderOpenCarrier => 'Open the carrier\'s page';

  @override
  String get orderReturn => 'Return or report a problem';

  @override
  String get returnsTitle => 'Returns';

  @override
  String get returnsEmpty => 'No returns.';

  @override
  String get returnTypeDamaged => 'Damaged or faulty';

  @override
  String get returnTypeChangeOfMind => 'Changed my mind';

  @override
  String get returnEvidence => 'Photos or a short video';

  @override
  String get returnEvidenceHint =>
      'Required for damaged or faulty items. Up to 6 files.';

  @override
  String get returnAddFromLibrary => 'Choose from library';

  @override
  String get returnTakePhoto => 'Take a photo';

  @override
  String get returnNote => 'Tell us what happened (optional)';

  @override
  String get returnSubmit => 'Send request';

  @override
  String returnSubmitted(String code) {
    return 'Request $code sent. We reply within 2 business days.';
  }

  @override
  String get returnUploading => 'Uploading…';

  @override
  String get returnErrNoEvidence =>
      'Add at least one photo or video of the damage.';

  @override
  String get returnErrTooMany => 'Up to 6 files.';

  @override
  String get returnErrTooLarge =>
      'A file is too large (photos up to 10 MB, videos up to 50 MB).';

  @override
  String get returnErrUnsupported => 'This file type is not supported.';

  @override
  String get returnStatusUnderReview => 'Under review';

  @override
  String get returnStatusOffered => 'Offer ready';

  @override
  String get returnStatusApproved => 'Approved';

  @override
  String get returnStatusAwaiting => 'Waiting for the item';

  @override
  String get returnStatusRefunded => 'Refunded';

  @override
  String get returnStatusResolved => 'Resolved';

  @override
  String get returnStatusRejected => 'Not accepted';

  @override
  String get accountGuestBody => 'Sign in to see your orders and returns.';

  @override
  String get accountSignIn => 'Sign in';

  @override
  String get accountOrders => 'Orders';

  @override
  String get accountReturns => 'Returns';

  @override
  String get accountCurrency => 'Currency';

  @override
  String get accountCurrencyAuto => 'Automatic';

  @override
  String get navShop => 'Shop';

  @override
  String get navOrders => 'Orders';

  @override
  String get allProducts => 'All products';

  @override
  String get apply => 'Apply';

  @override
  String get backToShop => 'Back to shop';

  @override
  String campaignSoon(int pct) {
    return 'Starts soon · up to $pct% off';
  }

  @override
  String campaignUpTo(int pct) {
    return 'Up to $pct% off · new deals every day';
  }

  @override
  String get cardDays => 'days';

  @override
  String get cardDelivery => 'Delivery';

  @override
  String get changeCountry => 'Change country';

  @override
  String get chipAll => 'All';

  @override
  String get clearSearch => 'Clear';

  @override
  String get collectionEnded => 'This collection has ended';

  @override
  String get collectionEndedBody => 'Browse everything else in the shop.';

  @override
  String countryChanged(String name) {
    return 'Delivery country: $name';
  }

  @override
  String get countryConfirm => 'Confirm delivery country';

  @override
  String get countryFoot => 'You can change your country at any time.';

  @override
  String get countryNoMatch => 'No country matches your search.';

  @override
  String get countrySearch => 'Search countries';

  @override
  String get countrySub => 'We’ll show products that ship to your country.';

  @override
  String get countrySuggested => 'Suggested';

  @override
  String get countryTitle => 'Where should we deliver your order?';

  @override
  String get dealLabel => 'Deal';

  @override
  String get dealsDaily => 'New deals every day at midnight';

  @override
  String get dealsFailed => 'Deals could not load';

  @override
  String get deliverTo => 'Deliver to';

  @override
  String get deliveryCountry => 'Delivery country';

  @override
  String get departmentFast => 'Fast delivery in Europe & UK';

  @override
  String get departmentLine =>
      'Popular products shipped fast from European and UK warehouses.';

  @override
  String get endsIn => 'Ends in';

  @override
  String get loadingMore => 'Loading more products…';

  @override
  String maxPrice(String symbol) {
    return 'Max $symbol';
  }

  @override
  String minPrice(String symbol) {
    return 'Min $symbol';
  }

  @override
  String get newProductsSoon => 'New products are on the way';

  @override
  String get newProductsSoonBody =>
      'Sellers are adding their first items. Check back soon.';

  @override
  String get noDeals => 'No deals right now';

  @override
  String get noProductsCountry => 'No products currently ship to this country.';

  @override
  String get noProductsMatch => 'No products match';

  @override
  String get noProductsMatchBody => 'Try a different word or price range.';

  @override
  String get noShops => 'No shops yet';

  @override
  String get noShopsBody => 'Sellers are setting up. Check back soon.';

  @override
  String get priceCalculatingShipping => 'Calculating shipping…';

  @override
  String get priceInclShipping => 'Incl. shipping';

  @override
  String get pricePlusShipping => '+ shipping';

  @override
  String get priceProductOnly => 'Product price · shipping excluded';

  @override
  String productCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count products',
      one: '1 product',
    );
    return '$_temp0';
  }

  @override
  String get productsLoadFailed => 'Products could not load';

  @override
  String get productsTitle => 'Products';

  @override
  String get productsWord => 'products';

  @override
  String get regionAmericas => 'North America';

  @override
  String get regionEurope => 'Europe';

  @override
  String get regionOceania => 'Oceania';

  @override
  String get regionOther => 'More countries';

  @override
  String resultsFor(String query) {
    return 'Results for “$query”';
  }

  @override
  String get returnPolicy => 'Return policy';

  @override
  String get searchAction => 'Search';

  @override
  String get seeAll => 'See all';

  @override
  String get sellerCenter => 'Seller Center';

  @override
  String get share => 'Share';

  @override
  String get shipsFromEurope => 'Ships from Europe';

  @override
  String get shipsFromUk => 'Ships from the UK';

  @override
  String get shopByDepartment => 'Shop by department';

  @override
  String get shopTheSale => 'Shop the sale';

  @override
  String get shopsIntro =>
      'Independent Kinan sellers. Mix products from any of them in one cart.';

  @override
  String get shopsTitle => 'Shops';

  @override
  String get sortLabel => 'Sort';

  @override
  String get sortNewest => 'Newest';

  @override
  String get sortPriceAsc => 'Price: low to high';

  @override
  String get sortPriceDesc => 'Price: high to low';

  @override
  String get themeDark => 'Dark mode';

  @override
  String get themeLight => 'Light mode';

  @override
  String get todaysDeals => 'Today’s deals';

  @override
  String get savedAdded => 'Saved — we’ll tell you if the price drops';

  @override
  String get savedRemoved => 'Removed from saved items';

  @override
  String get priceIncludingShipping => 'including shipping';

  @override
  String get priceShippingIncluded => 'shipping included';

  @override
  String pieces(int count) {
    return '$count pcs';
  }

  @override
  String onlyLeft(int count) {
    return 'Only $count left';
  }

  @override
  String get inStock => 'In stock';

  @override
  String photoN(int n) {
    return 'Photo $n';
  }

  @override
  String get soldBy => 'Sold by';

  @override
  String get todaysDealEndsIn => 'Today’s deal · ends in';

  @override
  String get optionLabel => 'Option';

  @override
  String get buyNow => 'Buy now';

  @override
  String get saveLabel => 'Save';

  @override
  String get savedLabel => 'Saved';

  @override
  String get defaultReturnPolicy =>
      'Returns are accepted only for items that arrive damaged or different from the listing. Contact Kinan support within 7 days of delivery with photos.';

  @override
  String get aboutProduct => 'About this product';

  @override
  String get arrives => 'Arrives';

  @override
  String get shippingLabel => 'Shipping:';

  @override
  String get shippingPriced => 'priced for your address · tracking included';

  @override
  String get deliveryLabel => 'Delivery';

  @override
  String daysRange(String range) {
    return '$range days';
  }

  @override
  String get trackingLabel => 'Tracking';

  @override
  String get trackingIncluded => 'Included';

  @override
  String get preparingOrder => 'Preparing your order';

  @override
  String get shippingDirectNote =>
      'This item is sent in its own parcel, so it may arrive separately from your other items.';

  @override
  String get shippingHubNote =>
      'Every item is checked before it ships to you. You get a tracking number as soon as your parcel leaves.';

  @override
  String get reviewsTitle => 'Reviews';

  @override
  String get verifiedPurchase => 'Verified purchase';

  @override
  String get similarProducts => 'Similar products';

  @override
  String landedItemShipping(String item, String fee) {
    return 'Item $item + shipping $fee';
  }

  @override
  String get arrivesInAbout => 'arrives in about';

  @override
  String get shippingIncludedTitle => 'Shipping included';

  @override
  String get dutiesMayApply =>
      'Import duties or VAT may be charged by your country’s customs on delivery.';

  @override
  String get taxesIncludedNote =>
      'Import duty and taxes for your country are included in this price — nothing more to pay on delivery.';

  @override
  String get priceIncludes => 'Price includes';

  @override
  String get importDuty => 'import duty';

  @override
  String get customsHandlingFee => 'customs handling fee';

  @override
  String get vatTax => 'VAT / tax';

  @override
  String get nothingMoreOnDelivery => 'nothing more to pay on delivery.';

  @override
  String get chargesIncludedNote =>
      'Shipping and approved import charges are included in this price.';

  @override
  String euImportDutyNote(String fee) {
    return 'Delivery includes the EU import duty ($fee) — nothing more to pay on delivery.';
  }

  @override
  String get mayArriveAfterChristmas => 'May arrive after Christmas';

  @override
  String get arrivesBeforeChristmas => 'Arrives before Christmas';

  @override
  String get orderBy => 'order by';

  @override
  String cartItems(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count items',
      one: '1 item',
    );
    return '$_temp0';
  }

  @override
  String cartShippingTo(String country) {
    return 'Shipping to $country';
  }

  @override
  String get cartShippingLabel => 'Shipping';

  @override
  String get cartAtCheckout => 'At checkout';

  @override
  String get cartTotal => 'Total';

  @override
  String get cartPlusShipping => '+ shipping';

  @override
  String get cartShippingIncluded => 'Included';

  @override
  String get cartDeliveryEstimates => 'Delivery estimates';

  @override
  String get cartWarehouseDelivery => 'Warehouse delivery';

  @override
  String get cartDirectDelivery => 'Direct delivery';

  @override
  String get cartDeliveryUnknown => 'Delivery time unavailable';

  @override
  String get cartKeepShopping => 'Keep shopping';

  @override
  String get cartShipsSeparately => 'Ships separately';

  @override
  String get cartEmptyTitle => 'Your cart is empty';

  @override
  String get cartEmptyBody => 'Browse products now';

  @override
  String get cartBrowse => 'Browse products';

  @override
  String cartBlocked(String country) {
    return 'Some items can’t be delivered to $country. Remove them or change the country to check out.';
  }

  @override
  String get whyUnavailable => 'This product can’t be shipped to this country.';

  @override
  String get whyOverLimit =>
      'Delivery to this country takes longer than we allow.';

  @override
  String get whyPendingVerification =>
      'We’re still checking delivery to this country.';

  @override
  String get whyOutOfStock => 'This product is out of stock.';

  @override
  String get whyMarketNotOpen => 'We don’t sell to this country yet.';

  @override
  String get whyNotAvailable => 'This product is no longer available.';

  @override
  String get whyVariantNotFound => 'This option is no longer available.';

  @override
  String get signInToKinan => 'Sign in to Kinan';

  @override
  String get createKinanAccount => 'Create your Kinan account';

  @override
  String get signInTab => 'Sign in';

  @override
  String get createAccountTab => 'Create account';

  @override
  String get forgotPassword => 'Forgot your password?';

  @override
  String get registerAgree =>
      'At least 8 characters. By creating an account you agree to the';

  @override
  String get termsOfService => 'Terms of Service';

  @override
  String get andWord => 'and';

  @override
  String get privacyPolicy => 'Privacy Policy';

  @override
  String get fieldNameShort => 'Name';

  @override
  String get signedInToast => 'Signed in';

  @override
  String get welcomeToast => 'Welcome to Kinan';

  @override
  String get orWithEmail => 'or with email';

  @override
  String get acKinanCustomer => 'Kinan customer';

  @override
  String get acKinanId => 'Kinan ID';

  @override
  String get acKinanIdCopied => 'Kinan ID copied';

  @override
  String get acYourOrders => 'Your orders';

  @override
  String get acProfileSecurity => 'Profile and security';

  @override
  String get acYourName => 'Your name';

  @override
  String get acEmail => 'E-mail';

  @override
  String get acSaveName => 'Save name';

  @override
  String get acChangePassword => 'Change password';

  @override
  String get acCurrentPassword => 'Current password';

  @override
  String get acNewPassword => 'New password';

  @override
  String get acPasswordHint =>
      'At least 8 characters. You stay signed in here; other devices are signed out.';

  @override
  String get acPasswordChanged => 'Password changed';

  @override
  String get acDeleteMyAccount => 'Delete my account';

  @override
  String get acDeliveryAddresses => 'Delivery addresses';

  @override
  String get acAddressesIntro =>
      'Choose where your orders go. Prices with shipping follow the chosen address.';

  @override
  String get acShippingHere => 'Shipping here';

  @override
  String get acAddAddress => '+ Add an address';

  @override
  String get acNoAddress => 'No address yet.';

  @override
  String get acRemoveAddress => 'Remove this address?';

  @override
  String get acShipsHereToast => 'Orders will ship to this address';

  @override
  String get acEditAddress => 'Edit address';

  @override
  String get acSaveAddress => 'Save address';

  @override
  String get acAddressLabel => 'Name for this address (optional)';

  @override
  String get acAddressLabelHint => 'Home, Work…';

  @override
  String get acEdit => 'Edit';

  @override
  String get acLine1 => 'Street and number';

  @override
  String get acLine2 => 'Apartment, building (optional)';

  @override
  String get acState => 'State / province (optional)';

  @override
  String get acPostcode => 'Postcode';

  @override
  String get acSavedShops => 'Saved items and shops';

  @override
  String get acShops => 'Shops';

  @override
  String get acAllShops => 'All Kinan shops';

  @override
  String get acSavedItems => 'Saved items';

  @override
  String get acSavedItemsSub =>
      'We email you when a price drops or an item is back';

  @override
  String get acPreferences => 'Preferences';

  @override
  String get acLanguage => 'Language';

  @override
  String get acLanguageSub => 'The app and our emails use this language.';

  @override
  String get acCurrency => 'Currency';

  @override
  String get acCurrencySub => 'Prices are shown and charged in this currency.';

  @override
  String get acAuto => 'Auto';

  @override
  String get acHelp => 'Help and support';

  @override
  String get acTrackOrReturn => 'Track an order or ask for a return';

  @override
  String get acTrackOrReturnSub =>
      'Open the order, then Track parcel or Return';

  @override
  String get acEmailSupport => 'E-mail support';

  @override
  String get acLegal => 'Terms and privacy';

  @override
  String get acTermsSub => 'Orders, delivery, returns and refunds';

  @override
  String get acPrivacySub => 'What we keep about you and why';

  @override
  String get acLegalNotice => 'Legal notice';

  @override
  String get acLegalNoticeSub => 'Who runs Kinan';

  @override
  String get acWantToSell => 'Want to sell on Kinan?';

  @override
  String get acOpenSellerCenter => 'Open the Seller Center';

  @override
  String get acSaved => 'Saved';

  @override
  String get acNothingSaved => 'Nothing saved yet';

  @override
  String get acNothingSavedSub => 'Tap Save on any product to keep it here.';

  @override
  String get acSavedIntro =>
      'We email you when one of these gets cheaper or comes back in stock.';

  @override
  String acPriceDropped(String price) {
    return 'Price dropped from $price';
  }

  @override
  String get acCancel => 'Cancel';

  @override
  String get acBackToAccount => 'Account';

  @override
  String get ordYourOrders => 'Your orders';

  @override
  String get ordEmptyTitle => 'No orders yet';

  @override
  String get ordEmptyBody => 'When you place an order, you can follow it here.';

  @override
  String get ordStartShopping => 'Start shopping';

  @override
  String get ordAwaitingPayment => 'This order is waiting for payment.';

  @override
  String ordPlaced(String date) {
    return 'Placed $date';
  }

  @override
  String get ordDiscount => 'Discount';

  @override
  String get ordDeliveryAddress => 'Delivery address';

  @override
  String get ordCancel => 'Cancel order';

  @override
  String get ordCancelConfirm =>
      'Cancel this order? If you already paid, you will be refunded.';

  @override
  String get ordCancelled => 'Order cancelled';

  @override
  String get ordKeep => 'Keep order';

  @override
  String get journeyPaid => 'Order confirmed';

  @override
  String get journeyPrep => 'Preparing your order';

  @override
  String get journeyCheck => 'Quality check';

  @override
  String get journeyPacked => 'Checked and packed';

  @override
  String get journeySent => 'Dispatched — in transit to you';

  @override
  String get journeyDirect => 'On its way to you';

  @override
  String get parcelSeparate => 'Separate parcel';

  @override
  String get parcelDelivery => 'Delivery';

  @override
  String get parcelTrack => 'Track parcel';

  @override
  String get orderHeld => 'Stored in our warehouse';

  @override
  String get qcTitle => 'Photos from our warehouse';

  @override
  String get qcWait => 'Photo inspection requested';

  @override
  String get qcAccept => 'Looks good — ship it';

  @override
  String get qcProblem => 'Report a problem';

  @override
  String get deliveryIssue => 'Report a delivery problem';

  @override
  String get parcelLate => 'Parcel is late';

  @override
  String get parcelMissing => 'Marked delivered but not received';

  @override
  String get parcelDamage => 'Parcel arrived damaged';

  @override
  String get parcelOther => 'Other delivery problem';

  @override
  String get parcelAll => 'Entire order';

  @override
  String get orderChat => 'Messages';

  @override
  String get orderSupport => 'Kinan support';

  @override
  String get orderSend => 'Send';

  @override
  String get orderReview => 'Write a review';

  @override
  String get orderGallery => 'From gallery';

  @override
  String get orderInvoice => 'Invoice (PDF)';

  @override
  String get orderSent => 'Sent';

  @override
  String get checkoutRegion => 'State / province (optional)';

  @override
  String get checkoutCoupon => 'Coupon code (optional)';

  @override
  String get ordersSelect => 'Select';

  @override
  String get ordersAll => 'Select all';

  @override
  String get ordersHide => 'Delete';

  @override
  String get ordersConfirm =>
      'Delete the selected orders from your list? Your receipts and records are kept.';

  @override
  String get ordersHidden => 'Deleted from your list';

  @override
  String get ordersStored => 'Stored';

  @override
  String get offlineBanner => 'You\'re offline';

  @override
  String get guestTrack => 'Track order';

  @override
  String get guestRef => 'Order reference';

  @override
  String get guestInvalid => 'Enter both the order reference and your email.';

  @override
  String get guestNoParcel => 'No parcel has left yet.';

  @override
  String get guestHistory => 'Order history';

  @override
  String get photoSearch => 'Search by photo';

  @override
  String get assistantTitle => 'Shopping assistant';

  @override
  String get assistantIntro =>
      'Hi! Tell me what you are looking for, for example \"a gift for my mum under 30\", and I will find it in KINAN.';

  @override
  String get assistantHint => 'Type a message';

  @override
  String get assistantSend => 'Send';

  @override
  String get photoCamera => 'Take a photo';

  @override
  String get photoGallery => 'Choose from gallery';

  @override
  String get photoCameraUnavailable =>
      'The camera is not available on this device. Choose a photo from the gallery instead.';

  @override
  String get photoEmpty => 'No matching products';

  @override
  String get photoUnavailable => 'Price unavailable';

  @override
  String get photoDetails => 'View product';

  @override
  String get reqTitle => 'Request a product';

  @override
  String get reqLink => 'Product link';

  @override
  String get reqName => 'Product name (optional)';

  @override
  String get reqPrice => 'Price on the page (¥)';

  @override
  String get reqQty => 'Quantity';

  @override
  String get reqVariant => 'Size, colour or option';

  @override
  String get reqNotes => 'Notes for Kinan (optional)';

  @override
  String get reqList => 'Your requests';

  @override
  String get reqEmpty => 'No requests yet';

  @override
  String get reqWait => 'Waiting for Kinan’s price';

  @override
  String get reqReady => 'Price ready';

  @override
  String get reqListed => 'Now in the shop';

  @override
  String get reqDeclined => 'Not available';

  @override
  String get reqBuy => 'Buy now';

  @override
  String get recentLabel => 'Recent searches';

  @override
  String get pairLabel => 'Bought together';

  @override
  String get footerCatalog => 'Catalogue';

  @override
  String get footerAbout => 'About Kinan';

  @override
  String get footerSeller => 'Seller Terms';

  @override
  String get pushChoice => 'Notifications';

  @override
  String get onboardingSkip => 'Skip';

  @override
  String get launchGoodMorning => 'Good morning';

  @override
  String get launchGoodAfternoon => 'Good afternoon';

  @override
  String get launchGoodEvening => 'Good evening';

  @override
  String get launchWait => 'One moment, the shop is getting ready';

  @override
  String get onboardingNext => 'Next';

  @override
  String get onboardingStart => 'Start shopping';

  @override
  String get onboardingDdpTitle => 'Duties included, where marked';

  @override
  String get onboardingDdpBody =>
      'Products marked DDP show the full price at checkout — duties and taxes included, no fees on delivery.';

  @override
  String get onboardingCartTitle => 'One cart, many shops';

  @override
  String get onboardingCartBody =>
      'Add products from different sellers and pay once. We group your delivery for you.';

  @override
  String get onboardingTrackTitle => 'Follow every step';

  @override
  String get onboardingTrackBody =>
      'Paid, preparing, shipped, delivered — you always know where your order is.';

  @override
  String onboardingProgress(int current, int total) {
    return 'Step $current of $total';
  }

  @override
  String get signInGuestTrack => 'Track an order without signing in';

  @override
  String get reportProduct => 'Report this product';

  @override
  String get aiConsentTitle => 'Before you use AI';

  @override
  String get aiConsentBody =>
      'To find products for you, Kinan sends what you type here and the photos you choose to AI services: OpenAI, Anthropic or Google. Do not include personal details. AI answers can be wrong.';

  @override
  String get aiConsentPrivacy => 'Read the privacy policy';

  @override
  String get aiConsentAgree => 'Agree and continue';

  @override
  String get aiNote =>
      'AI answers can be wrong. Messages go to OpenAI, Anthropic or Google.';

  @override
  String get weeklyOffers => 'Weekly offers in the app';

  @override
  String get qaTitle => 'Questions & answers';

  @override
  String get qaHint => 'Ask about size, material, delivery…';

  @override
  String get qaAsk => 'Ask';

  @override
  String get qaNote =>
      'Kinan’s assistant answers right away from the product details; if it cannot, Kinan answers soon.';

  @override
  String get qaByAssistant => 'Answered by Kinan’s assistant';

  @override
  String get qaByKinan => 'Answered by Kinan';

  @override
  String get qaWaiting => 'Waiting for an answer';

  @override
  String get qaTooShort => 'Write your question';

  @override
  String get emailCodeTitle => 'Confirm your email';

  @override
  String get emailCodeSentTo => 'We sent a code to';

  @override
  String get emailCodeHint =>
      'The code works for 10 minutes. If you do not see the email, look in your spam folder.';

  @override
  String get emailCodeAgain => 'Send a new code';

  @override
  String get emailCodeNew => 'We sent a new code';

  @override
  String get emailCodeOther => 'Use another email';

  @override
  String get storedNote =>
      'We keep it and ship it in one box with your other stored orders.';

  @override
  String get storedShip => 'Ship my stored orders now';

  @override
  String storedShipped(String count) {
    return 'Stored orders that will ship together: $count';
  }

  @override
  String get homeHeroTitle => 'All the shops in one cart';

  @override
  String get homeHeroBody =>
      'Order from different sellers and pay once. We bring your order together and you follow every step.';

  @override
  String get homeStart => 'Start shopping';

  @override
  String get homePriceTitle => 'See the shipping cost before you pay';

  @override
  String get homePriceBody =>
      'Products marked DDP include duties and taxes, with nothing to pay on delivery.';

  @override
  String get homeCartTitle => 'One cart for many shops';

  @override
  String get homeCartBody => 'Pay once, and we bring your parcels together.';

  @override
  String get homeTrackTitle => 'Follow every step';

  @override
  String get homeTrackBody => 'From payment to your door.';

  @override
  String get savedUndo => 'Undo';

  @override
  String get savedPriceDropped => 'Price dropped';

  @override
  String savedCheaperBy(String amount) {
    return 'Cheaper by $amount since you saved it';
  }

  @override
  String get savedEmailWhenBack => 'We email you when it is back';

  @override
  String get savedRemoveLabel => 'Remove from saved items';
}
