// Real-mouse check for the Reading uncertainty flow and phrase assist.
//
//   npm run dev                          (in another terminal)
//   npm run check:reading-uncertainty
//
// The dictionary answers the page receives are the PRODUCTION lookup run offline on the already
// captured Merriam-Webster responses (benchmarks/lexical/mw-raw.json): no network, no AI, no new
// capture. They are injected into scripts/reading-uncertainty.playwright.js as route stubs.
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { register } from "node:module";
import { tmpdir } from "node:os";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const BASE = process.env.WORDLY_URL ?? "http://localhost:3000";
const BROWSER = process.env.WORDLY_BROWSER ?? "msedge";
const cli = (...args) => spawnSync("playwright-cli.cmd", args.map((arg) => (/\s/.test(arg) ? `"${arg}"` : arg)), { encoding: "utf8", shell: true, cwd: ROOT });

try {
  await fetch(BASE);
} catch {
  console.error(`The dev server is not reachable at ${BASE}. Start it with: npm run dev`);
  process.exit(2);
}

// --- real captured MW answers, resolved by the production lookup, offline ---
register(pathToFileURL(resolve(ROOT, "scripts/ts-loader.mjs")));
delete process.env.ANTHROPIC_API_KEY;
process.env.MERRIAM_WEBSTER_API_KEY = "fixture";
const fixtures = { ...JSON.parse(readFileSync(resolve(ROOT, "benchmarks/lexical/mw-raw.json"), "utf8")), ...JSON.parse(readFileSync(resolve(ROOT, "benchmarks/lexical/mw-units.json"), "utf8")), ...JSON.parse(readFileSync(resolve(ROOT, "benchmarks/semantic-target/mw-captures.json"), "utf8")), ...JSON.parse(readFileSync(resolve(ROOT, "benchmarks/semantic-safety/mw-captures.json"), "utf8")) };
globalThis.fetch = async (url) => {
  const u = String(url);
  if (!u.includes("dictionaryapi.com/api/v3/references/learners/json/")) return new Response("[]", { status: 200 });
  const key = decodeURIComponent(u.split("/json/")[1].split("?")[0]).toLowerCase();
  if (!(key in fixtures)) throw new Error(`No captured Merriam-Webster response for "${key}" (this check never captures).`);
  return new Response(JSON.stringify(fixtures[key]), { status: 200 });
};
const { lookupDictionaryForm } = await import(pathToFileURL(resolve(ROOT, "src/lib/dictionary/mw.ts")).href);
const stubs = {};
// Vietnamese support for the stubs comes through the real exact-sense pipeline with a stand-in translator
// (output = f(the English definition it receives)), so the page is given support attached to the right senses.
const enrichment = await import(pathToFileURL(resolve(ROOT, "src/lib/dictionary/enrichment.ts")).href);
const viKey = (definition) => String(definition).toLowerCase().split(/\s+(?:see also|compare)\b/i)[0].replace(/\s+/g, " ").replace(/[.:;,\s]+$/, "").trim();
enrichment.setEnrichmentTranslatorForTests(async (entry) => entry.meanings.map((meaning) => ({ definitionVi: `VI«${viKey(meaning.definition)}»`, synonyms: [] })));
for (const word of ["green", "conditioning", "greater", "limited", "air conditioning", "take place", "air", "space", "roofs", "tools"]) stubs[word] = await lookupDictionaryForm(word);

// Lexical-unit discovery for the clicks the snippet makes: the production discovery on the captured data.
const { discoverLexicalUnits, discoverSelectionUnits } = await import(pathToFileURL(resolve(ROOT, "src/lib/dictionary/lexical-units.ts")).href);
const { sentenceWords, splitSentences } = await import(pathToFileURL(resolve(ROOT, "src/lib/reading/context-sense.ts")).href);
const passageText = readFileSync(resolve(ROOT, "src/data/reading-passages.ts"), "utf8") + "\n" + readFileSync(resolve(ROOT, "src/data/urban-transport.tsx"), "utf8");
const allSentences = [...passageText.matchAll(/^\s+"([^"]{60,})",?\s*$/gm)].flatMap((m) => splitSentences(m[1]).map((s) => s.trim()));
stubs.__units = {};
// Fallback-source entries for canonical units, in the same shape the API route returns (never merged with MW).
const { lookupFallbackEntries } = await import(pathToFileURL(resolve(ROOT, "src/lib/dictionary/fallback-wiktionary.ts")).href);
stubs.__wikt = {};
for (const canonical of ["greenspace", "green roof"]) stubs.__wikt[canonical] = { entries: await lookupFallbackEntries(canonical), collocations: [] };
for (const [needle, words] of [["air conditioning and place", ["air", "conditioning"]], ["limited green space", ["green", "space"]], ["has taken place", ["taken", "place"]], ["AI tools become easier", ["tools"]], ["Green roofs may also help", ["roofs"]], ["commonly known as the urban heat island", ["heat"]], ["people to move around cities", ["move"]], ["reduces the quality of life", ["quality"]], ["increase health risks", ["health"]]]) {
  const sentence = allSentences.find((s) => s.includes(needle));
  const tokens = sentenceWords(sentence).map((w) => w.toLowerCase());
  for (const word of words) stubs.__units[`${sentence}|${tokens.indexOf(word)}`] = await discoverLexicalUnits(sentence, tokens.indexOf(word));
  // An explicit selection of these words asks the route with &end=: it also reports whether independent evidence supports the exact-span unit.
  if (words.length > 1) stubs.__units[`${sentence}|${tokens.indexOf(words[0])}|${tokens.indexOf(words[words.length - 1])}`] = await discoverSelectionUnits(sentence, tokens.indexOf(words[0]), tokens.indexOf(words[words.length - 1]));
}

const snippet = readFileSync(resolve(ROOT, "scripts/reading-uncertainty.playwright.js"), "utf8").replace("const stubs = __STUBS__;", () => `const stubs = ${JSON.stringify(stubs)};`);
const snippetPath = resolve(tmpdir(), "wordly-reading-uncertainty.playwright.js");
writeFileSync(snippetPath, snippet);

let output = "";
try {
  const opened = cli("open", `--browser=${BROWSER}`, `${BASE}/reading/urban-heat`);
  if (opened.status !== 0) {
    console.error(`Could not open ${BROWSER} through playwright-cli.cmd:\n${opened.stdout}${opened.stderr}`);
    process.exit(2);
  }
  output = cli("run-code", "--filename", snippetPath).stdout;
} finally {
  cli("close");
}

const marker = output.indexOf("### Result");
const line = marker >= 0 ? output.slice(marker).split("\n")[1] : "";
let report = "";
try {
  report = JSON.parse(line);
} catch {
  console.error(`Unexpected playwright-cli output:\n${output}`);
  process.exit(2);
}
console.log(report);
const failed = report.split("\n").filter((row) => row.startsWith("FAIL")).length;
console.log(failed === 0 ? "\nAll Reading uncertainty checks passed." : `\n${failed} check(s) failed.`);
process.exit(failed === 0 ? 0 : 1);
