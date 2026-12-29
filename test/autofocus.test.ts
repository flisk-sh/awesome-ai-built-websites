// A visitor can type as soon as the page opens. One input a page, or the page would jump.
import { expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build } from "../scripts/build";

test("the search box has the cursor when the page opens, and nothing else does", () => {
  const out = `${mkdtempSync(join(tmpdir(), "autofocus-"))}/`;
  try {
    build(out);
    const html = readFileSync(join(out, "index.html"), "utf8");
    expect(html.match(/<[^>]*\sautofocus[\s>]/g)).toHaveLength(1);
    expect(html).toContain('<input id="q" type="search" autofocus ');
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});
