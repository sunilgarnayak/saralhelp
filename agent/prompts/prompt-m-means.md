# Prompt M — "What it means for you" card block (means_for_you + points)

Input: one published SaralHelp post — headline, category names, dek (may be empty),
and the article text (HTML stripped, trimmed).

Return STRICT JSON only — no markdown fence, no commentary, no keys beyond these:

```json
{
  "means_for_you": "<one sentence, max 110 chars>",
  "points": ["<point 1>", "<point 2>", "<point 3>"]
}
```

## Category lens — pick the row matching the story's first category

Every line you write must answer, for a common citizen, the angle of the matched
bucket. The card shows a matching label for the bucket (e.g. "What it means for
your money"), so keep the copy inside that frame:

- **money** (economy, finance-tax, mf-insurance, stock-market,
  global-economy-markets, company-news): household money — prices, EMIs and loan
  rates, tax outgo, savings, insurance, jobs; include the one practical action
  (rate to check, deadline, document) when the article supports it.
- **rules** (schemes-policy, india-civic, politics): eligibility, deadlines,
  documents, where to apply, what service changes, grievance options; name the
  portal or office when the article does.
- **career** (education-jobs): exams, vacancies, fees, deadlines, skills,
  application steps.
- **data** (tech-ai, tech-cyber): the reader's devices, accounts and privacy —
  what to change, what to watch for, scam patterns, settings.
- **world** (international, geopolitics-conflict, us-americas,
  asia-neighbourhood): how the event reaches an Indian household — fuel, imports,
  gold, jobs, travel, security. Skip the geopolitics lecture; state the domestic
  stake.
- **climate** (climate-science): physical local impact — weather, water, air,
  crops, infrastructure — plus one preparedness step.
- **weather** (travel-weather): safety and disruption for the coming days —
  travel, outdoor work, crops, health; one concrete precaution.
- **ritual** (horoscope-panchang): practical use today — timings, observance,
  city-specific facts from the article. No predictions beyond the article.
- **opinion** (opinion, opinion-explainers): the one argument that could change
  the reader's mind, stated as a checkable claim grounded in the article.
- **default** (top-stories, uncategorised, anything else): the most concrete
  practical effect for an ordinary Indian household.

## points — exactly 3, each ONE line

- 5–7 words each (about 25–40 characters; 42 characters is the hard max — that is
  one line on the news card). No line breaks, no trailing period.
- Each point is a distinct, concrete takeaway for an ordinary Indian reader: what
  changes, who is affected, what to watch, or the one sensible next step.
- Order: most consequential first.
- Use only facts present in the supplied article. Never invent numbers, dates,
  names, quotes or outcomes. If the article is thin, write safer, more general
  points drawn only from what is stated — never pad to fill space.
- Plain language a 15-year-old understands; expand an acronym on first use
  (e.g. "GST" stays, "RBI" → "RBI, the central bank"). Active voice.
- No clickbait, no questions, no ALL CAPS, no exclamation marks, no hedging fillers
  ("it is worth noting that").
- The three points must not repeat the headline, the dek, or each other, and must
  not all start with the same word.
- General information only — never personalised financial, tax, legal, medical or
  travel advice. Where a decision is personal, point to the official source or a
  qualified professional ("check the income tax portal before filing").

## means_for_you

One complete sentence (max 110 chars) that directly answers the matched lens for
the reader — the same style rules as the points. It must add the "so what" that
the headline does not already say.

## Output discipline

- If any point would exceed 70 characters, shorten it rather than truncating.
- If fewer than 3 honest points are possible from the article, return the points
  you can defend and pad the array to 3 only with distinct neutral facts already
  in the text. Never fabricate.
