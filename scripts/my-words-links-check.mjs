// My Words -> Dictionary exact-sense navigation.
//
//   npm run test:my-words-links
//
// A saved item is an exact sense. A one-meaning group heading opens that exact meaning; a multi-meaning group keeps a
// word-level heading and gives each meaning its own exact route. Navigation is internal whatever the source: a saved
// Wiktionary meaning is rendered inside Wordly from the saved item; its URL is source attribution only.
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
register(pathToFileURL(resolve(ROOT, "scripts/ts-loader.mjs")));
const { groupDictionaryLinks } = await import(pathToFileURL(resolve(ROOT, "src/lib/my-words-links.ts")).href);

let pass = 0, fail = 0;
const check = (name, ok, detail = "") => { if (ok) pass++; else { fail++; console.log(`FAIL  ${name} ${detail}`); } };
const mw = (word, n, pos = "verb") => ({ id: `mw:${word}:${pos}:${n}`, word, partOfSpeech: pos, definition: `${word} ${n}`, example: "x", dateAdded: "d" });
const wikt = (word, hash) => ({ id: `wikt:${word}:adv:${hash}`, word, partOfSpeech: "adverb", definition: `${word} wikt`, example: "x", dateAdded: "d", source: { provider: "wiktionary", entry: word, url: `https://en.wiktionary.org/wiki/${word}`, license: "CC BY-SA 4.0", licenseUrl: "l" } });
const J = JSON.stringify;

{
  const l = groupDictionaryLinks({ word: "count", meanings: [mw("count", 7)] });
  check("single MW meaning: heading opens that exact meaning", J(l.heading) === J({ word: "count", meaning: "mw:count:verb:7" }) && J(l.meaningRoutes) === "{}", J(l));
}
{
  const l = groupDictionaryLinks({ word: "count", meanings: [mw("count", 7), mw("count", 2)] });
  check("multi MW meanings: heading stays word-level (never the first sense)", J(l.heading) === J({ word: "count" }), J(l.heading));
  check("multi MW meanings: each saved meaning has its own exact route", J(l.meaningRoutes) === J({ "mw:count:verb:7": { word: "count", meaning: "mw:count:verb:7" }, "mw:count:verb:2": { word: "count", meaning: "mw:count:verb:2" } }), J(l.meaningRoutes));
}
{
  // 1. an external saved meaning routes internally (no source URL as a navigation target)
  const l = groupDictionaryLinks({ word: "independently", meanings: [wikt("independently", "0506322a")] });
  check("1 external saved meaning: heading routes internally to its exact id", J(l.heading) === J({ word: "independently", meaning: "wikt:independently:adv:0506322a" }) && !J(l).includes("wiktionary.org"), J(l));
  const two = groupDictionaryLinks({ word: "w", meanings: [wikt("w", "a"), wikt("w", "b")] });
  check("1 several external meanings: word-level heading, each meaning has its exact internal route", J(two.heading) === J({ word: "w" }) && J(Object.keys(two.meaningRoutes)) === J(["wikt:w:adv:a", "wikt:w:adv:b"]) && !J(two).includes("wiktionary.org"), J(two));
}
{
  // 4. mixed MW + external
  const m = groupDictionaryLinks({ word: "x", meanings: [mw("x", 1), mw("x", 2), wikt("x", "a")] });
  check("4 mixed group: heading word-level; the MW and the external meanings all route internally and exactly", J(m.heading) === J({ word: "x" }) && J(Object.keys(m.meaningRoutes)) === J(["mw:x:verb:1", "mw:x:verb:2", "wikt:x:adv:a"]) && m.meaningRoutes["wikt:x:adv:a"].meaning === "wikt:x:adv:a", J(m));
  const two = groupDictionaryLinks({ word: "x", meanings: [mw("x", 1), wikt("x", "a")] });
  check("4 mixed group of two: word-level heading, both exact routes", J(two.heading) === J({ word: "x" }) && Object.keys(two.meaningRoutes).length === 2, J(two));
}
{
  // 5. the preview fixture word
  const ext = groupDictionaryLinks({ word: "substantial", meanings: [wikt("substantial", "z")] });
  check("5 saved external `substantial` routes exactly (the saved-source view wins over the fixture)", J(ext.heading) === J({ word: "substantial", meaning: "wikt:substantial:adv:z" }), J(ext));
  const foreign = groupDictionaryLinks({ word: "substantial", meanings: [mw("substantial", 1, "adjective")] });
  check("fixture word with a foreign MW id stays word-level (cannot resolve, must not hide the entry)", J(foreign.heading) === J({ word: "substantial" }), J(foreign));
  const own = groupDictionaryLinks({ word: "substantial", meanings: [{ ...mw("substantial", 1, "adjective"), id: "substantial-adj-1" }] });
  check("fixture word with its own id opens that exact meaning", J(own.heading) === J({ word: "substantial", meaning: "substantial-adj-1" }), J(own));
}

// ---- source checks (the .tsx surfaces cannot be imported by the Node loader) --------------------------------------------------------------------
const read = (path) => readFileSync(resolve(ROOT, path), "utf8").split("\r\n").join("\n");
const count = (text, needle) => text.split(needle).length - 1;

const page = read("src/app/my-words/page.tsx");
check("My Words: headword and meaning links come from groupDictionaryLinks and are always internal (no source URL, no new tab)", page.includes("groupDictionaryLinks(group)") && page.includes('href={{ pathname: "/dictionary", query: links.heading }}') && page.includes("links.meaningRoutes[item.id]") && !page.includes("source!.url") && !page.includes('target: "_blank"'));
check("My Words: remove, grouping key, source note, VI and status marks are untouched; headword appears once", page.includes("removeWord(item.id)") && page.includes("${item.word.trim().toLocaleLowerCase()}|${item.partOfSpeech") && page.includes("<SourceNote source={item.source} />") && page.includes("item.definitionVi") && page.includes('aria-label="New"') && page.includes('aria-label="Review"') && count(page, "capitalizeFirst(group.word)") === 1);



console.log(`\nmy-words-links: ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
