# SaralHelp logo — spec

Chosen 2026-12-17 (image-inventory session). Mechanism: *Saral* (simple/easy) + *Help* set as a quiet-newsroom serif wordmark; the single expressive move is the accent-blue full stop. The tile mark repeats that idea at small sizes: white serif **S.** on ink.

## Files (`assets/logo/`)

| File | Use |
|---|---|
| `saralhelp-logo-horizontal.svg` | Primary wordmark — ink `#1b1f23` text, accent `#0b5c8a` dot, transparent bg |
| `saralhelp-logo-reversed.svg` | On ink/photo-dark backgrounds — white text, dot `#6aa9d1` |
| `saralhelp-logo-mono.svg` | One-colour (all ink) — print, stamps, single-colour contexts |
| `saralhelp-logo-lockup.svg` | Tile + wordmark horizontal lockup |
| `saralhelp-mark.svg` | Tile mark (ink rounded square, white S, accent dot) |
| `favicon.svg` + `favicon-16.png` / `favicon-32.png` | Simplified small variant (bolder S) for <24px |
| `saralhelp-icon-fullbleed.svg`, `icon-512.png`, `apple-touch-icon.png`, `social-avatar-400.png` | App icon / avatar (full-bleed ink) |

All SVGs are outlined paths (no live text, no filters/rasters), `viewBox` present, wordmark ≈9.3 KB, tile ≈1.3 KB.

## Palette (Blueprint §12 quiet newsroom)

- Ink `#1b1f23` (dark: `#e8e6e1`) · Accent `#0b5c8a` (dark: `#6aa9d1`) · Paper bg `#f6f5f2` (dark: `#101214`)
- Logo colourways approved: primary, reversed, mono-ink, mono-white. No other colourways.

## Rules

- **Clear space:** the cap height of the "S" on all sides.
- **Minimum size:** wordmark 72 px wide on screen (below that use the tile); tile 16 px.
- Keep the dot accent-coloured in primary/reversed; never recolour it independently, never add gradients/shadows/outlines, never stretch or rotate, never set the wordmark in another font, never place on busy photography (use reversed on a solid ink panel instead).
- Typeface: Source Serif 4 Bold (OFL 1.1, self-hosted in `assets/fonts/`); the shipped SVGs contain outlines, so no font is needed to display them.

## Rejected during selection

Two-colour "Saral/Help" (breaks one-colour reproduction) and letterspaced sans caps (generic tech). Wordmark alone at 16 px is illegible — hence the S-tile small variant.
