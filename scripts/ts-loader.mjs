// Node ESM resolve hook so scripts can import Wordly's TypeScript source as-is.
// Node strips the types itself; this only resolves "@/..." and extensionless
// relative imports the way the Next/TS build does. It changes no source files.
import { existsSync } from "node:fs";
import { dirname, resolve as resolvePath } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const SRC = resolvePath(dirname(fileURLToPath(import.meta.url)), "..", "src");
const CANDIDATES = ["", ".ts", "/index.ts"];

function withExtension(base) {
  for (const suffix of CANDIDATES) {
    const path = base + suffix;
    if (existsSync(path) && /\.ts$/.test(path)) return pathToFileURL(path).href;
  }
  return null;
}

export async function resolve(specifier, context, nextResolve) {
  let base = null;
  if (specifier.startsWith("@/")) {
    base = resolvePath(SRC, specifier.slice(2));
  } else if (
    specifier.startsWith(".") &&
    context.parentURL?.startsWith("file:") &&
    !/\.\w+$/.test(specifier)
  ) {
    base = resolvePath(dirname(fileURLToPath(context.parentURL)), specifier);
  }
  // Next ships CJS subpaths such as "next/cache" without an extension.
  if (/^next\/[\w-]+$/.test(specifier)) {
    return nextResolve(`${specifier}.js`, context);
  }
  const url = base && withExtension(base);
  return url ? { url, shortCircuit: true } : nextResolve(specifier, context);
}
