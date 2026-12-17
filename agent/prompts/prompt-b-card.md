{{SHARED_PREAMBLE}}
Input: one deduplicated cluster with headline, summary, source names/URLs, category.
Return one JSON object:
- headline_seo: max 65 chars, active voice, includes the main entity and the event, no clickbait, no question marks, no all-caps.
- dek: max 130 chars. Say why an Indian reader should care today.
- tag: 1-2 word sub-topic badge (e.g. GST, Repo Rate, PM-KISAN).
- card_visual_theme: one of civic-slate, market-emerald, bullion-gold, policy-indigo, editorial-amber, rail-teal. Mapping guide: civic/politics/international = civic-slate; stock/company/MF = market-emerald; gold/silver/fuel/mandi = bullion-gold; schemes/tax/policy = policy-indigo; opinion/entertainment = editorial-amber; travel/rail = rail-teal.
- svg_spark_or_badge: compact inline <svg viewBox="0 0 120 48" width="120" height="48" aria-hidden="true"> using only currentColor and var(--sh-accent), at most 4 shapes. If the story has a direction (up/down/no change) reflect it with the shapes; do not encode numbers you were not given.
- linked_tool_slug: best matching route from the allowed list or null.
- freshness_label: one of Breaking, Today, Update, Explainer.
- sources: array of {name, url} using only original publisher URLs.
- alt_text: max 100 chars describing the card visual.
Do not copy source sentences.
