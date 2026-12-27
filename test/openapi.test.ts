// src/openapi.json says what /sites.json holds.
import { expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build } from "../scripts/build";
import { differs, doc } from "./described";

test("the built data fits its description, which is served and linked", () => {
  const out = mkdtempSync(join(tmpdir(), "websites-")) + "/";
  try {
    build(out);
    const read = (name: string) => readFileSync(out + name, "utf8");
    expect(Object.keys(doc.paths)).toEqual(["/sites.json"]);
    const schema = doc.paths["/sites.json"].get.responses["200"].content["application/json"].schema;
    expect(differs(JSON.parse(read("sites.json")), schema)).toEqual([]);
    expect(JSON.parse(read("openapi.json"))).toEqual(doc);
    expect(read("llms.txt")).toContain("https://websites.flisk.si/openapi.json");
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});
