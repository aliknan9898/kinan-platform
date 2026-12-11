# KINAN Shop design system (light theme)

Code source of truth: `lib/core/theme/` (`AppColors`, `KinanColors`, `AppSpacing`, `AppRadius`, `AppTheme`).
Features use these tokens or `Theme.of(context)`; never a raw `Color(...)` in a feature.

## Colour tokens
| Token | Hex | Use | Contrast |
|---|---|---|---|
| `navy` (primary) | `#0F172A` | App bar, headings, primary text, outlined buttons | 17.9:1 on white |
| `emerald` (brand) | `#059669` | Icons, DDP badge icon, progress, focus ring, selected tab | 3.8:1: **not for normal-size text** |
| `emerald700` | `#047857` | Filled buttons (white label), emerald text and links | 5.5:1 |
| `emerald800` | `#065F46` | Text on `emerald50` (DDP badge) | 6.8:1 |
| `emerald50` | `#D1FAE5` | DDP badge / success background | — |
| `background` | `#F8FAFC` | Scaffold | — |
| `surface` | `#FFFFFF` | Cards, sheets, inputs | — |
| `border` | `#E2E8F0` | Card and input borders, dividers | decorative |
| `textSecondary` | `#475569` | Secondary text | 7.6:1 |
| `textMuted` | `#64748B` | Hints, meta (smallest allowed) | 4.55:1 |
| `disabled` | `#94A3B8` | Disabled controls only | exempt |
| `error` | `#DC2626` | Errors | 4.8:1 |

`test/core/theme/app_theme_test.dart` checks every text pair above against WCAG AA (4.5:1).

## Shape and spacing
- Spacing: 4-point scale `xs 4 · sm 8 · md 12 · lg 16 · xl 24 · xxl 32`.
- Radius: cards 12, buttons and inputs 10. Cards are flat: white, 1px `border`, no shadow.
- Filled and outlined buttons are 52 high and full width; tap targets are at least 48.

## Type
- The platform font (San Francisco / Roboto, with their Arabic fallbacks). Nothing is downloaded at runtime, so no
  visitor IP reaches a font host (EU GDPR). Bundling Inter / IBM Plex Sans Arabic is an owner decision for later.
- Prices use tabular figures and stay left-to-right inside Arabic text.

## Bidirectional layout
`EdgeInsetsDirectional`, `AlignmentDirectional`, `PositionedDirectional`, `start` / `end` only. Back arrows and
chevrons mirror in Arabic; logos, media controls and check marks do not.
