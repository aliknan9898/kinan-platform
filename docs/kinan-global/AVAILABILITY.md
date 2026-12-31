# Global Availability Engine

The question is always the same: may **this product** from **this provider** be offered to a customer living in **A** for use in **B**?
Steps run in this order and the first one that does not pass decides. A missing fact ends in `MANUAL_REVIEW`, never in an offer.

| # | Step | Refusal |
|---|---|---|
| 1 | Neither country, nor the country of the network, is restricted | `RESTRICTED`; unknown country: `MANUAL_REVIEW` |
| 2 | The provider is active and its agreement is confirmed | `TEMPORARILY_UNAVAILABLE` or `MANUAL_REVIEW` |
| 3 | A legal rule allows the product in A and in B | `RESTRICTED` or `MANUAL_REVIEW` |
| 4 | Payment and tax rules allow it in A (only when KINAN is the seller) | `RESTRICTED` or `MANUAL_REVIEW` |
| 5 | The provider's own list includes B, confirmed in the last 7 days | `TEMPORARILY_UNAVAILABLE` or `MANUAL_REVIEW` |
| 6 | The provider was reached, and has not failed 3 refreshes in a row | `MANUAL_REVIEW` or `TEMPORARILY_UNAVAILABLE` |

All passed: `AFFILIATE_ONLY`, `RESELLER_ONLY` or `AVAILABLE`, by the kind of agreement.

- **Rules** are for one country or worldwide (`*`); the country's own rule wins. A change adds a new version and keeps the old one.
- **Ukraine** needs a rule of its own: parts of it are restricted, and a country code cannot tell which part.
- **The home country is what the visitor states.** The network's country (`cf-ipcountry`, when present) can only add a refusal.
- **Every decision is recorded** with its steps, rule ids and provider version: one row per distinct result per day, with a counter.
- The order was fixed in the approved audit (section F). Payment comes before the provider's list here, because it uses rules already loaded.
