// WiktApi spike: provider routing prototype. NOT wired into production lookup.
//
//   MW lookup -> independent usable meaning?  yes: STOP.   no: WiktApi -> normalise/filter -> usable candidates, or a safe no-result.
//
// MW and WiktApi are injected so the spike can run on captured real data. Nothing here is lexical-specific:
// the only word-level data used comes from the providers' own metadata (alt_of, forms, tags, topics).
import { normalizeWiktionary } from "./normalize.mjs";

/**
 * Does MW give this surface form an independent usable meaning?
 *  - an entry with at least one real definition  -> yes
 *  - a defined run-on (`dros`) entry             -> yes (it is its own lexical item with its own senses)
 *  - an undefined run-on (`uros`, `derived`)     -> NO: the word exists but has no meaning of its own
 *  - not found                                   -> NO
 */
export function classifyMw(result) {
  if ("entries" in result) {
    const usable = result.entries.filter((entry) => entry.meanings.some((meaning) => meaning.definition));
    if (usable.length > 0) {
      return { usable: true, reason: usable.some((e) => e.definedRunOn) ? "defined run-on (dros) with its own senses" : "entry with its own senses" };
    }
  }
  if (result.derived) return { usable: false, reason: `undefined run-on (uro) of "${result.derived.parent.word}": the word exists but has no independent meaning` };
  return { usable: false, reason: "not found" };
}

/** Normalise one WiktApi word and follow a verified structured alternative-form link, one hop only. */
export async function wiktionaryFallback(surface, wiktFetch, context = "") {
  const first = normalizeWiktionary({ query: surface, context, ...(await wiktFetch(surface)) });
  const notes = [];
  const usable = [];
  const rejected = [];
  // Inventory for noise accounting: every English sense seen, on the queried word and on any followed target.
  const inventory = { queried: first.candidates.length, followed: [] };

  for (const candidate of first.candidates) {
    if (candidate.verdict === "keep" || candidate.verdict === "deprioritize") { (candidate.verdict === "keep" ? usable : rejected).push(candidate); continue; }
    if (candidate.verdict === "pointer" && candidate.pointer?.structured) {
      // A verified alternative form may resolve to its canonical lexical item. Never guess a target.
      for (const target of candidate.pointer.targets) {
        const raw = await wiktFetch(target);
        const resolved = normalizeWiktionary({ query: target, context, ...raw });
        inventory.followed.push({ target, senses: resolved.candidates.length, found: resolved.found });
        // Verified = the target entry itself lists this surface among its forms (alternative, plural, ...).
        const reciprocal = resolved.forms.some((f) => f.form.toLowerCase() === surface.toLowerCase());
        const adopted = resolved.candidates.filter((c) => c.verdict === "keep");
        if (adopted.length === 0) {
          candidate.reasons.push(`target "${target}" has no usable English sense (${resolved.found ? "only rejected/pointer senses" : resolved.status})`);
          rejected.push(candidate);
          continue;
        }
        for (const c of adopted) {
          usable.push({ ...c, queried: surface, headword: target, relationship: { kind: candidate.pointer.kind, structured: true, reciprocal, via: `${candidate.pointer.kind === "alt-of" ? "alt_of" : "form_of"} on "${surface}"${reciprocal ? ` and "${target}" lists "${surface}" among its forms` : ""}` } });
        }
        for (const c of resolved.candidates.filter((x) => x.verdict !== "keep")) rejected.push({ ...c, queried: surface, headword: target });
        notes.push(`"${surface}" is ${candidate.pointer.kind === "alt-of" ? "an alternative form" : "an inflected form"} of "${target}"${reciprocal ? " (verified in both directions)" : " (one direction only)"}`);
      }
      continue;
    }
    rejected.push(candidate);
  }
  return { found: first.found, status: first.status, otherLanguageEntries: first.otherLanguageEntries, usable, rejected, notes, inventory };
}

/**
 * @param {string} surface
 * @param {{ mwLookup: (s: string) => Promise<any>, wiktFetch: (w: string) => Promise<any>, context?: string }} deps
 */
export async function routeLookup(surface, { mwLookup, wiktFetch, context = "" }) {
  const mw = classifyMw(await mwLookup(surface));
  if (mw.usable) return { surface, provider: "mw", verdict: "STOP_AT_MW", mw, wikt: null };
  const wikt = await wiktionaryFallback(surface, wiktFetch, context);
  return { surface, provider: wikt.usable.length > 0 ? "wiktionary" : "none", verdict: wikt.usable.length > 0 ? "FALLBACK_USABLE" : "NO_USABLE_FALLBACK", mw, wikt };
}
