# Websites

A list of live sites made with AI models, at [websites.flisk.si](https://websites.flisk.si). Each site links the post where its author says which model built it, with the views and likes that post got.

It lists the 108 live links people posted for OpenAI GPT-6.3 Astra, and 24 for Anthropic Claude Opus 5.6. Filter by model, by kind, by device or to real websites only, search, sort, and pick up to four sites to compare side by side. A filtered view is a link you can share, for example `?made=gpt-6.3-astra&websites=1`. Kinds with five or more sites have their own page, such as [/games/](https://websites.flisk.si/games/): give a kind a `path`, `title` and `about` in `data/catalog.json` ([why](docs/adr/0001-every-kind-of-site-has-its-own-page.md)).

It has the look of the Flisk lists, from [listing-template](https://github.com/flisk-sh/listing-template), plus what only this list has: filters, big pictures, a button to play a game on games.flisk.si, and compare ([why](docs/adr/0004-the-look-of-the-listing-template.md)). `src/look.css`, `src/theme.js`, `src/look.js` and `src/fonts/` come from there: change them there, then copy them here. `src/site.css` is ours.

Every page is also in Chinese under [/zh/](https://websites.flisk.si/zh/), in German under [/de/](https://websites.flisk.si/de/) and in Korean under [/ko/](https://websites.flisk.si/ko/). English is the default, and nobody is sent to another language by themselves ([why](docs/adr/0002-chinese-under-zh.md), [German](docs/adr/0006-german-under-de.md), [Korean](docs/adr/0007-korean-under-ko.md)).

## Data

| File | What it holds |
| --- | --- |
| `data/sites.json` | One object per site: `id`, `title`, `url`, `kind`, `website`, `made_with`, `author`, `post`, `posted`, `views`, `likes`, `what`, `source`; optional `preview` (the site's own `og:image`, loaded from its site, never copied) and `games` (listed on [games.flisk.si](https://games.flisk.si) as `/play/<id>`), and `mobile` (works on a phone or tablet; left out when not known) |
| `data/catalog.json` | The models, the kinds and the source lists, with their licences |
| `data/zh.json` | The kinds, and the `title` and `what` of each site by `id`, in Simplified Chinese |
| `data/de.json` | The same as `data/zh.json`, in German |
| `data/ko.json` | The same as `data/zh.json`, in Korean |

The links, views and likes come from [flowith-ai/awesome-gpt-6.3-astra](https://github.com/flowith-ai/awesome-gpt-6.3-astra) (CC0). Views and likes were read from X on 2026-12-14. The Claude Opus 5.6 sites were found by searching X on 2026-12-21, its release day, and their numbers were read that day. Cover pictures are not copied: they belong to the people who posted them. A row shows the site's own share picture, loaded from its site, and where that is missing or broken, a picture we took of the site ([why](docs/adr/0003-our-own-pictures-of-sites.md)).

To refresh the list from a new export:

```bash
bun scripts/import-flowith.ts path/to/astra-sites.json
```

The device filter starts on the visitor's device: a phone or tablet shows only the sites that work there, and `?device=desktop`, `?device=mobile` or `?device=any` in a link overrides it. Which sites work on a phone comes from a check of each site's code, not a test on a phone:

```bash
bun scripts/check-mobile.ts          # sites with no answer yet
bun scripts/check-mobile.ts --all    # every site again
```

It marks a game or 3D scene desktop only when it reads the keyboard and has no touch controls. If it guesses wrong, set `mobile` by hand and add `"mobile_by_hand": true`, and the check leaves that site alone.

To add a site by hand, add an object to `data/sites.json` with a link to the post where the author names the model. Add its Chinese `title` and `what` to `data/zh.json`, its German ones to `data/de.json` and its Korean ones to `data/ko.json`, under the same `id`; until then those pages show the English, and the build says how many are missing. When you change an English text, change the Chinese too. The other words of the page are in `scripts/words.ts`, and those of the script in `src/app.js`.

Where a new site has no share picture, take one (it opens the site in a browser), look at it, and commit it:

```bash
npm i --no-save playwright && npx playwright install chromium
node scripts/shoot-previews.ts   # writes src/shots/<id>.jpg
```

## Build and test

Needs [Bun](https://bun.sh).

```bash
bun test
bun scripts/build.ts   # writes dist/
```

The site is static files on Cloudflare (free plan, no Worker code). A merge to `main` publishes it by itself: [`deploy.yml`](.github/workflows/deploy.yml) runs the tests, builds, deploys, checks the live page and rolls back if it broke. The Cloudflare token comes from [flisk-sh/secrets](https://github.com/flisk-sh/secrets); nobody copies one.

CI runs the tests and the build on every push and pull request.

## Licence

The code is MIT. The list data is CC0, like its source.
