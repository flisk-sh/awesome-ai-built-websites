# 0007. Korean has its own pages under /ko/

Status: Proposed (2026-12-30).

## Context

The site was in English, Chinese and German. In the 30 days to December 30, 2026, 13 visitors had a browser set to Korean (Flisk Analytics, Visitor languages).

## Decision

- **Every page is also under `/ko/`**, in Korean, the same way as `/zh/` and `/de/` (docs/adr/0002, docs/adr/0006): the page words in `scripts/words.ts`, the kinds and site texts in `data/ko.json`.
- **English stays the default.** Its addresses do not change, and nobody is sent to another language by the browser setting. The language menu in the header links to each other language and keeps the filters.
- **Search engines get every language.** Each page links every language and `x-default` (English) with `hreflang`, in the page and in the sitemap.

## Consequences

- A new site needs one entry in each of `data/zh.json`, `data/de.json` and `data/ko.json`. The build says how many are missing in each, and does not stop.
- The shared Flisk bar and footer stay in English, as before.
