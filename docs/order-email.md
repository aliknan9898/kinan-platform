# Order confirmation email

The paid-order handler in `src/notify.js` already calls `sendOrderConfirmationEmail(order)`. It looks up the buyer by ID and uses the buyer's language. To select a language explicitly, pass `{ lang: 'ar' }` or `{ lang: 'en' }` as the second argument. Repeated calls share the same mail key for that order.

The shop desk uses hello@kinan.shop when kinan.shop is authenticated in Brevo and recorded as authenticated in KINAN. Otherwise the shared mailer uses its configured fallback sender. Verify hello@kinan.shop and set MAIL_FROM to that address if it should also be the fallback.

## Send one sample

Set BREVO_API_KEY in your local environment or untracked .env. Replace the example address with your inbox and run one command per message from the repository root.

```sh
node scripts/test-order-email.js you@example.com en
node scripts/test-order-email.js you@example.com ar
```

Each run uses hello@kinan.shop, a temporary local data directory and a fictional €45 order. The order link will not open a real purchase. No payment or order is created. The local temporary directory can contain the sample recipient and delivery log.

In Gmail, open **Show original** and check sender authentication and the HTML part for a single JSON-LD Order with the correct number, price and offers. Gmail controls card display. A successful Brevo response confirms API acceptance only. Review [Google's sender registration requirements](https://developers.google.com/gmail/markup/registering-with-google) before relying on cards for customers.
