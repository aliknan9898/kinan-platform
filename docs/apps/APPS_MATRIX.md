# Apps matrix

One server and one account system; six web apps (PWA) and six phone apps. Every phone app is a native Flutter app on the same API, not a page inside a WebView.

| App | Web | Folder | Android package / iOS bundle id | Sign-in link | For | Server app role |
|---|---|---|---|---|---|---|
| Kinan Shop | `/shop` | `mobile/` | `shop.kinan.app` | https app links | customers | customer |
| Kinan Seller | `/seller` | `seller/` | `shop.kinan.seller` | `kinanseller://` | sellers | seller |
| Kinan Ship | `/ship` | `ship/` | `shop.kinan.ship` | `kinanship://` | customers and staff | customer or staff |
| Kinan Admin | `/admin` | `admin/` | `shop.kinan.admin` | `kinanadmin://` | owner and staff | staff roles |
| Kinan Warehouse | `/warehouse` | `warehouse/` | `shop.kinan.warehouse` | `kinanwarehouse://` | warehouse staff | warehouse or admin |
| KINAN Reels | `/reels` | `reels/` | `shop.kinan.reels` | `kinanreels://` | customers and guests | customer |

`warehouse/` and `reels/` are new. Their ids are not registered in any store yet; ids of the other four are unchanged. Development and staging builds add `.dev` / `.staging` on Android.

## Permissions

| App | Android | iOS usage texts | Why |
|---|---|---|---|
| Shop | see `mobile/tool/check_merged_manifest.py` | camera, microphone, photos | photo search, return evidence |
| Seller, Ship, Admin, Reels | `INTERNET` | none | |
| Warehouse | `INTERNET`, `CAMERA`, `ACCESS_NETWORK_STATE` (from the barcode library) | camera, photos | scanning parcel labels, parcel photos |

The camera is asked for when the scanner opens, never at start. Without it, staff type the number.

## Shared code

- `packages/kinan_core`: network client, errors, session, money in minor units, theme tokens, shared controls.
- `packages/kinan_account`: Delete account, used by Reels and Ship (customers only).
- `packages/kinan_apple`: Sign in with Apple, used by Reels and Ship only.
- `packages/kinan_device`: secure token storage, preferences, profile cache, links, browser sign-in (PKCE).

## Sign-in

- Email and password, or Google in the system browser with a one-time code (PKCE). Tokens are kept in Keychain / Android Keystore storage.
- Shop, Reels and Ship also offer Apple on iOS. Owner and staff accounts cannot use it.
- The same email is the same account in every app. Roles are checked by the server on every request; an app never grants a role.
- Warehouse staff use email and password; Google there is for the platform owner.
- Changing the password signs out the other sessions; an expired session returns the app to sign-in.
