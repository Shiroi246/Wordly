// Real-browser check for Reading Questions V1: desktop split layout, ~390px Reading/Questions panes, evidence
// review, lookup during review, retry/reveal, Vietnamese question support, and the hand-off to Day 0 Practice.
//
//   npm run dev                          (in another terminal)
//   npm run check:reading-questions
//
// Drives the installed Playwright CLI (playwright-cli.cmd) with Microsoft Edge. The dictionary answers the page
// receives are the PRODUCTION lookup run offline on already captured Merriam-Webster responses
// (benchmarks/lexical/mw-raw.json): no network, no AI, no new capture. Override with WORDLY_URL / WORDLY_BROWSER.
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

register(pathToFileURL(resolve(ROOT, "scripts/ts-loader.mjs")));
delete process.env.ANTHROPIC_API_KEY;
process.env.MERRIAM_WEBSTER_API_KEY = "fixture";
const fixtures = { ...JSON.parse(readFileSync(resolve(ROOT, "benchmarks/lexical/mw-raw.json"), "utf8")), ...JSON.parse(readFileSync(resolve(ROOT, "benchmarks/lexical/mw-units.json"), "utf8")), ...JSON.parse(readFileSync(resolve(ROOT, "benchmarks/semantic-target/mw-captures.json"), "utf8")), ...JSON.parse(readFileSync(resolve(ROOT, "benchmarks/context-support/mw-captures.json"), "utf8")) };
globalThis.fetch = async (url) => {
  const u = String(url);
  if (!u.includes("dictionaryapi.com/api/v3/references/learners/json/")) return new Response("[]", { status: 200 });
  const key = decodeURIComponent(u.split("/json/")[1].split("?")[0]).toLowerCase();
  if (!(key in fixtures)) throw new Error(`No captured Merriam-Webster response for "${key}" (this check never captures).`);
  return new Response(JSON.stringify(fixtures[key]), { status: 200 });
};
const { lookupDictionaryForm } = await import(pathToFileURL(resolve(ROOT, "src/lib/dictionary/mw.ts")).href);
const stubs = {};
for (const word of ["space", "attractive", "relief", "alternative", "alongside"]) stubs[word] = await lookupDictionaryForm(word);

const suite = process.argv.includes("--continuity") ? "reading-continuity" : "reading-questions";
const snippet = readFileSync(resolve(ROOT, `scripts/${suite}.playwright.js`), "utf8").replace("const stubs = __STUBS__;", () => `const stubs = ${JSON.stringify(stubs)};`);
const snippetPath = resolve(tmpdir(), "wordly-reading-questions.playwright.js");
writeFileSync(snippetPath, snippet);

let output = "";
try {
  const opened = cli("open", `--browser=${BROWSER}`, `${BASE}/reading/cities-congestion`);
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
console.log(failed === 0 ? "\nAll Reading Questions checks passed." : `\n${failed} check(s) failed.`);
process.exit(failed === 0 ? 0 : 1);
