// WiktApi spike: capture REAL responses from https://api.wiktapi.dev and record timings.
// Not production code. Sequential, one request per endpoint per word, with a pause between calls.
//
//   node spikes/wiktapi/capture.mjs                  capture the spike cases (skips words already captured)
//   node spikes/wiktapi/capture.mjs --refresh        refetch everything
//   node spikes/wiktapi/capture.mjs --repeat chatbot immediately re-request to measure a warm call
//   node spikes/wiktapi/capture.mjs "some phrase"    capture specific words
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const DIR = dirname(fileURLToPath(import.meta.url));
const RAW = resolve(DIR, "raw");
const TIMINGS = resolve(RAW, "_timings.json");
const BASE = "https://api.wiktapi.dev/v1/en/word";
const CASES = ["availability", "environmental", "chatbot", "green space", "greenspace", "heat island", "urban heat island", "revenue", "rather than"];
const ENDPOINTS = { full: "", definitions: "/definitions" };
const PAUSE_MS = 600;

export const slug = (word) => word.trim().toLowerCase().split(" ").join("_");
export const rawPath = (word, endpoint) => resolve(RAW, `${slug(word)}.${endpoint}.json`);

const args = process.argv.slice(2);
const refresh = args.includes("--refresh");
const repeat = args.includes("--repeat");
const words = args.filter((a) => !a.startsWith("--"));

async function request(word, endpoint) {
  const url = `${BASE}/${encodeURIComponent(word)}${ENDPOINTS[endpoint]}`;
  const started = performance.now();
  let status = 0, body = null, error = null;
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(30000) });
    status = response.status;
    const text = await response.text();
    try { body = JSON.parse(text); } catch { body = { nonJson: text.slice(0, 300) }; }
    return { url, status, ms: Math.round(performance.now() - started), body, cache: response.headers.get("cf-cache-status"), cacheControl: response.headers.get("cache-control") };
  } catch (e) {
    error = String(e);
    return { url, status, ms: Math.round(performance.now() - started), body, error };
  }
}

if (import.meta.url === `file://${process.argv[1].split("\\").join("/")}` || process.argv[1]?.endsWith("capture.mjs")) {
  mkdirSync(RAW, { recursive: true });
  const timings = existsSync(TIMINGS) ? JSON.parse(readFileSync(TIMINGS, "utf8")) : {};
  const targets = words.length > 0 ? words : CASES;
  for (const word of targets) {
    for (const endpoint of Object.keys(ENDPOINTS)) {
      const file = rawPath(word, endpoint);
      if (existsSync(file) && !refresh && !repeat) continue;
      const result = await request(word, endpoint);
      const key = `${word}|${endpoint}`;
      (timings[key] ??= []).push({ ms: result.ms, status: result.status, cfCache: result.cache ?? null, at: new Date().toISOString(), run: repeat ? "repeat" : "first" });
      if (!repeat) writeFileSync(file, JSON.stringify({ capturedAt: new Date().toISOString(), url: result.url, status: result.status, body: result.body, error: result.error ?? null }, null, 1) + "\n");
      console.log(`${key.padEnd(34)} HTTP ${result.status} ${String(result.ms).padStart(5)} ms${result.cache ? "  cf-cache=" + result.cache : ""}${result.error ? "  ERROR " + result.error : ""}`);
      await new Promise((r) => setTimeout(r, PAUSE_MS));
    }
  }
  writeFileSync(TIMINGS, JSON.stringify(timings, null, 1) + "\n");
}
