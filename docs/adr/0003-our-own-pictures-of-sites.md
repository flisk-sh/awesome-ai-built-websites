# 0003. A picture we took, where a site has none that works

Status: Proposed (2026-12-28).

## Context

63 of 132 sites had no share picture, and some pictures no longer loaded. Such a row showed a purple box with the title in it. The owner asked for real pictures.

## Decision

- `scripts/shoot-previews.ts` opens each site whose picture is missing or does not load from our address, and saves what it shows as `src/shots/<id>.jpg`, 640x360. A picture there is used instead of `preview`. In `sites.json` it is a full address.
- It is our picture of the live site. We still copy no cover picture from a post or a site.
- A person looks at every picture before it is committed. Error pages and checks for robots are not kept, and we do not get around such checks.
- A site with no picture shows "No picture".

## Consequences

- A picture does not follow the site when it changes. Delete the file and run the script again.
- The repository holds the pictures, about 30 KB each.
- To take down a picture on request, delete the file.

Added 2027-01-01: a row with no picture, or one that stops loading, shows Flisk Ranker's daily screenshot (`https://ranker.flisk.si/preview/site-<id>.jpg`), because the owner called a missing preview a very big bug.
