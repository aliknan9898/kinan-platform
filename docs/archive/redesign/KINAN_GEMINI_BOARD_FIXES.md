# Gemini prompt: fix the KINAN v2.0 boards (Batches 4–12)

Paste everything below the line into Gemini with the 9 boards attached.

---

You are revising the attached KINAN v2.0 Figma presentation boards (Batches 4, 5, 6, 7 & 8, 9/10/11a, 11b & 12).
Keep the layout, components, colours, logos, typography (IBM Plex Sans Arabic, Bricolage Grotesque, Instrument Sans),
Western digits 0–9 and WCAG 2.2 AA contrast exactly as they are. Change ONLY the points below, on every board where
they appear, and return each corrected board at the same size.

## 1. Brand name: always English, never Arabic letters
- The brand is written in Latin letters in every language: "KINAN" in titles, wordmarks and app names, "Kinan" inside
  sentences. It is never written in Arabic letters, in any spelling.
- Admin app (Batch 6): the header title becomes "KINAN Admin" in Arabic and English screens alike (screens 01 and 03).
- Ship board header (Batch 5): only "KINAN Ship". Remove the Arabic line under it.
- Seller app (Batch 4): "مرحباً، متجر Kinan"; the catalogue card becomes "من كتالوج Kinan" / "اختر منتجات جاهزة من كتالوج Kinan";
  the commission line becomes "عمولة Kinan".
- Web shop (Batches 7 & 8): the browser tab title becomes "KINAN — تسوّق". Check every other Arabic string too.
- Inside Arabic text the Latin word stays as is (e.g. "طلبت سحباً و Kinan يرسله").

## 2. Commission: a share of the profit, not 10% of the price
- The real rule: Kinan takes 20% of the seller's profit (price minus supplier cost). It is not 10% of the price.
- Use this example everywhere it appears (Admin web "Pricing Studio", Seller app B5 "Variant pricing"):
  Cost £26.00 · Price £49.00 · Profit £23.00 · Kinan commission (20% of profit) £4.60 · Seller net £18.40 (37.6%).
- Label: "Commission · 20% of profit" / "عمولة Kinan (20% من الربح)".
- Remove "Comm 10%" and "(10%)" everywhere.

## 3. Currency: no slogans
- Remove "STRICTLY GBP £, ZERO USD $!" (Admin ERP card) and "ZERO USD $!" (Seller Center payout card).
- The store currency is a setting the owner has not finalised. Show amounts in one currency per card, with no claim
  about which currencies are banned.
- In the Admin "Live Orders & SLA" table, orders may keep their own currency (£, €, LYD). Add a small note under the
  GMV card: "Totals converted at today's rate".

## 4. KINAN Ship: opening soon, no live prices
- Keep C1 "Opening soon" as the main screen.
- Mark C3, C4 and C5 clearly as "Future release — not in v2.0" with a grey ribbon across the top of each phone.
- Replace the real-looking prices with neutral placeholders ("£—.—") and the button "ادفع £24.00 عبر Stripe" with a
  disabled "Payment opens at launch".
- The Ship tracking stages stay separate from the marketplace's 6 stages, exactly as drawn.

## 5. Wallet, points and gift cards: web only
- The Web Shop (E1) may keep the "Wallet · Points · Gift cards · Web only" bar.
- Make sure none of them appears on any native Shop-app screen. Add a footnote on the E1 board:
  "Wallet, points and gift cards are web-only and never shown in the iOS/Android Shop app."

## 6. One language per button
- Admin app D4 "Approvals": use Arabic-only labels on the Arabic screen ("قبول", "مراجعة", "رفض") and English-only
  labels on English screens. No "قبول (Approve)" style pairs anywhere.

## 7. One meaning per colour name
- "Jade" is only #036747 (the Shop accent).
- Rename #1F7A4D to "Success" on the Ship and Seller boards (e.g. "Success: #1F7A4D").
- Keep: Seller #48278C, Ship #10264D, Admin Graphite #172923, Marigold #FFBD00, Crimson (danger) #C0261D,
  Neutral Gray (no access) #E4E9E6.

## 8. No invented production details
- Partners card (E2): replace "api.kinan.com" with "api.example.com" and "Bearer kn_live_…" with
  "Bearer <your-api-key>". Add a caption: "Example only".
- Legal card (E2), section 3 "Returns": remove "or KINAN Wallet (£24.50 credit)". Approved refunds go back to the
  original payment method.
- Do not show company numbers, account numbers or keys that look real, except the registered company line already on the boards.

## 9. Final check before you return the boards
- No Arabic spelling of the brand anywhere.
- No "10%" commission.
- No "ZERO USD".
- No live Ship prices.
- No mixed-language buttons.
- "Jade" names only #036747.
- No live-looking API host or key.
