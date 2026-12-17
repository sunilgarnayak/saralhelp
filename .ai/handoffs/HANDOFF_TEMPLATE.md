# Handoff: <short title>

> Copy this file to `.ai/handoffs/YYYY-MM-DD-HHMM-<slug>.md` when pausing, switching sessions, or approaching context limits (warn at ~70% / save before ~85% — only from real retrieved context stats).

- **Date/time:** YYYY-MM-DD HH:MM (timezone)
- **Session ID:** <id if known>
- **Agent/model:** <agent and model if known>
- **Context used:** <% only from real stats, otherwise "unavailable">

## 1. Original objective
<What the user asked for, in their terms, including constraints and acceptance criteria.>

## 2. Work completed
<Concrete outcomes that now exist/work, with paths. No vague claims.>

## 3. Files changed

| Path | Change | Notes |
|---|---|---|
| `path/to/file` | created / modified / deleted | one-line summary |

## 4. Technical decisions
- **Decision:** … — **Why:** … — **Alternatives rejected:** … — **Reversible?** …
(Also add to `.ai/DECISIONS.md`.)

## 5. Research findings
<Verified facts about codebase, APIs, libraries, external docs, with sources/URLs and dates; note anything unverified.>

## 6. Errors and unresolved issues
<Error/limitation: message — impact — what was tried — status.>

## 7. Tests performed

| Check | Command / method | Result | Evidence |
|---|---|---|---|
| e.g. build | `npm run build` | pass/fail | exit code, summary |
| e.g. rendered UI | Playwright at 1440/768/375 | pass/fail | screenshot paths / notes |

## 8. Exact next actions
1. <Specific ordered next step with file paths and acceptance check.>
2. <…>

## 9. Commands to resume
```bash
# install / dev / build / test commands; env var NAMES only (never values)
```
