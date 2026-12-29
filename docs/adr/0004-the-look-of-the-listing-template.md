# 0004. The look of the listing template, with nothing lost

Status: Accepted (2026-12-29). The owner chose it from five pictures of this page in different looks.

## Context

The Flisk lists (skills, apps, agents) move to one look, that of ranker.flisk.si, from [listing-template](https://github.com/flisk-sh/listing-template). This list had a table made after cmd.flisk.si. The template alone has no filters that work together, no compare, one language and small icons, and this list needs all of those.

## Decision

- `src/look.css`, `src/theme.js` and the fonts are copies from the template, unchanged. `src/look.js` is its light switch and its globe, without its search, because ours does more.
- `src/site.css` holds only what this list adds. `scripts/build.ts` still writes the page.
- Everything the table had is still here: search, the filters by model, kind and device, the three orders, a page for each kind, compare up to four, the picture, address, author, views, likes and date of each site, Chinese, the light mode, the data, and **Play on games.flisk.si** on each game.
- Old links work: the addresses and their filters are the same. So are the analytics events.
- New: the place of each site in the list, a menu of the other lists, and "Add yours".

## Consequences

- The page opens dark, as every list does. Before, it followed the computer. Who chose light keeps it.
- A change in the template reaches this list only when somebody copies the files again, until GEL delivers them.
- The bounce goal of ADR 0001 is measured across this change, so its result can no longer be put down to the pages for each kind alone.

## Considered options

- **The template's own page builder.** Rejected for now: it would lose compare, the filters, Chinese and the pages for each kind.
- **Big picture cards, the look of games.flisk.si, or the table of cmd.flisk.si.** The owner saw them and chose this one.
