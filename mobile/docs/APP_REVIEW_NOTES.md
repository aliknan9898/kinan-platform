# KINAN Shop review notes (draft)

KINAN is a marketplace for physical goods shipped to the buyer. Browse as a guest. Use the private review account supplied in the store console for order history, checkout and returns. Review credentials must stay out of source control.

* Open image search to take a photo or select an existing one. An order’s return request also accepts photo evidence. “Deliver to” can use the current location with permission.
* Turn on order alerts from Account. Tapping an alert opens its order. Verified product links open the corresponding product in the existing app.
* Share a product with the system share sheet. Open an invoice from a paid order to share the PDF.
* At checkout, select a new card to open Stripe PaymentSheet. Apple Pay or Google Pay appears on eligible devices. Successful payment gives haptic feedback.
* Disconnect the network to see the localized offline screen. Reconnect for automatic recovery. The system may show a review request after the second distinct delivered order, at most once per 90 days.

Physical purchases use Stripe under App Review Guideline 3.1.3(e). There are no StoreKit or Play Billing purchases. The storefront also supports emailed gift cards. Verify the review build’s configuration and describe it accurately before submission. Under 3.1.1, emailed cards may require separate review. Setting APP_GIFTCARDS_PURCHASE to 0 hides the in-app purchase form on the next public-config load. Redemption and balance remain available. This controls presentation only.
