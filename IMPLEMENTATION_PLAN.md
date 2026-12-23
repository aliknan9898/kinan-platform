# Implementation plan

| Step | State |
|---|---|
| Audit, choice of technology | Done |
| Google sign-in for every phone app, Android and iOS | Done in code, server tested; real Google accounts not used |
| Warehouse app | Done |
| Reels app | Done |
| One order and one account through every app (server test) | Done |
| Side-by-side pictures, web and phone, English and Arabic | Done for Reels and Warehouse |
| One command for all apps | Done: `scripts/apps.sh` |
| Android builds of all six apps | Done, debug-signed test builds |
| iOS builds of Warehouse and Reels | Waiting: macOS CI minutes need the owner's approval |
| Tests on real phones | Not done |
| Firebase, Google and Apple ids, signing keys, store accounts | Owner only |
| Sign in with Apple in Reels and Ship | Done in code; needs the Apple Developer set-up |
| Account deletion inside Reels and Ship | Next, before App Store submission |
| Email code in the Shop app | Next, before `SIGNUP_EMAIL_CODE=1` |
| Account deletion for sellers | Needs an owner decision |

Rollback: the new apps are separate folders. No database migration was added.
