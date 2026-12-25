# KINAN Shop review notes (draft)

KINAN is a marketplace for physical goods shipped to the buyer. Browse as a guest. Use the private review account supplied in the store console for order history, checkout and returns. Review credentials must stay out of source control.

* Open image search to take a photo or select an existing one. An order's return request also accepts photo or video evidence. The app asks for the camera, the microphone (video evidence only) and photos at the moment they are used. It never asks for the location: “Deliver to” is chosen from a list.
* AI: the shopping assistant and image search send messages and photos to OpenAI, Anthropic or Google. A notice names them and asks for consent before the first message or photo; without consent nothing is sent. Every assistant answer has a Report button (flag).
* User content: a product page has “Report this product” and every review has a Report button (flag). Reports work without an account and open a task for the KINAN team, due in 24 hours. Reviews are published only after KINAN approved them.
* Sign in: on iOS, Google and Facebook are shown only while Sign in with Apple is shown too. Email and password always work.
* Account deletion: Account → Delete account.
* Turn on order alerts from Account. Tapping an alert opens its order. Verified product links open the corresponding product in the existing app.
* Share a product with the system share sheet. Open an invoice from a paid order to share the PDF.
* At checkout, select a new card to open Stripe PaymentSheet. Apple Pay or Google Pay appears on eligible devices. Successful payment gives haptic feedback.
* Disconnect the network to see the localized offline screen. Reconnect for automatic recovery. The system may show a review request after the second distinct delivered order, at most once per 90 days.

Physical purchases use Stripe under App Review Guideline 3.1.3(e). There are no StoreKit or Play Billing purchases. The app sells nothing digital and offers no stored value (`tool/check_store_compliance.py`).

Before submission, check on the live server: checkout is open (`payments_paused` is false in `/api/config/public`), and `POST /api/reports` is released.
