# Minor Mockup Artifacts in v2.0 Boards — Override in Real Code

The 10 boards in `02_boards_final_v2/` are high-fidelity visual references generated with AI imaging. Whenever any tiny text artifact inside a JPEG conflicts with `KINAN_FULL_REDESIGN_BRIEF_FOR_GEMINI.md` or `KINAN_DESIGN_TOKENS.json`, **the spec and JSON win**.

| Board File | Artifact to Ignore / Fix in Code | Correct Production Behavior |
|---|---|---|
| `01_DS01_DS02_foundation_and_basics.jpg` | Helper caption `"Western digits only, no +966"` | Do not display meta design-review notes inside real form inputs |
| `02_DS03_DS04_DS05_commerce_states_nav.jpg` | Garbled Arabic phrase in empty cart card | Render clean copy: `"السلة فارغة — تصفّح المنتجات الآن"` / `"Your cart is empty — browse products"` |
| `03_Batch2_Shop_App_A1_to_A10.jpg` | 4 onboarding pagination dots on `A1` | Max **3 onboarding slides** (DDP / one cart across sellers / 6-stage tracking) |
| `04_Batch3_Shop_App_A11_to_A20.jpg` | Raw card fields shown inside `A11` + single coat item in `A12` | Use official **Stripe PaymentSheet** (card data never touches KINAN UI); canonical `#KN-4082` has 2 items (`£49.00 + £62.00 = £111.00`) |
| `05_Batch4_Seller_App_B1_to_B8.jpg` | `B6` and `B7` combined on one frame; doubled parenthesis in commission line | Build `B6` (Orders) and `B7` (Earnings & Withdraw) as separate screens; render `"عمولة Kinan (10%): £4.90"` cleanly |
| `06_Batch5_Ship_App_C1_to_C7.jpg` | Static sample warehouse/HS values | Pull origin hubs, rates, and HS codes dynamically from backend APIs; keep Ship tracking lifecycle separate from marketplace 6 stages |
| `07_Batch6_Admin_App_D1_to_D10.jpg` | Doubled Arabic word `"هذا الشهر هذا +12.4%"` | Render `"+12.4% هذا الشهر"` cleanly |
| `08_Batches7_8_Web_Shop_E1_Public_Legal_E2.jpg` | Wallet/points shown in both header & bar; Arabic search placeholder in `EN LTR`; literal `£24.50` in refund policy | Show web-only wallet/points/gift cards bar once; localize search placeholder in `EN LTR`; keep legal copy generic; footer payment marks = Stripe / Apple Pay / Google Pay |
| `09_Batches9_10_11a_Admin_Web_E3_eBay_ERP.jpg` | Meta note `"STRICTLY GBP £, ZERO USD $!"` printed on ERP preview | Never print internal spec warnings in UI; implement all 41 §5-E3 sections across the 6 sidebar groups |
| `10_Batches11b_12_Perm20_SellerWeb_Warehouses.jpg` | Literal `"[Money]"` bracket text next to marigold badge; `"— ZERO USD $!"` text; combined `E4`/`E5` preview | Render only the marigold `Money` badge (no brackets); remove meta currency notes; build `E4`, `warehouse.html` (China), and `warehouse-libya.html` (Libya) as full standalone pages; keep `No access` neutral gray (`#e4e9e6` / `#2a3833`) |

*Note on visual completeness:* The 10 boards cover the core representative screens in full fidelity. Secondary screens (`A3–A6`, `A8–A9`, `A13`, `A15–A17`, `B1`, `B3`, `B8`, `C2`, `C6–C7`, `D1`, `D3`, `D5–D8`, remaining E3 sections, standalone Libya Warehouse) and missing theme/direction variants of the 13 key screens are **not rendered as separate individual PNGs** inside this bundle — ChatGPT is authorized to design and compose them directly in code/specs using `KINAN_DESIGN_TOKENS.json` and these 10 approved boards.
