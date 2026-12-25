# AGENTS.md — rules for every coding agent (Jules, Gemini, Codex, others)

Read `GEMINI.md` (full guide: project map, setup, delivery) and `CLAUDE.md` (owner-approved boundaries) before any
change. The short version:

- Work on `fix/chatgpt-security-db-ci-20261118` or another branch the owner approves. Never commit, push or merge to
  `main`: it deploys https://kinan.shop automatically.
- Never, without the owner's explicit approval for that action: deploy or restart Render services, change production
  environment variables, write production databases, place live supplier orders, run Stripe payments, transfers or
  refunds, or delete anything.
- Never ask for, print, log or commit secrets (API keys, tokens, passwords, database URLs).
- Tests: `npm install --no-audit --no-fund && npm test`, plus `node --check src/server.js src/db.js src/auth.js`.
  Use mocks and temporary data only. Add a regression test for every fix.
- Every new label needs Arabic text (`public/assets/i18n.js`, `public/assets/i18n-staff.js`); check RTL, dark mode
  and 390 px width.
- Open a pull request and report to the owner in Arabic: what changed, commits, test results, risks, production
  impact (none until he says "ادمج") and the decisions he must take.

## Mobile app (`mobile/`)
Read `mobile/AGENTS.md` and `mobile/CLAUDE.md`. Mobile work happens on `feat/mobile-native-pwa-parity`; the open work
queue is `docs/archive/reports/10_CODEX_TASKS.md`.
