// Real-mouse regression check for Reading: single click vs native text selection.
//
//   npm run dev                          (in another terminal)
//   npm run check:reading-selection
//
// Drives the installed Playwright CLI (playwright-cli.cmd) with Microsoft Edge. The checks use
// real mouse input (scripts/reading-selection.playwright.js); the dictionary API is stubbed, so
// no Merriam-Webster or AI call is made. Override with WORDLY_URL / WORDLY_BROWSER if needed.
import { spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const BASE = process.env.WORDLY_URL ?? "http://localhost:3000";
const BROWSER = process.env.WORDLY_BROWSER ?? "msedge";
const SNIPPET = resolve(ROOT, "scripts/reading-selection.playwright.js");
const cli = (...args) => spawnSync("playwright-cli.cmd", args.map((arg) => (/\s/.test(arg) ? `"${arg}"` : arg)), { encoding: "utf8", shell: true, cwd: ROOT });

try {
  await fetch(BASE);
} catch {
  console.error(`The dev server is not reachable at ${BASE}. Start it with: npm run dev`);
  process.exit(2);
}

let output = "";
try {
  const opened = cli("open", `--browser=${BROWSER}`, `${BASE}/reading/urban-heat`);
  if (opened.status !== 0) {
    console.error(`Could not open ${BROWSER} through playwright-cli.cmd:\n${opened.stdout}${opened.stderr}`);
    process.exit(2);
  }
  output = cli("run-code", "--filename", SNIPPET).stdout;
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
console.log(failed === 0 ? "\nAll Reading selection checks passed." : `\n${failed} check(s) failed.`);
process.exit(failed === 0 ? 0 : 1);
