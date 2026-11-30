# KINAN review style guide

KINAN is a live marketplace that takes real payments. Review for safety first, then correctness, then style.
Write review comments in English; keep them short and say how to fix the problem.

## Critical (always comment)
- **Secrets:** API keys, tokens, passwords or database URLs in code, tests, fixtures, logs or error reports.
- **Access control:** a new route in `src/server.js` without the right roles in `r('METHOD', '/path', ROLES, handler)`,
  or a handler that reads or changes another user's orders, wallet, addresses or products without an ownership check.
- **Money and stock:** payments, refunds, wallet, payouts, coupons, gift cards or stock changes without idempotency,
  without a ledger entry, or that can run twice from a retried request or webhook. Stripe webhooks must verify signatures.
- **Live side effects in tests:** real supplier orders, Stripe calls, e-mails or network calls. Tests use mocks and a
  temporary `DATA_DIR`.
- **Persistence:** writes that bypass `src/db.js`, or that change the shape of stored records without a migration.

## High
- Untrusted text rendered as HTML (product titles, supplier descriptions, messages) without escaping.
- Personal data (e-mail, phone, address, message text, request bodies) written to logs, the activity log or Sentry.
  See `src/sentry.js` and `src/activity.js`.
- Missing rate limits on sign-in, sign-up, password reset and other abuse-prone routes.
- Changes to `render.yaml`, deploy settings or GitHub workflows: `main` deploys to production automatically.

## Medium
- Missing regression test for a bug fix (`test/*.test.js`, `node:test`).
- New user-visible English text without its Arabic translation in `public/assets/i18n.js` (shop, seller) or
  `public/assets/i18n-staff.js` (admin).
- UI that breaks right-to-left layout, dark mode (use the CSS variables in `public/assets/kinan.css`, not fixed
  colours) or a 390 px phone screen.
- Heavy work on hot paths: copying whole collections where `db.<collection>.peek()` would do, or catalogue
  responses that send full records when `view=card` is enough.

## Conventions
- Node.js 22, CommonJS, `'use strict'`, no new dependencies without a reason (the only runtime dependency is `pg`).
- Code, comments and commit messages in professional English. The owner reads reports in Arabic.
- Small, focused commits. Never commit to `main` directly.
