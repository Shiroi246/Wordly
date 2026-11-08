// Loads Wordly TypeScript modules that Node's built-in type stripping cannot link, for offline scripts.
//
// `src/data/practice-session.ts` and `src/lib/guest-storage.ts` import a type (`SavedWordItem`) as if it were a
// value, which a TypeScript compiler elides but type stripping cannot. So they are transpiled with the
// TypeScript package that is already a devDependency (type-only imports are dropped) and imported from a
// generated file under node_modules/.cache (so package imports such as "react" still resolve; nothing there is
// tracked). The caller must have registered scripts/ts-loader.mjs first: it resolves "@/..." for the module's own
// imports.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import ts from "typescript";

export async function loadTranspiled(root, relativePath) {
  const source = readFileSync(resolve(root, relativePath), "utf8");
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  const dir = resolve(root, "node_modules/.cache/wordly-scripts");
  mkdirSync(dir, { recursive: true });
  const path = resolve(dir, `${relativePath.replace(/[^\w]+/g, "-")}.mjs`);
  writeFileSync(path, js);
  return import(pathToFileURL(path).href);
}

export const loadPracticeSession = (root) => loadTranspiled(root, "src/data/practice-session.ts");
