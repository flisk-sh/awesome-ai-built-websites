# 0001. Every kind of site has its own page

Status: Accepted (2026-12-27). First change to Websites from [Analytics ADR 0021](https://github.com/flisk-sh/analytics/blob/main/docs/adr/0021-five-points-less-bounce-on-ten-sites.md), whose scores the owner approved.

## Context

Of 312 visits in the 30 days to December 27, 2026, 14:20 UTC, 90% ended after one page. The site had one page: 132 sites in one table, and Games, 3D or Interfaces were filters inside it. So there was nothing to go on to, and a search engine had one page for all of it. Google sent 5 visits.

63 of the 282 visits with one page opened a link out or sent an event, so they were not empty: people come here to go to somebody's site. 114 visits to games.flisk.si began here.

## Decision

- **A page for each kind with five or more sites:** `/games/`, `/3d/`, `/video-and-sound/`, `/model-tests/`, `/interfaces/`, `/visuals/`. Each has its own title, a sentence on what is in it, and is in the sitemap. The words are in `data/catalog.json`.
- **The kind buttons are now links** to these pages, above the list and again below it, where a reader is done. The model, device, search and order go along.
- **A site in the list still opens the site itself.** We put no page of ours in between.
- Agents, Engineering and More have too few sites, or say too little, and stay filters. Old links such as `/?kind=games` still work.

## Considered options

- **A page for each site.** Rejected: it would stand between a person and the site they chose, and be there mostly to be counted.
- **Keep the filters, and count a press as a page view.** Rejected: only the number would change.

## Consequences

- **Part of any improvement is counting.** Choosing a kind was a filter that counted as nothing, and is now a second page. When we look at the result, we also look at the First pages list: visits that begin on a page of a kind are new, and those that go from the home page to a kind may have done the same before.
- Sites picked to compare go along to the whole list, not to another kind. To compare a game with an interface, pick them in the whole list.
- Goal: 85% or less. Look on the 14th and the 30th day after this is live, against the same length of time before it, and compare the same sources: Hacker News sent 134 of these visits. Write the result here.
