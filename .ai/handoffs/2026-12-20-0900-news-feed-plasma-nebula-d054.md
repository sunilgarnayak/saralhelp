# Handoff: D-054 horo-card Plasma nebula - COMPLETE (2026-12-20)

## Objective
Owner: horo card background looks plain - use the React Bits Plasma component (pasted spec) as the background. Live card is owned visually by the newsroom hw widget (white plate + zodiac webp icons).

## What is live
- R2 news-feed.v43.css + news-feed.v46.js (etag-verified); post 29 refs flipped; LiteSpeed + CF purged; HTML verified serving the pair; rendered verified 1440 light/dark + 375 + reduced-motion, 0 console errors, hover reactive, static under reduce. Commit c2fccf4 (final state; union history e2760e1/83405d1/c5d00a9).
- Vanilla port in wp/news-feed.js: PLASMA_VERT/VOLUME/COMPOSITE shaders (verbatim from React Bits MIT) + shfPlasma(host, opts) + mount in buildHoro; MutationObserver moves the canvas into .hw when the widget mounts; CSS: .shf-horo isolation !important, .hw isolation (stacking ctx, no visual change), canvas rules for card-root and .hw hosts; satin lightMode, color #6E3EB8, opacity .65, fade .5, quality .6, speed .7.

## Fallbacks
- No WebGL2 -> canvas absent -> CSS sky/plate unchanged. Reduced motion -> one static frame. Widget absent -> nebula mounts on the card root (dark-plate look, glow).

## Gotchas for the next session
- The hw widget paints an OPAQUE WHITE plate over the card: any background must live INSIDE .hw (z-index -1, .hw must keep a stacking context). Glow (lightMode:false) is invisible on white - satin (lightMode:true) is the correct mode on light plates.
- SSH to milesweb hangs intermittently on backgrounded chains; kill ssh/scp and rerun the leg foreground with -o ConnectTimeout=20 -o BatchMode=yes (worked every time).
- R2 immutable: next free news-feed.v44.css / v47.js (v40-v46 used; v44.js/v45.js were superseded intermediate uploads).

