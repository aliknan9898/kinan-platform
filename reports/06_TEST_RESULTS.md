# 06 — Test results (2026-12-13, commit `1117818`)

| Check | Command | Result |
|---|---|---|
| Static analysis | `cd mobile && flutter analyze` | **No issues found** |
| Unit + widget tests | `cd mobile && flutter test` | **146 passed, 0 failed** |
| Formatting | `dart format --line-length 140 lib test` | applied |
| Store compliance | `python3 mobile/tool/check_store_compliance.py` | passed (104 files) |
| Native config | `python3 mobile/tool/check_native_config.py` | passed |
| CI mobile | GitHub `mobile-ci` on `29a07b3` | `analyze-test` success; release build jobs skipped on push |
| Backend tests (local) | `npm test` | 590 tests: 571 pass, 6 fail, 13 skipped (before `1117818`) |
| Backend link test | `node --test test/native-push-links.test.js` | 5/5 pass after `1117818` (was failing on CI) |
| CI backend | GitHub `Tests` on `1117818` | **success** (all backend tests pass on CI) |

## The 6 local backend failures
- `test/native-push-links.test.js` (templates vs server): fixed by `1117818`.
- `src/kinan-ai/test/phaseTwo.test.js` and 4 tests in `test/weekly-catalogue.test.js` (PDF / catalogue): they **also fail
  on an unmodified `main` checkout** in this container and **pass on GitHub CI** (CI reported only the link test).
  They depend on the local environment; not caused by this branch, not investigated further.

## Visual comparison
PWA (Chromium, Playwright) vs app (Flutter test renderer) against the same local QA backend: 14 side-by-side images
in `reports/screenshots/`. Home, department, search, shop, product (light / Arabic / dark), cart (light / Arabic) and
the guest account page match in layout, colours, type and spacing; the differences are listed in report 02.
This is a **manual** comparison: there is no automated pixel-diff threshold yet.

## Not done
- No Android emulator / device run, no iOS run (see reports 04 and 05). Widget tests ≠ device proof.
- No integration / E2E test on a device; no performance trace on a device (Lighthouse is not used as evidence).
