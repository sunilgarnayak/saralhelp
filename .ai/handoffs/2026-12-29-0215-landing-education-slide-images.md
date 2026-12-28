# Handoff: landing #desks Education slide images (owner Gemini set) - 2026-12-29 02:15 IST

## Objective
Fifth of six #desks slides. Owner supplied 6 Gemini PNGs in `C:\Users\sunil\Downloads\` (01:59–02:07). Owner also had `Gemini_Generated_Image (10).png` and `(11).png` (01:57) in Downloads — not referenced by the owner, not used.

## Mapping (source -> output in landing/img)
| Source | Output | Size / KB | Crop (from source) |
|---|---|---|---|
| `backdrop.png` wood lecture hall | `desk-education-hall-1600.webp` (backdrop) | 1600×900 / 156 | 2276×1280 at x400 (source 3076×1280) |
| `Gemini_Generated_Image (12).png` students building robot | `desk-education-engineering-960.webp` | 960×720 / 80 | 2106×1580 at x110 |
| `(9).png` stethoscope on open book | `desk-education-medical-960.webp` | 960×720 / 95 | 2100×1575 at x140 |
| `(8).png` students at computer with code | `desk-education-computing-960.webp` | 960×720 / 47 | 2160×1620 at x120,y16 |
| `(5).png` three technicians + EV battery | `desk-education-skills-960.webp` | 960×720 / 61 | 2100×1575 at x120 |
| `Gemini_Generated_Image.png` students walking to campus | `desk-education-campus-960.webp` | 960×720 / 74 | 2100×1575 at x140 |

- All 6 sources carried the bottom-right Gemini sparkle; every crop excludes it (`%TEMP%\opencode\img-audit\education-br-out.png`).
- Originals copied to `inbox/landing-education/edu-{hall,engineering,medical,computing,skills,campus}-source.png`.
- `landing/index.html`: Education slide only - `.dk-wide img` → `desk-education-hall-1600.webp` (alt "A wood-panelled lecture hall with curved rows of desks and screens at the front"), 5 `.dk-cards img` → engineering, medical, computing, skills, campus; #desks comment notes the set. No CSS/JS.

## Verified
- Pinned scroll index formula (landing.js onDesks): `idx = floor(clamp(-track.top/total,0,1) * 6)` - to land on desk k scroll to `trackTop + total * (k+0.5)/6`. (The earlier 1.3/2.3/3.3 × step trick matched only by luck for k≤3.)
- Playwright pinned 1440×900 dark + light, Education step: `#desks.is-pin`, on=4 lead "Education", 5 tiles complete, `.dk-ink img` = hall-1600 ok, pageX 0, 0 errors.
- Fallback reduced motion 1440: all 6 Education-slide images complete.
- Screenshots `%TEMP%\opencode\img-audit\{qa-1440-dark-education,qa-1440-light-education,qa-fallback-education}.png`.

## Open / notes
- The 5 tiles are Engineering, Medical, Computing, Skills, and a Campus-life walk (students from behind); there is no dedicated Management tile in this set.
- Only the Schemes slide remains on old placeholder photos. Local preview only.
