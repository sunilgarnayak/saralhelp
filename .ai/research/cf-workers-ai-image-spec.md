# Cloudflare Workers AI - Image Generation REST Spec (Dec 2026)

Research report for SaralHelp news images (16:9 editorial, free-tier only).
Sources: developers.cloudflare.com (REST guide, model pages, schema JSONs, pricing, limits, changelog), bfl.ai terms/usage policy, Cloudflare AI Services AUP, third-party tests (cfhelp.guide Nov 2026, keystand.dev Dec 2026, toolfreebie Oct 2026).
Env vars referenced by NAME ONLY: `CF_AI_TOKEN`, `CF_ACCOUNT_ID`. Never commit or print values.

## 1. Endpoint + auth (verified, docs dateModified 2026-12-08)

```
POST https://api.cloudflare.com/client/v4/accounts/{CF_ACCOUNT_ID}/ai/run/{MODEL_ID}
Authorization: Bearer {CF_AI_TOKEN}
Content-Type: application/json          # JSON models (flux-1-schnell, Leonardo)
Content-Type: multipart/form-data       # FLUX.2 models (even for prompt-only requests)
```

- Token: created from dashboard Workers AI page > "Use REST API" template, or a custom token with **Workers AI: Read + Edit** permissions scoped to the account.
- `MODEL_ID` goes directly in the path (it contains slashes, e.g. `@cf/black-forest-labs/flux-2-klein-4b`; no URL-encoding needed).
- Success envelope (all Workers AI REST calls):

```json
{
  "result": { "image": "<base64...>", "usage": { "neurons": 57.6 } },
  "success": true,
  "errors": [],
  "messages": []
}
```

  `result.image` is base64; `result.usage` reports billed neurons (confirmed by independent REST tests, Nov 2026).
- Error envelope: `"success": false` with `errors: [{ "code": ..., "message": ... }]`. Key codes to handle:
  - `7005` / auth: bad or insufficient-scope token (HTTP 401/1000).
  - Quota: free plan hard-stops once daily neurons are spent - call fails, never silently bills (HTTP 429-class error).
  - `5028` + HTTP `410 Gone`: model deprecated/removed (see section 7).

### curl examples

JSON model:

```bash
curl -s "https://api.cloudflare.com/client/v4/accounts/$CF_ACCOUNT_ID/ai/run/@cf/black-forest-labs/flux-1-schnell" \
  -H "Authorization: Bearer $CF_AI_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"prompt":"editorial illustration of a family consulting a legal aid booklet, warm muted colors","steps":4}' \
  | jq -r .result.image | base64 -d > out.jpg
```

Multipart model (FLUX.2 klein), direct 16:9:

```bash
curl -s -X POST "https://api.cloudflare.com/client/v4/accounts/$CF_ACCOUNT_ID/ai/run/@cf/black-forest-labs/flux-2-klein-4b" \
  -H "Authorization: Bearer $CF_AI_TOKEN" \
  -F prompt="editorial illustration of a family consulting a legal aid booklet, warm muted colors" \
  -F width=1024 -F height=576
```

Worker binding equivalent (server-side only, if a Worker proxy is ever added):

```ts
const out = await env.AI.run("@cf/black-forest-labs/flux-1-schnell", { prompt, steps: 4 });
const bytes = Uint8Array.from(atob(out.image), c => c.charCodeAt(0)); // JPEG
```

## 2. Model lineup (current 2026 catalog) - what is FREE-plan eligible

Live text/image-generation catalog (`workers-ai/llms.txt`, checked 2026-12-20):

| Model ID | Task | Plan access | Notes |
|---|---|---|---|
| `@cf/black-forest-labs/flux-1-schnell` | Text-to-Image | Free plan OK | Apache-2.0 family, zero data retention |
| `@cf/black-forest-labs/flux-2-klein-4b` | Text-to-Image + edit | Free plan OK | fixed 4 steps, up to 4 reference images |
| `@cf/black-forest-labs/flux-2-klein-9b` | Text-to-Image + edit | Free plan OK | Cloudflare's official SDXL replacement |
| `@cf/black-forest-labs/flux-2-dev` | Text-to-Image + edit | Free plan OK | highest quality, priciest per image |
| `@cf/leonardo/lucid-origin` | Text-to-Image | Free plan OK | 636 neurons/tile - impractical on free tier |
| `@cf/leonardo/phoenix-1.0` | Text-to-Image | Free plan OK | 530 neurons/tile - impractical on free tier |

**Not available anymore**: `@cf/stabilityai/stable-diffusion-xl-base-1.0`, `@cf/bytedance/stable-diffusion-xl-lightning`, `@cf/lykon/dreamshaper-8-lcm`, `@cf/runwayml/stable-diffusion-v1-5-*`, `@cf/stabilityai/sd-xl-refiner-1.0` - deprecated on Nov 20, 2026, now return `410 Gone` / code `5028` and are removed from the catalog listings (see section 7). Do NOT code against them.

The only models requiring a Paid plan / prepaid AI Gateway credits are frontier LLMs (kimi/glm/deepseek/inkling list on the pricing page) - none of the image models.

## 3. 16:9 (1024x576) support per model

| Model | Size control | 1024x576 native? | Max |
|---|---|---|---|
| `flux-1-schnell` | **none** - input schema is exactly `{prompt, steps}`, `additionalProperties:false`; output fixed **1024x1024 square** | NO - generate 1024x1024, then **center-crop to 1024x576** in our code | 1024x1024 |
| `flux-2-klein-4b` | `width`, `height` form fields, range **256-1920** (defaults 1024x768); use multiples of 32 (1024, 576 qualify) | YES | 1920 long side |
| `flux-2-klein-9b` / `flux-2-dev` | same multipart `width`/`height` | YES | ~1920 |
| `lucid-origin` | `height`/`width` params, default 1120, max 2500 | YES | 2500 |
| `phoenix-1.0` | `height`/`width`, default/max 1024/2048 | YES | 2048 |

Note on `flux-1-schnell`: width/height were briefly accepted in 2024 and then removed; some third-party tutorials still show them plus `seed`. The **live schema** (fetched 2026-12-20 from `workers-ai/models/flux-1-schnell/schema-input.json`) rejects unknown fields, so send ONLY `prompt` and `steps` (prompt: 1-2048 chars, steps: int, default 4, max 8).

## 4. Output format

- `flux-1-schnell`: base64 **JPEG** (official docs embed it as `data:image/jpeg;base64,...`; independent test decoded a 534 KB JPEG). Largest size: 1024x1024.
- FLUX.2 klein/dev: JSON `result.image` base64, format not stated in the output schema. Treat as JPEG (BFL's hosted API returns JPEG); implement by sniffing magic bytes (`FF D8` = jpeg, `89 50 4E 47` = png) before writing the file / setting the MIME type.
- Leonardo models: PNG base64.
- REST never returns binary - always decode the base64 string client-side.

## 5. Image-to-image (NOT planned for people - constraints noted)

Since the SD-family img2img models are dead, image-input work goes to **`@cf/black-forest-labs/flux-2-klein-4b` / `-9b` / `flux-2-dev`** (generation + editing in one model):

- Transport: `multipart/form-data`. Text fields: `prompt`, `width`, `height`, `guidance` (float), `seed`. Image fields are binary file parts named **`input_image_0`, `input_image_1`, `input_image_2`, `input_image_3`** (max 4; indices referenced in the prompt, e.g. "style image 1 like image 0").
- Constraint: **each input image must be smaller than 512x512**. No base64 data-URL wrapper in the REST form - raw file part (`--form input_image_0=@file.png`). (Via a Worker binding, append a `Blob` to `FormData` and pass `{multipart:{body:formStream, contentType}}` to `env.AI.run`.)

Policy limits (Cloudflare AI Services AUP, Dec 2026 + BFL Usage Policy, Aug 2026) - relevant guardrails for us:

- BFL ToS 1.2(c): generating Output depicting **real, identifiable individuals requires that individual's consent**. We do not generate likenesses of real people for news images - keep this rule and prompt for "illustrative, non-identifiable figures" only.
- Cloudflare AUP 3.2(b): no non-consensual intimate imagery, no use of a person's likeness to deceive (deepfakes). BFL Usage Policy additionally bans realistic content of real people intended to mislead voters / for political campaigning - relevant since SaralHelp covers legal-aid news; avoid political-figure-style prompts entirely.
- Both parties require: **do not remove watermarks/C2PA provenance metadata** (Cloudflare AUP 5.1, BFL ToS 1.3(p)), and do not present AI output as an actual photograph of a real event (BFL ToS 1.3(m)). => Every generated news image must be visibly labelled "AI illustration" and keep embedded metadata intact.
- Workers AI applies automatic NSFW filtering on image models that cannot be disabled (open cloudflare/workers-sdk issue #13970) - expect occasional blocked generations; surface a clean fallback.

## 6. Free tier: neurons per image, daily budget, rate limits

- Free allocation: **10,000 neurons/day, all limits reset 00:00 UTC**, available on the Workers **Free** plan; exceeding it fails calls (Paid plan: same 10,000 free/day, then $0.011/1,000 neurons).
- Pricing model (pricing page, checked 2026-12-20) is billed as **neurons per 512x512 tile + neurons per step**:

| Model | Rate | Est. neurons/image | Est. images/day @ 10k |
|---|---|---|---|
| `flux-1-schnell` 1024x1024, steps=4 | 4.8/tile, 9.6/step | ~57.6 (4 tiles + 4 steps) | ~170 (keystand Dec 2026 measured "~170"; toolfreebie Oct 2026 measured 172.8 under older pricing) |
| `flux-2-klein-4b` 1024x576 (2.25 tiles) | 26.05/output tile, 5.37/input tile | ~59-78 (tile rounding not documented) | ~130 |
| `flux-2-klein-9b` 1024x1024 | 1363.64/first MP, 181.82/subseq MP | ~1364 | ~7 |
| `flux-2-dev` 1024x576 | 37.5/output tile/step + 18.75/input | ~300+ | ~30 (fewer at high steps) |
| `lucid-origin` / `phoenix-1.0` | 636 / 530 per tile | ~1600-1900 | ~5 |

- Recommendation: `flux-2-klein-4b` at 1024x576 is the sweet spot (native 16:9, ~60-80 neurons); `flux-1-schnell` + crop as the cheapest fallback. 5 news images/day is ~300-400 neurons - well inside 10k even shared with other Workers AI usage.
- **Calibrate once**: run one request per model, read `result.usage.neurons`, confirm against the dashboard Workers AI usage panel, and hardcode a per-day budget check. Tile rounding behavior is not documented - do not trust the math blindly.
- Rate limits (limits page, dateModified 2026-12-11): **Text-to-Image: 720 requests/minute** default per task type. Local `wrangler dev` inference counts toward limits too. Free plan also has Workers-wide request caps (100k requests/day) - irrelevant at our volume.
- Zero data retention: yes for all FLUX models listed (model pages).

## 7. 2026 changes / deprecations (verified)

1. **Nov 20, 2026** - SD-family image models removed: `stable-diffusion-xl-base-1.0`, `stable-diffusion-xl-lightning`, `dreamshaper-8-lcm`, `stable-diffusion-v1-5-inpainting` (and `sd-xl-refiner-1.0` earlier). Requests fail with `410 Gone`, code `5028`. Official replacement: `@cf/black-forest-labs/flux-2-klein-9b` (changelog 2026-11-05). Docs PR cloudflare/cloudflare-docs#36415 (Dec 14, 2026) is scrubbing remaining references.
2. **FLUX.2 launched on Workers AI**: `flux-2-dev` (Nov 25, 2025), `flux-2-klein-4b` (Jan 15, 2026), `flux-2-klein-9b` (Jan 28, 2026). FLUX.2 models use **multipart even for text-only** requests.
3. Pricing moved to granular **per-tile + per-step** neurons (still billed in neurons); image prices changed during 2026 - third-party "images per day" figures disagree by model/version, hence the calibrate-once step above.
4. Workers AI is now **Generally Available**; rate limits were refreshed to the current per-task values (2026-12-11 limits page). A small set of frontier LLMs became paid-plan-only - none are image models.
5. `flux-1-schnell` input schema is now strictly `{prompt, steps}` - older width/height/seed params are gone (schema JSON fetched live 2026-12-20).

## 8. Implementation checklist for SaralHelp

1. Store `CF_ACCOUNT_ID` + `CF_AI_TOKEN` in host env / WP config (`.env`, never in JS sent to the browser - calls must go server-side from PHP or a Cloudflare Worker proxy).
2. Primary path: POST multipart to `@cf/black-forest-labs/flux-2-klein-4b` with `prompt`, `width=1024`, `height=576`; parse `result.image`; magic-byte sniff; save to `wp-content/uploads` as the featured image; alt text = editorial caption; add "AI illustration" badge + caption; do not strip metadata.
3. Fallback path: `@cf/black-forest-labs/flux-1-schnell` JSON `{prompt, steps:4}` -> decode JPEG -> center-crop 1024x1024 to 1024x576 (GD/Imagick).
4. Guardrails: prompt template that forbids real, identifiable people, text overlays, and political figures; reject `success:false`; on quota/410/429 skip image generation silently (article still publishes without image); daily local neuron budget (~2,000/day soft cap) tracked from `result.usage.neurons`.
5. Respect robots/brand posture: generated images need `article:published_time`-consistent filenames and standard WP media SEO - no schema claims about photographers; never label AI images as real event photos (BFL ToS 1.3(m)).

---
*Report generated 2026-12-20 by research subagent. All endpoints/schemas verified against live Cloudflare docs the same day; neuron-per-image figures marked "est." need one calibration run with real credentials.*
