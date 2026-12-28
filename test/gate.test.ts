import { expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build, load } from "../scripts/build";
import COPY from "../scripts/ethics-rules.json";
import { allowed, readRules } from "../scripts/gate";
import { forgetRules } from "../scripts/ethics.js";

const { sites } = load();
const blocking = (host: string) => ({ ...COPY, blocked: { domains: [host], archive: [], github: [] } }) as unknown as typeof COPY;

test("nothing is blocked today, so every site stays", () => {
  expect(allowed(sites)).toEqual(sites);
});

test("a blocked site is on no page and in no file", () => {
  const gone = sites.find((s) => !s.url.includes("github"))!;
  const host = new URL(gone.url).hostname;
  const out = `${mkdtempSync(join(tmpdir(), "websites-gate-"))}/`;
  try {
    build(out, blocking(host));
    for (const file of ["index.html", "zh/index.html", "sites.json"]) expect(readFileSync(out + file, "utf8")).not.toContain(gone.url);
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

test("without an answer the copy of the list is used", async () => {
  forgetRules();
  expect(await readRules((async () => new Response("", { status: 500 })) as unknown as typeof fetch)).toEqual(COPY);
});
