// WiktApi spike: Merriam-Webster through the PRODUCTION lookup, served from captured real responses.
// Shared by run.mjs and benchmark.mjs. Offline unless `record` is set, which captures a missing MW word live.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { register } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const MW_FIXTURE = resolve(ROOT, "benchmarks/lexical/mw-raw.json");

export async function createMwOffline({ record = false } = {}) {
  register(pathToFileURL(resolve(ROOT, "scripts/ts-loader.mjs")));
  if (record) { try { process.loadEnvFile(resolve(ROOT, ".env.local")); } catch { /* key may already be set */ } }
  const liveKey = process.env.MERRIAM_WEBSTER_API_KEY;
  delete process.env.ANTHROPIC_API_KEY; // never spend AI credit
  process.env.MERRIAM_WEBSTER_API_KEY = liveKey ?? "fixture";

  const raw = existsSync(MW_FIXTURE) ? JSON.parse(readFileSync(MW_FIXTURE, "utf8")) : {};
  let captured = 0;
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const u = String(url);
    if (!u.includes("dictionaryapi.com/api/v3/references/learners/json/")) return new Response("[]", { status: 200 });
    const key = decodeURIComponent(u.split("/json/")[1].split("?")[0]).toLowerCase();
    if (!(key in raw)) {
      if (!record || !liveKey) throw new Error(`No captured Merriam-Webster response for "${key}". Capture it with --record-mw.`);
      const res = await realFetch(url, init);
      raw[key] = await res.json();
      captured++;
    }
    return new Response(JSON.stringify(raw[key]), { status: 200, headers: { "content-type": "application/json" } });
  };
  const { lookupDictionaryForm } = await import(pathToFileURL(resolve(ROOT, "src/lib/dictionary/mw.ts")).href);
  // Save on any exit, so an early exit or a later failure cannot lose responses that were just captured.
  const flush = () => {
    if (captured > 0) {
      writeFileSync(MW_FIXTURE, JSON.stringify(raw));
      console.log(`Captured ${captured} new Merriam-Webster response(s) into benchmarks/lexical/mw-raw.json`);
      captured = 0;
    }
  };
  process.on("exit", flush);
  return { mwLookup: (surface) => lookupDictionaryForm(surface), flush };
}
