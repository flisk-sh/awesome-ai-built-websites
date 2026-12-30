# 0006. German has its own pages under /de/

Status: Proposed (2026-12-30).

## Context

The site was in English and Chinese. In the 30 days to December 30, 2026, 13 visitors had a browser set to German (Flisk Analytics, Visitor languages).

## Decision

- **Every page is also under `/de/`**, in German, the same way as `/zh/` (docs/adr/0002): the page words in `scripts/words.ts`, the kinds and site texts in `data/de.json`.
- **English stays the default.** Its addresses do not change, and nobody is sent to another language by the browser setting. The language links in the header go to the same page in each other language and keep the filters.
- **Search engines get all three.** Each page links every language and `x-default` (English) with `hreflang`, in the page and in the sitemap.
- The shared Flisk bar and footer stay in English, as for Chinese.

## Consequences

- A new site needs a line in `data/zh.json` and one in `data/de.json`. The build says how many are missing in each, and does not stop.
- The header language links are rendered from the list of languages, so a new language needs only its entry in `scripts/words.ts`, `data/<lang>.json` and a 404 page under `src/<lang>/`.
