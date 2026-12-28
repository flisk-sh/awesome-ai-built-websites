// The ethics gate for the list (flisk-sh/connectors ADR 0174). A person chose each site here. This leaves out a site whose address was
// blocked after that, on any Flisk site: the list is connectors.flisk.si/ethics/rules.json, read when the site is built.
// `ethics-rules.json` is a copy for when it cannot be read. The check, `ethics.js`, comes from flisk-sh/gel: never edit it here.
import { judge, loadRules } from "./ethics.js";
import COPY from "./ethics-rules.json";

export type Rules = typeof COPY;

export const allowed = <T extends { url: string }>(sites: T[], rules: Rules = COPY): T[] => sites.filter((s) => judge(s.url, rules) !== "blocked");
export const readRules = (get: typeof fetch = fetch): Promise<Rules> => loadRules(get, COPY);
