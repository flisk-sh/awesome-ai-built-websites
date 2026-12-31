# 0008. What the scanner found stands apart from the list

Status: Accepted (2026-12-31). The owner asked for daily trending sites here: made with a model such as Claude Opus, or "very, very cool".

## Context

The list promises a post where the author names the model, and somebody looked at each site. Flisk Ranker now scans Hacker News and Bluesky every day ([its ADR 0015](https://github.com/flisk-sh/awesome-github-repos/blob/main/docs/adr/0015-trending-websites.md)), and nobody has looked at those.

## Decision

A band above the list shows the scan: sites whose maker says a model made them, and very highly voted ones, eight of each at most. It says that nobody here has opened them. They are not in `sites.json`, the counts or the filters. The browser reads the scan from ranker.flisk.si, so it is new each day without a deploy, and with no answer the band stays hidden.

## Consequences

- A visitor's browser asks ranker.flisk.si and loads each site's share picture from that site.
- Search engines may not see the band. The blog's daily articles carry the same finds as text.
