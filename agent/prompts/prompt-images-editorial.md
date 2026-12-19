# Hero images — editorial prompt rules (ops doc)

Applies to every AI-generated news/opinion hero. This is a rules doc, not a prompt: the prompt
itself lives in code and must not be copied here.

## Where the prompt is built

- `agent/images/news-hero.mjs` → **`buildNewsHeroPrompt(article)`** is the single source of the
  editorial hero prompt. It assembles the scene brief from the whole story (`storyImageDetails`:
  alt hint, subjects/keywords/tags, lead fact, first takeaway, section context, case/counter-view)
  and appends the fixed photographic + safety rules (`joinFittingParts` keeps it inside the
  2000-character model limit, whole parts only).
- `agent/images/opinion-hero.mjs` reuses the same builder for Opinion/Editorial heroes.
- Do **not** duplicate, shorten or "improve" the prompt text in a second file — change it in
  `buildNewsHeroPrompt` and let the self-test there cover it.

## Hard rules (non-negotiable)

1. **No baked-in text, ever.** Owner directive 2026-12-20: the headline (or any lettering, numbers,
   readable signs, posters, banners, captions, watermarks or logos) is never rendered into the
   image by the model. Text on a hero is typeset in code, if used at all. A model-rendered word is
   misspelled and unreadable to Google OCR — both a quality and an SEO loss.
2. **No real-person or celebrity likenesses.** Names, numbers and brands become generic roles,
   objects and architecture. People appear only from behind, in silhouette, distant or out of
   focus — never faces to camera. This is also why some providers content-filter such prompts.
3. **16:9 editorial photojournalism.** Full-bleed, Reuters/AP documentary realism: one clear main
   subject and action, real setting, natural light, believable Indian context where relevant.
   No illustration/cartoon style, no infographics or collages, no fantasy effects or AI artifacts.
4. Every hero carries a truthful caption/credit: AI-generated, or the free-licence source it came
   from (e.g. Wikimedia Commons). Never imply a photo of a real event or person.

## Provider order

The chain lives in `agent/images/news-hero.mjs` (`createNewsHero`); callers pass a generator and
fall through on any failure — never block publish.

1. **NVIDIA FLUX** — `agent/images/nvidia-flux.mjs` (`generateFluxImage`), key pool + cooldowns.
   Currently degraded: returns `content_filtered` / blank placeholder frames, so it is attempted
   first but usually loses.
2. **Cloudflare Workers AI** — `agent/images/cf-image.mjs` (`generateCfImage`), free tier,
   `@cf/black-forest-labs/flux-1-schnell` with `@cf/stabilityai/stable-diffusion-xl-base-1.0` as
   fallback. Workers AI returns square frames, so a rejected non-square request retries at
   1024×1024 and is centre-cropped with `sharp` to the requested 16:9.
   - Env (names only): `CF_AI_TOKEN` (required, Workers AI *Edit* permission — owner supplies it),
     `CF_ACCOUNT_ID` (optional; falls back to the account constant in the module).
   - Same contract as the NVIDIA module: never throws, returns `{ok:true, buffer, model, source}`
     or `{ok:false, reason}` (e.g. `cf_not_configured` when the token is absent).
   - Self-test (no network): `node agent/images/cf-image.mjs --self-test`.
3. **Wikimedia Commons** — `agent/images/free-commons.mjs` (credited free-licence photo), then the
   caller's catalogue / typographic fallback.

Because both providers receive the same `buildNewsHeroPrompt` output, the no-text / no-likeness /
16:9 rules hold whichever provider wins.
