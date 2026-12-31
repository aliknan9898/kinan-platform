// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'seller_localizations.dart';

// ignore_for_file: type=lint

/// The translations for English (`en`).
class SellerLocalizationsEn extends SellerLocalizations {
  SellerLocalizationsEn([String locale = 'en']) : super(locale);

  @override
  String get configError => 'This build has an invalid configuration. Contact support.';

  @override
  String get parcelTitle => 'Parcel';

  @override
  String get deadlineTitle => 'Payment deadline';

  @override
  String get trackingCollectedByCarrier => 'Collected by carrier';

  @override
  String get trackingDepartedFromOrigin => 'Departed from origin';

  @override
  String get trackingArrivedAtDestination => 'Arrived at destination';

  @override
  String get trackingOutForDelivery => 'Out for delivery';

  @override
  String get trackingReadyForPickup => 'Ready for pickup';

  @override
  String get trackingDeliveryAttemptUnsuccessful => 'Delivery attempt unsuccessful';

  @override
  String get trackingReturningToSender => 'Returning to sender';

  @override
  String get trackingShipmentUpdate => 'Shipment update';

  @override
  String get shopActive => 'active';

  @override
  String get shopPaused => 'paused';

  @override
  String get shopPending => 'pending';

  @override
  String get shopSuspended => 'suspended';

  @override
  String get supplierIssue => 'Kinan is sorting out a supplier issue with this order — nothing to do on your side';

  @override
  String get hideSelected => 'Remove the selected orders from your list? Kinan keeps the records.';

  @override
  String get pickPage => 'Select page';

  @override
  String get bulkWarning =>
      'Remove selected products? Buyers will no longer see them. Past orders are unaffected. Linked eBay listings may also end.';

  @override
  String get supplierNotice => 'Connect your supplier account';

  @override
  String get supplierRenew => 'Renew your supplier connection';

  @override
  String get ebayNotice => 'Sell on eBay';

  @override
  String get websiteOnlyNotice => 'Managed on the Seller Center website.';

  @override
  String get historySales => 'Sales';

  @override
  String get historyFee => 'Kinan commission';

  @override
  String get historyRefund => 'Refund';

  @override
  String get historyNet => 'You earn';

  @override
  String get historyEmpty => 'No earnings yet.';

  @override
  String get appTitle => 'Kinan Seller';

  @override
  String get brandSeller => 'Seller';

  @override
  String get navDashboard => 'Dashboard';

  @override
  String get navHome => 'Home';

  @override
  String get navProducts => 'Products';

  @override
  String get navAdd => 'Add';

  @override
  String get navOrders => 'Orders';

  @override
  String get navEarnings => 'Earnings';

  @override
  String get navAccount => 'Account';

  @override
  String get signInTitle => 'Sign in to sell on Kinan';

  @override
  String get signInHint => 'Already shopping on Kinan? You can use the same email or Gmail — your shop is a separate account.';

  @override
  String get email => 'Email';

  @override
  String get password => 'Password';

  @override
  String get signIn => 'Sign in';

  @override
  String get forgotPassword => 'Forgot your password?';

  @override
  String get openShop => 'Open a shop';

  @override
  String get openShopHint => 'New shops are opened on the website: Kinan checks every new seller before they can publish.';

  @override
  String get notSeller => 'This is not a seller account. Customers shop at the Kinan store.';

  @override
  String get goToStore => 'Go to the Kinan store';

  @override
  String get npTitle => 'Choose your own password';

  @override
  String get npBody => 'You signed in with a temporary password. Choose a new one (at least 10 characters) to open your shop.';

  @override
  String get npCurrent => 'Temporary password';

  @override
  String get npNew => 'New password';

  @override
  String get npAgain => 'New password again';

  @override
  String get npMismatch => 'The two new passwords are not the same';

  @override
  String get npShort => 'At least 10 characters';

  @override
  String get npSave => 'Save and continue';

  @override
  String get npSaved => 'Password saved';

  @override
  String get termsTitle => 'Please accept the Seller Terms';

  @override
  String termsBody(String version) {
    return 'To keep selling on Kinan, read and accept the current Seller Terms (version $version). They explain what you may sell, how orders, commission and payouts work, and your rights.';
  }

  @override
  String get termsCheck =>
      'I have read and accept the Seller Terms and the Privacy Policy, and I confirm that I will only sell legal, safe and genuine products.';

  @override
  String get termsRead => 'Read the Seller Terms';

  @override
  String get privacyRead => 'Read the Privacy Policy';

  @override
  String get termsAccept => 'Accept and continue';

  @override
  String get termsTick => 'Please tick the box to accept the Seller Terms';

  @override
  String get verifyReviewTitle => 'Your application is being reviewed';

  @override
  String get verifyReviewBody =>
      'Kinan checks your details and documents, usually within 1–2 working days. We will email you and you can start adding products as soon as your shop is approved.';

  @override
  String get verifyTitle => 'Confirm who you are';

  @override
  String get verifyBody =>
      'To keep Kinan safe for customers, every seller confirms who they are before opening a shop. It takes about 3 minutes.';

  @override
  String get verifyRejected => 'Please correct your application';

  @override
  String get verifyOnWeb => 'Verify on the website';

  @override
  String get checkAgain => 'Check again';

  @override
  String get bannerPaused => 'Your shop is paused';

  @override
  String get bannerPausedBody =>
      'Kinan has switched your shop off for now: your products are hidden from buyers. Your orders and earnings are safe. Contact Kinan support to switch it back on.';

  @override
  String get bannerSuspended => 'Your shop is suspended';

  @override
  String get bannerSuspendedBody => 'Your products are hidden from buyers. Contact Kinan support for details.';

  @override
  String hello(String name) {
    return 'Hello, $name';
  }

  @override
  String get helloSub => 'Here’s what needs your attention today.';

  @override
  String get kpiLive => 'Live products';

  @override
  String get kpiReview => 'In review';

  @override
  String get kpiChanges => 'Needs changes';

  @override
  String get kpiOrders => 'Orders';

  @override
  String get kpiAvailable => 'Available to pay out';

  @override
  String get kpiOnTheWay => 'On the way';

  @override
  String get attention => 'Needs attention';

  @override
  String attnOpen(int count) {
    return '$count open';
  }

  @override
  String get attnNone => 'Nothing needs you right now.';

  @override
  String get attnPay => 'Orders waiting for your supplier payment';

  @override
  String get attnProblems => 'Orders with a purchase problem';

  @override
  String get attnRejected => 'Products that need changes';

  @override
  String get attnUnavailable => 'Products unavailable at the supplier';

  @override
  String get attnSync => 'Products whose last price or stock update failed';

  @override
  String get attnPreparing => 'Orders being prepared';

  @override
  String get attnReview => 'Products in review';

  @override
  String attnMoney(String amount) {
    return 'Money ready to withdraw: $amount';
  }

  @override
  String get withdraw => 'Withdraw';

  @override
  String get recentOrders => 'Recent orders';

  @override
  String get seeAll => 'See all';

  @override
  String get noOrdersYet => 'No orders yet. Once buyers order your products, they appear here.';

  @override
  String get productsTitle => 'Products';

  @override
  String get fAll => 'All';

  @override
  String get fLive => 'Live';

  @override
  String get fReview => 'In review';

  @override
  String get fChanges => 'Needs changes';

  @override
  String get fPaused => 'Paused';

  @override
  String get stUnavailable => 'Unavailable from supplier';

  @override
  String options(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count options', one: '1 option');
    return '$_temp0';
  }

  @override
  String kinanNote(String note) {
    return 'Kinan’s note: $note';
  }

  @override
  String get pause => 'Pause';

  @override
  String get goLive => 'Go live';

  @override
  String get removeProduct => 'Remove from shop';

  @override
  String get productLive => 'Product is live';

  @override
  String get productPaused => 'Product paused';

  @override
  String get removeConfirm => 'Remove this product from your shop? Buyers won’t see it any more; past orders are not affected.';

  @override
  String get removed => 'Product removed';

  @override
  String get cancel => 'Cancel';

  @override
  String get kinanCatalogue => 'Kinan catalogue · Kinan ships it';

  @override
  String get productsEmpty => 'No products yet';

  @override
  String get productsEmptyFiltered => 'Nothing in this list';

  @override
  String get productsReviewNote =>
      'New products and changes to titles, descriptions or photos are reviewed by Kinan before buyers see them. Price changes go live right away.';

  @override
  String get previous => 'Previous';

  @override
  String get next => 'Next';

  @override
  String pageOf(int page, int pages) {
    return 'Page $page / $pages';
  }

  @override
  String get ordersTitle => 'Orders';

  @override
  String get ordersPrivacy => 'Buyer names and addresses stay private. Kinan takes care of delivery to the buyer.';

  @override
  String get ordersEmpty => 'No orders yet';

  @override
  String get ordersEmptyBody => 'Paid orders for your products appear here.';

  @override
  String get noOpenOrders => 'No open orders';

  @override
  String get cancelledOrders => 'Cancelled orders';

  @override
  String supplierStatus(String status) {
    return 'Supplier: $status';
  }

  @override
  String items(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count items', one: '1 item');
    return '$_temp0';
  }

  @override
  String get earningsTitle => 'Earnings';

  @override
  String get eOnTheWay => 'On the way (order not delivered yet)';

  @override
  String get eAvailable => 'Available to withdraw';

  @override
  String get eInProgress => 'Withdrawal in progress';

  @override
  String get eWithdrawn => 'Withdrawn';

  @override
  String get flowOnTheWay => 'On the way';

  @override
  String get flowOnTheWayBody => 'Order paid, not delivered yet';

  @override
  String get flowAvailable => 'Available';

  @override
  String get flowAvailableBody => 'Delivered and the return window has ended';

  @override
  String get flowInProgress => 'Withdrawal in progress';

  @override
  String get flowInProgressBody => 'You asked for a payout; Kinan sends it';

  @override
  String get flowWithdrawn => 'Withdrawn';

  @override
  String get flowWithdrawnBody => 'Sent to your payout account';

  @override
  String get payoutsTitle => 'Payouts';

  @override
  String get psRequested => 'Requested';

  @override
  String get psProcessing => 'Sending';

  @override
  String get psPaid => 'Sent';

  @override
  String get psDeclined => 'Declined';

  @override
  String get entriesTitle => 'Recent earnings';

  @override
  String get esPending => 'On the way';

  @override
  String get esPayable => 'Available';

  @override
  String get esPaid => 'Paid out';

  @override
  String get payoutsOnWeb => 'Payout accounts and withdrawals are managed in the Seller Center on the website.';

  @override
  String get openPayouts => 'Open payouts on the website';

  @override
  String get accountTitle => 'Account';

  @override
  String get language => 'Language';

  @override
  String get theme => 'Theme';

  @override
  String get themeSystem => 'System';

  @override
  String get themeLight => 'Light';

  @override
  String get themeDark => 'Dark';

  @override
  String get openSellerCenter => 'Open Seller Center on the website';

  @override
  String get sellerTerms => 'Seller Terms';

  @override
  String get privacy => 'Privacy Policy';

  @override
  String get signOut => 'Sign out';

  @override
  String get retry => 'Try again';

  @override
  String get shopSettings => 'Shop settings';

  @override
  String get shopName => 'Shop name';

  @override
  String get shopNameRequired => 'Enter your shop name';

  @override
  String get shopDescription => 'Shop description';

  @override
  String get shopDescriptionHint => 'What you sell and why customers will love it';

  @override
  String get returnPolicy => 'Return policy';

  @override
  String get returnPolicyNote => 'Shown on your shop page and on every product. Keep it clear — international returns are expensive.';

  @override
  String get defaultMarkup => 'Default markup on supplier cost (%)';

  @override
  String get markupInvalid => 'Enter a markup from 0 to 500';

  @override
  String get save => 'Save';

  @override
  String get settingsSaved => 'Settings saved';

  @override
  String commissionLine(String profit, String price, String status) {
    return 'Commission: $profit% of profit ($price% of the price on products you ship yourself) · Status: $status';
  }

  @override
  String get shopMediaOnWeb => 'The logo, cover and shop sections are edited in the Seller Center on the website.';

  @override
  String get yourShopInKinan => 'Your shop in Kinan Shop';

  @override
  String get yourShopInKinanBody => 'See your store the way customers do.';

  @override
  String get viewShop => 'View shop';

  @override
  String get displayPrefs => 'Display preferences';

  @override
  String get statsTitle => 'Last 30 days';

  @override
  String statsLine(int views, int orders, String revenue) {
    return '$views views · $orders orders · $revenue';
  }

  @override
  String get statProduct => 'Product';

  @override
  String get statViews => 'Views';

  @override
  String get statOrders => 'Orders';

  @override
  String get statConversion => 'Conversion';

  @override
  String get statsEmpty => 'Views of your products will appear here.';

  @override
  String get statsChartLabel => 'Views per day';

  @override
  String get removeFromList => 'Remove from my list';

  @override
  String get removedFromList => 'Removed from your list';

  @override
  String get removeAllCancelled => 'Remove all cancelled from my list';

  @override
  String get removeAllCancelledConfirm =>
      'Remove all cancelled orders from your list? Kinan keeps its records; they just stop showing here.';

  @override
  String removedCount(int count) {
    return '$count removed from your list';
  }

  @override
  String get statementTitle => 'Account statement';

  @override
  String get statementBody => 'A PDF of your sales, Kinan commission, refunds and withdrawals for a period, with your balance.';

  @override
  String get periodThisMonth => 'This month';

  @override
  String get periodLastMonth => 'Last month';

  @override
  String get periodLast3Months => 'Last 3 months';

  @override
  String get periodThisYear => 'This year';

  @override
  String get dateFrom => 'From';

  @override
  String get dateTo => 'To';

  @override
  String get downloadPdf => 'Download PDF';

  @override
  String get statementFailed => 'Could not make the statement';

  @override
  String get statementDates => 'The start date is after the end date';

  @override
  String get messages => 'Messages';

  @override
  String get send => 'Send';

  @override
  String get you => 'You';

  @override
  String get writeToCustomer => 'Write to the customer';

  @override
  String get noOrderMessages => 'No messages yet. Customers can write to you about this order.';

  @override
  String get editPrices => 'Edit prices';

  @override
  String get changePrice => 'Change price';

  @override
  String get prices => 'Prices';

  @override
  String get markup => 'Markup';

  @override
  String get applyToAll => 'Apply to all';

  @override
  String get supplierCost => 'Supplier cost';

  @override
  String get kinanPrice => 'Kinan price';

  @override
  String get stock => 'Stock';

  @override
  String get standardOption => 'Standard';

  @override
  String yourPrice(String currency) {
    return 'Your price ($currency)';
  }

  @override
  String marginNote(String pct, String rate, String currency) {
    return 'Margin is before Kinan’s commission ($pct% of the profit). Cost uses ¥$rate = 1 $currency.';
  }

  @override
  String get everyOptionNeedsPrice => 'Every option needs a price.';

  @override
  String priceAboveKinan(String price) {
    return 'The price must be higher than the Kinan price ($price)';
  }

  @override
  String get saveChanges => 'Save changes';

  @override
  String get pricesUpdated => 'Prices updated';

  @override
  String get pricesGoLive =>
      'Price changes go live right away. Changing the title, description or photos sends the product back to review.';

  @override
  String get refreshCostStock => 'Refresh cost and stock';

  @override
  String get costStockUpdated => 'Cost and stock updated';

  @override
  String get editDetailsOnWeb => 'Edit title, description and photos on the website';

  @override
  String get kinanCatalogTitle => 'Kinan catalogue';

  @override
  String catalogIntro(int count) {
    return '$count products ready to sell. You pay the Kinan price only when a customer buys; your profit is your price − the Kinan price − Kinan’s commission. Delivery is added at checkout.';
  }

  @override
  String get searchProducts => 'Search products';

  @override
  String get search => 'Search';

  @override
  String get allDepartments => 'All departments';

  @override
  String get nothingFound => 'Nothing found';

  @override
  String get catalogEmptyHint => 'Try another word or department.';

  @override
  String get priceFrom => '(from)';

  @override
  String deliveryDays(int days) {
    return 'delivery $days days';
  }

  @override
  String get inYourShop => 'In your shop';

  @override
  String get addToMyShop => 'Add to my shop';

  @override
  String get addedToShop => 'Added to your shop — it is live';

  @override
  String get otherStoresSelling => 'Other stores selling this product';

  @override
  String get youCanStillAdd => 'You can still add it and set your own price.';

  @override
  String get yourProfit => 'Your profit*';

  @override
  String profitNote(String pct) {
    return '*Before Kinan’s commission: $pct% of this profit.';
  }

  @override
  String deliveryToCustomer(int days) {
    return 'Delivery to the customer: about $days days.';
  }

  @override
  String get addManually => 'Add a product manually';

  @override
  String get editProduct => 'Edit product';

  @override
  String get shopNotActiveForProducts => 'Your shop must be approved before adding products.';

  @override
  String get photoLinkHttps => 'Photo links must start with https://';

  @override
  String get upToSixPhotos => 'Up to 6 photos';

  @override
  String get enterTitle => 'Enter a product title';

  @override
  String get addOnePhoto => 'Add at least one photo';

  @override
  String get chooseCategory => 'Choose a category';

  @override
  String get invalidWeight => 'Invalid weight';

  @override
  String enterPriceFor(String name) {
    return 'Enter a price for $name';
  }

  @override
  String optionNumber(int n) {
    return 'option $n';
  }

  @override
  String get nameEveryOption => 'Give every option a name (e.g. size or colour)';

  @override
  String get invalidStock => 'Invalid stock';

  @override
  String get invalidCost => 'Invalid cost';

  @override
  String get sentForReview => 'Sent to Kinan for review';

  @override
  String get saved => 'Saved';

  @override
  String aliexpressShipsDirect(String days, String currency) {
    return 'Ships straight from AliExpress to the customer (about $days days). Cost is in $currency.';
  }

  @override
  String get taobaoShipsWarehouse =>
      'Ships to Kinan’s China warehouse, is checked, then sent to the customer with their other items. Cost is in CNY (¥).';

  @override
  String get whereFrom => 'Where does it come from?';

  @override
  String get taobao => 'Taobao';

  @override
  String get supplierPlatform => 'Supplier platform';

  @override
  String get aliexpress => 'AliExpress';

  @override
  String get aliexpressLink => 'AliExpress link';

  @override
  String get taobaoLink => 'Taobao / Tmall link';

  @override
  String get supplierLink => 'Supplier link';

  @override
  String get pasteProductLink => 'Paste the product link or share text';

  @override
  String get onlyKinanSeesLink => 'Only Kinan sees this — we use it to buy the item when it sells.';

  @override
  String get titleForCustomers => 'Title (shown to customers)';

  @override
  String get photos => 'Photos';

  @override
  String get photosHint => 'Up to 6. Use your own photos or ones you have the right to use.';

  @override
  String get noPhotosYet => 'No photos yet';

  @override
  String get removePhoto => 'Remove photo';

  @override
  String get photoLinkHint => 'https://… photo link';

  @override
  String get addPhotoLink => 'Add photo';

  @override
  String get photoRights => 'Add a photo link (https). Adding photos from the phone is on the website for now.';

  @override
  String get optionsAndPrices => 'Options and prices';

  @override
  String get optionsHint => 'One row per size or colour. Your cost is optional and private — it helps Kinan check your margin.';

  @override
  String get addOption => '+ Add option';

  @override
  String get category => 'Category';

  @override
  String get choose => 'Choose…';

  @override
  String get weightPerItem => 'Weight per item (kg)';

  @override
  String get weightHint => 'Used to price shipping. Leave empty to use 0.5 kg.';

  @override
  String get description => 'Description';

  @override
  String get searchKeywords => 'Search keywords';

  @override
  String get keywordsHint => 'Separate with commas. Customers who search these words find your product.';

  @override
  String get arabicTitleDescription => 'Arabic title and description (optional)';

  @override
  String get arabicHint =>
      'Leave empty and Kinan translates your product into Arabic automatically. Write it yourself for the best result.';

  @override
  String get arabicTitle => 'Arabic title';

  @override
  String get arabicDescription => 'Arabic description';

  @override
  String get submitForReview => 'Submit for review';

  @override
  String get kinanReviewsNew => 'Kinan reviews new products before customers see them.';

  @override
  String get cost => 'Cost';

  @override
  String get option => 'Option';

  @override
  String get optional => '(optional)';

  @override
  String get optionHint => 'e.g. Black / XL';

  @override
  String get removeOption => 'Remove option';

  @override
  String get price => 'Price';

  @override
  String get optShort => 'opt.';

  @override
  String get editDetails => 'Edit title, description and photos';

  @override
  String get slAwaitingPayment => 'Awaiting payment';

  @override
  String get slPaid => 'Paid';

  @override
  String get slPreparingYourOrder => 'Preparing your order';

  @override
  String get slQualityCheck => 'Quality check';

  @override
  String get slReadyToShip => 'Ready to ship';

  @override
  String get slShipped => 'Shipped';

  @override
  String get slDelivered => 'Delivered';

  @override
  String get slCancelled => 'Cancelled';

  @override
  String get slRefunded => 'Refunded';

  @override
  String get slNeedsAttention => 'Needs attention';

  @override
  String get slKinanIsOrderingIt => 'Kinan is ordering it';

  @override
  String get slOrderedByKinan => 'Ordered by Kinan';

  @override
  String get slBeingPrepared => 'Being prepared';

  @override
  String get slShippedToTheCustomer => 'Shipped to the customer';

  @override
  String get slKinanIsReplacingTheSupplierOrder => 'Kinan is replacing the supplier order';

  @override
  String get slToBuyManuallyFromTheSupplier => 'To buy manually from the supplier';

  @override
  String get slBoughtWaitingForSupplierShipment => 'Bought — waiting for supplier shipment';

  @override
  String get slSubmitting => 'Submitting';

  @override
  String get slBeingCreated => 'Being created';

  @override
  String get slAwaitingSellerPayment => 'Awaiting seller payment';

  @override
  String get slPaidAwaitingSupplierShipment => 'Paid, awaiting supplier shipment';

  @override
  String get slShippedToWarehouse => 'Shipped to warehouse';

  @override
  String get slClosed => 'Closed';

  @override
  String get slCreationFailed => 'Creation failed';

  @override
  String get slToOrderOnAliexpress => 'To order on AliExpress';

  @override
  String get slOrderedPayItOnAliexpress => 'Ordered — pay it on AliExpress';

  @override
  String get slPaidAliexpressPreparing => 'Paid — AliExpress preparing';

  @override
  String get slCancelledOnAliexpress => 'Cancelled on AliExpress';

  @override
  String get slToOrderOnCj => 'To order on CJ';

  @override
  String get slCreatedOnCjWaitingForPayment => 'Created on CJ — waiting for payment';

  @override
  String get slPaidCjIsPreparingIt => 'Paid — CJ is preparing it';

  @override
  String get slCancelledOnCj => 'Cancelled on CJ';

  @override
  String get slToOrderOnBanggood => 'To order on Banggood';

  @override
  String get slCreatedOnBanggoodPayItOnBanggoodComApiorderlist => 'Created on Banggood — pay it on banggood.com → ApiOrderList';

  @override
  String get slPaidBanggoodIsPreparingIt => 'Paid — Banggood is preparing it';

  @override
  String get slCancelledOnBanggood => 'Cancelled on Banggood';

  @override
  String get slKinanIsHandlingIt => 'Kinan is handling it';

  @override
  String get addProduct => 'Add product';

  @override
  String orderCost(String cost) {
    return 'cost ¥$cost';
  }

  @override
  String get openKinanShop => 'Kinan Shop';

  @override
  String get continueWithGoogle => 'Continue with Google';

  @override
  String get googleWaiting => 'Finish signing in with Google in the browser. You will come back here by yourself.';

  @override
  String get orEmail => 'Or with email and password';

  @override
  String get googleExpired => 'Sign-in link expired. Please try again.';

  @override
  String get googleNoSeller => 'This Google account has no seller account yet. Open a shop on the website first.';

  @override
  String kinanCommissionLine(String pct, String amount) {
    return 'Kinan commission ($pct%): $amount';
  }

  @override
  String get netProfitLabel => 'Your net profit per sale (estimate)';

  @override
  String get navMore => 'More';

  @override
  String get orderPrivacyNote =>
      'Warehouse address only — the buyer’s name and address are never shared with you. Supplier parcels go to Kinan’s warehouse.';

  @override
  String get addFromLink => 'Add from a product link';

  @override
  String get productLink => 'Product link';

  @override
  String get linkSuppliers => 'Kinan, Taobao, Tmall, AliExpress, CJdropshipping, Banggood or another shop’s page.';

  @override
  String get getProductDetails => 'Get product details';

  @override
  String get pasteValidLink => 'Paste a valid product link.';

  @override
  String get pasteKinanProductPage => 'Paste the link of a product page on kinan.shop.';

  @override
  String get kinanNotForResale => 'This Kinan product is not available for resale.';

  @override
  String get supplierImportOff => 'Supplier import is disabled for this account.';

  @override
  String get supplierUnavailable => 'Supplier connection is unavailable.';

  @override
  String get alreadyHaveProduct => 'You already have this product — opening it';

  @override
  String get sourcePrice => 'Source price';

  @override
  String get continueManually => 'Continue to manual review';

  @override
  String get searchToAdd => 'Or search for products to add';

  @override
  String get searchToAddHint => 'Keywords, e.g. desk lamp';

  @override
  String get editBeforePublishing => 'Edit before publishing';

  @override
  String shipsFromWarehouse(String name) {
    return 'Ships from the $name warehouse';
  }

  @override
  String get clearTitleHint => 'Write a clear English title. Supplier titles are often in Chinese and full of keywords.';

  @override
  String get noSupplierPhotos =>
      'This item comes from the supplier’s general catalog, so its original photos can’t be used. Add your own photos — buyers won’t see the product without them.';

  @override
  String get ownPhotoLinks => 'Your own photos (one https link per line, shown first)';

  @override
  String get ownPhotosConfirm => 'I own these photos or have permission to use them.';

  @override
  String get confirmPhotoRights => 'Confirm that you own the photos, or remove them.';

  @override
  String get addOwnPhoto => 'Add at least one photo of your own for this product.';

  @override
  String get marginLabel => 'Margin';

  @override
  String get uploadSpreadsheet => 'Upload a spreadsheet';

  @override
  String get csvIntro => 'Many products at once from Excel or Google Sheets (saved as CSV).';

  @override
  String get csvColumns =>
      'Columns: title, price, stock, option, cost_cny, category, weight_kg, source_link, image_urls, description. Rows with the same title become one product with options. Leave the price empty to use your markup on cost_cny.';

  @override
  String get csvTemplate => 'Download template';

  @override
  String get csvChoose => 'Choose CSV file';

  @override
  String get csvNoRows => 'No rows found. Check that the first line has the column names.';

  @override
  String csvTooMany(String max) {
    return 'Up to $max rows at a time. Split the file and upload the parts one by one.';
  }

  @override
  String get csvNotText => 'This file can’t be read. Save the sheet as CSV (UTF-8), up to 2 MB, and choose it again.';

  @override
  String csvFound(String name, String rows, String products) {
    return '$name: rows: $rows, products: $products';
  }

  @override
  String get csvUnsure => 'No answer came back, so some products may have been added. Check your products before uploading the file again.';

  @override
  String csvCreated(String count) {
    return 'Products sent for review: $count';
  }

  @override
  String csvFailed(String count) {
    return 'Products with problems: $count';
  }

  @override
  String csvRow(String row, String title, String error) {
    return 'Row $row, $title: $error';
  }

  @override
  String get linkBandTitle => 'Add product';

  @override
  String get linkBandBody => 'Paste a link and Kinan fills in the photos and details for you.';
}
