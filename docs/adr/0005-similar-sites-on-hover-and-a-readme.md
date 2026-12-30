# 0005. Three similar sites on hover, and a site's README

Status: Accepted (2026-12-30).

## Context

The owner asked for the same two things on every Flisk list: read a README without leaving the page, and see three similar entries by resting on one.

## Decision

- Resting the pointer or the keyboard on a row shows three similar sites: alike by the words of their English title and text, then the same kind, the most liked first. The rule is `similar.mjs` of [listing-template](https://github.com/flisk-sh/listing-template), worked out when the site is built. Touch screens have no hover.
- A site served by GitHub Pages says where its code is, so its row gets a README button. Other sites name no repository in the data, so they get none.
- The visitor's browser asks GitHub for the README. We store nothing. It is a stranger's text, so it is shown in a frame that cannot run scripts.
- A program needs no new API for this: the list is `/sites.json`, and GitHub has its own README API.
- `src/look.css` is the template's, copied again. `scripts/similar.mjs` and `src/readme.js` are copies too, the second with Chinese words.

## Consequences

- A repository that was renamed or made private shows "This repository has no README".
