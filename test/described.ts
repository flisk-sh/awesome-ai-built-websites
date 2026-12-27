// Compares what the API answers with what openapi.json says.
import { expect } from "bun:test";
import { readFileSync } from "node:fs";

export const doc = JSON.parse(readFileSync(new URL("../src/openapi.json", import.meta.url), "utf8"));

/** Where a value differs from its description. */
export function differs(value: any, schema: any, where = "answer"): string[] {
  const s = schema.$ref ? doc.components.schemas[schema.$ref.split("/").pop()] : schema;
  if (s.anyOf) {
    const tries = s.anyOf.map((one: any) => differs(value, one, where));
    return tries.some((t: string[]) => !t.length) ? [] : tries[0];
  }
  if (s.enum) return s.enum.includes(value) ? [] : [`${where} is ${value}`];
  if (!s.type) return []; // anything
  const type = value === null ? "null" : Array.isArray(value) ? "array" : typeof value;
  const types = [s.type].flat();
  const fits = types.includes(type) || (Number.isInteger(value) && types.includes("integer"));
  if (!fits) return [`${where} is ${type}`];
  if (type === "array") return value.flatMap((v: any) => differs(v, s.items, `${where}[]`));
  if (type !== "object") return [];
  const missing = (s.required ?? []).filter((k: string) => !(k in value)).map((k: string) => `${where}.${k} is missing`);
  return [...missing, ...Object.entries(value).flatMap(([k, v]) => {
    const field = s.properties?.[k] ?? s.additionalProperties;
    return field ? differs(v, field, `${where}.${k}`) : [`${where}.${k} is not described`];
  })];
}
