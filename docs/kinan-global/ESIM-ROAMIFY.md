# KINAN eSIM with Roamify (affiliate)

Roamify sells, charges, delivers, supports and refunds. KINAN shows plans and sends the traveller to Roamify's own link.
Source: docs.getroamify.com, read on 2026-12-31. Nothing here has been tried with a KINAN account.

## Documented by Roamify

- Package list: `GET /api/esim/affiliate/packages` with a Bearer token, on `api-dev.getroamify.com` and `api.getroamify.com`.
- Standard commission is 10% of what the traveller pays after the discount; the rate of the account is on its dashboard.
- An order counts when the traveller opens the link and orders in that visit. The code alone earns nothing; own orders earn nothing.
- `referrer` must not be changed, so KINAN uses each link exactly as received.
- Affiliate order webhook, signed with `X-Roamify-Signature` (hex HMAC-SHA256 of the raw body), up to 3 retries, answer within 3 seconds.
- Payouts are the whole balance by bank transfer, usually in 5 to 7 business days.

## Not documented: ask Roamify before opening

| Question | What the code does until then |
|---|---|
| Currency of `price` in the package list | Shows "See the price at Roamify" instead of a price |
| Currency of `commission_amount` | Takes `order_currency` |
| Is commission taken back after a refund? | Counts a refunded order as zero |
| Does each status change send a new event? | Handles both cases |
| Sub-ID per click | None is sent; orders are **not** matched to clicks |
| Rate limits, countries where promotion is not allowed, advertising rules | One refresh per 12 hours; countries follow KINAN's own rules |
| Meaning of regional and global country lists | Those plans are left out |

## How commission is counted

- The amount is the one Roamify sends. KINAN calculates none.
- Completed: the entries of the order add up to that amount. Pending, failed or refunded: they add up to zero.
- A repeated event changes nothing. A late "pending" does not undo "completed", and "refunded" is final.
- Event, order and entry are saved in one transaction. After a crash the event was not saved, so Roamify's retry counts it once.
- An event with a changed currency or a missing field is not applied; it is listed under `events_to_check`.
- The report shows **expected** commission, not money received. Compare it with the Rewards page before each payout.
- After three failed deliveries Roamify stops: an outage of the site can lose an event, so that comparison is needed.
