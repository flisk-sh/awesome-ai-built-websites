# 0002. Chinese has its own pages under /zh/

Status: Proposed (2026-12-27).

## Context

The site was in English only. In the 30 days to December 27, 2026, 28 visitors had a browser set to Chinese (Flisk Analytics, Visitor languages).

## Decision

- **Every page is also under `/zh/`**, in Simplified Chinese: `/zh/`, `/zh/games/` and so on, with the descriptions of the sites translated too. A site's own pages stay in the language their author chose.
- **English stays the default.** Its addresses do not change, and we do not send anybody to another language by the setting of their browser. A link in the header, "中文" or "English", goes to the same page in the other language and keeps the filters.
- **Search engines get both.** Each page links its two languages and `x-default` (English) with `hreflang`, in the page and in the sitemap. `hreflang` is `zh`, for readers of Chinese anywhere.
- The translations are in `data/zh.json`, apart from `data/sites.json`, so the import and the open data do not change. A site with no translation shows in English.

## Consequences

- A new site needs two more lines of text. The build says how many are missing, and does not stop.
- A changed English text does not change the Chinese by itself.
- The shared Flisk bar and footer come from flisk.si and stay in English until they have Chinese.
