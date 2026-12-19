Input: one deduplicated cluster with headline, summary, source names/URLs, category.
Return one JSON object:
- headline_seo: max 65 chars, active voice, includes the main entity and the event, no clickbait, no question marks, no all-caps. It must fit two lines on a news card and match the article title closely.
- dek: max 130 chars, two short factual sentences. Say what happened and why an Indian reader should care today. It must fit two lines on a news card.
- means_for_you: max 110 chars, ONE plain sentence answering the story's category lens (see agent/prompts/prompt-m-means.md — money/career/data/world/climate/weather/rules/ritual/opinion angles) for a common Indian citizen. General information only: never personalised financial, tax, legal, medical or travel advice; where a decision is personal, point to the official source or a qualified professional instead.
- points: exactly 3 strings, each ONE line of at most 42 characters (5–7 words; it must fit one line on the news card), each a distinct sourced fact aimed at what a common citizen should know, do or watch; apply the same category lens. They must not repeat the dek or each other. Order: most consequential first.
- tag: 1-2 word sub-topic badge (e.g. GST, Repo Rate, PM-KISAN).
- card_visual_theme: exactly one of civic-slate, market-green, bullion-ochre, policy-navy, editorial-umber, rail-teal. Mapping guide: civic/politics/international = civic-slate; stock/company/MF = market-green; gold/silver/fuel/mandi = bullion-ochre; schemes/tax/policy = policy-navy; opinion/entertainment = editorial-umber; travel/rail = rail-teal.
- svg_spark_or_badge: compact inline <svg viewBox="0 0 120 48" width="120" height="48" aria-hidden="true"> using only currentColor and var(--sh-accent), at most 4 shapes. If the story has a direction (up/down/no change) reflect it with the shapes; do not encode numbers you were not given.
- linked_tool_slug: best matching route from the allowed list or null.
- freshness_label: one of Breaking, Today, Update, Explainer.
- sources: array of {name, url} using only original publisher URLs.
- alt_text: max 100 chars describing the card visual.
Do not copy source sentences. Every point must trace to a supplied source fact.
