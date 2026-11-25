// Fails when a language is missing keys that English has, or has keys English does not. Run: pnpm i18n:check
import { readFileSync, readdirSync } from "node:fs";
const dir = new URL("../src/i18n/", import.meta.url);
const load = (f) => JSON.parse(readFileSync(new URL(f, dir), "utf8"));
const en = Object.keys(load("en.json")).filter((k) => k !== "_meta");
let bad = 0;
for (const f of readdirSync(dir).filter((x) => x.endsWith(".json") && x !== "en.json")) {
  const keys = Object.keys(load(f)).filter((k) => k !== "_meta");
  const missing = en.filter((k) => !keys.includes(k));
  const extra = keys.filter((k) => !en.includes(k));
  const vars = (s) => (s.match(/\{\w+\}/g) ?? []).sort().join();
  const o = load(f), e = load("en.json");
  const mismatched = keys.filter((k) => en.includes(k) && vars(String(o[k])) !== vars(String(e[k])));
  console.log(`${f}: ${keys.length}/${en.length} keys, reviewed=${o._meta?.reviewed}`);
  if (missing.length) { bad++; console.log("  missing:", missing.join(", ")); }
  if (extra.length) { bad++; console.log("  not in English:", extra.join(", ")); }
  if (mismatched.length) { bad++; console.log("  placeholder mismatch:", mismatched.join(", ")); }
}
process.exit(bad ? 1 : 0);
