# KINAN redesign (design system v2) — working notes

Source-of-truth order: `KINAN_FULL_REDESIGN_BRIEF_FOR_GEMINI.md` → `design/tokens/kinan-design-tokens.json`
(v2.0.0-final) → the logos in `public/assets/` → `KINAN_MOCKUP_WARNINGS.md`, `KINAN_CHATGPT_HANDOFF_4APPS_AUTH.md`,
`KINAN_COVERAGE_MATRIX.csv` → the boards / PDFs (visual reference only). When a board or PDF disagrees with the
tokens JSON (e.g. a different error red), the JSON wins.

## How the tokens reach the code
- Web: `public/assets/kinan.css` declares the light (`:root`) and dark (`:root[data-theme="dark"]`) values; an
  optional `data-app="seller|ship|admin"` on `<html>` switches the accent. `test/design-tokens.test.js` fails when a
  value drifts from the JSON.
- Flutter: `node scripts/build-tokens.js` writes `packages/kinan_core/lib/core/theme/kinan_tokens.g.dart`;
  `AppColors` / `KinanColors` / the Seller and Ship themes read from it. The test above also fails when the
  generated file is stale.
- Use `--jade-text` (web) / `KinanColors.jadeText` (Flutter) for jade text and icons, and `--jade` / `jade` only
  for fills: the dark-mode fill (#0b7d57) is too dark for text on the dark surface.
- Destructive buttons use `--danger-fill` / `dangerFill` (#c0261d, white text 5.94:1). #e0352b is for icons only.

## Decisions
- Logos: the PNG files already in `public/assets/` are the originals. The redesign package's `logo-*.png` files are
  JPEG data under a `.png` name (lossy copies), so they are not used.
- The owner's e-mail address is configuration (`OWNER_EMAIL` / `ADMIN_EMAIL` on the server), never committed.
- Staff permissions: `src/services/accounts/staffAccess.js` keeps its stored ids; each section also carries the JSON `key`.
- Brand name: always written in English, **Kinan** in sentences and **KINAN** as a title or wordmark, also inside
  Arabic text (owner decision, 20 Dec 2026). No Arabic spelling of the name anywhere; `test/brand-name.test.js` checks it.
