// WiktApi spike: normalise + filter Wiktionary candidates. Pure functions, no network, no Wordly production imports.
//
// Inputs are the two real WiktApi responses for one word:
//   definitions  GET /v1/en/word/{w}/definitions  -> definitions[]: { pos, lang_code, senses[]: { glosses, tags, examples } }
//   full         GET /v1/en/word/{w}              -> entries[]:     { senses[]: { glosses, raw_glosses, tags, topics, alt_of, form_of, links }, forms[] }
// Observed in the live data (and why both are needed):
//   - only `definitions` carries pos + lang_code (the full entry has neither),
//   - only the full entry carries alt_of / form_of (structured), topics (domain) and the raw gloss with qualifiers,
//     including "now rare", which is not in `tags`.
// The two lists have the same length and order in every captured case; if they ever differ, the full-entry extras are ignored.
//
// Every candidate keeps provenance. No Wordly meaning ids are created here.

const POS = {
  noun: "noun", verb: "verb", adj: "adjective", adv: "adverb", prep: "preposition", conj: "conjunction",
  pron: "pronoun", intj: "interjection", det: "determiner", num: "numeral", name: "proper noun",
  phrase: "phrase", prep_phrase: "prepositional phrase", particle: "particle", article: "article",
};

/** Labels seen in the live data. These are enough to drop a sense. */
const REJECT_TAGS_VERIFIED = new Set(["obsolete", "archaic"]);
/** Labels the filter also knows but that did NOT occur in any captured response: untested against real data. */
const REJECT_TAGS_UNVERIFIED = new Set(["misspelling", "nonstandard"]);
const DEPRIORITIZE_UNVERIFIED = new Set(["dated", "historical"]);
/** Tags that mean "this sense is only a pointer to another word", never an independent meaning. */
const POINTER_TAGS = new Set(["alt-of", "form-of", "alternative"]);
const POINTER_GLOSS = /^(alternative|obsolete|archaic|dated|nonstandard|informal|plural|singular|past|present|ellipsis|abbreviation|initialism|acronym|misspelling|synonym|short form|contraction)\b.*\b(of|for)\b\s+\S+/i;

export const ATTRIBUTION = {
  provider: "Wiktionary via WiktAPI.dev (data extracted by wiktextract, hosted by kaikki.org exports)",
  license: "CC BY-SA 4.0 and GFDL (Wiktionary:Copyrights); WiktAPI.dev states MIT for its code only",
  source: "https://en.wiktionary.org/wiki/",
};

const words = (text) => text.toLowerCase().match(/[a-z]+/g) ?? [];
const stem = (w) => w.slice(0, 5);

/** Leading "(computing, now rare)"-style qualifiers of a raw gloss. */
function leadingQualifiers(rawGloss) {
  const out = [];
  let rest = rawGloss ?? "";
  for (;;) {
    const match = /^\(([^)]*)\)\s*/.exec(rest);
    if (!match) break;
    out.push(...match[1].split(",").map((q) => q.trim().toLowerCase()).filter(Boolean));
    rest = rest.slice(match[0].length);
  }
  return out;
}

/**
 * @param {{ query: string, context?: string, definitions: any, full?: any }} input
 * @returns {{ found: boolean, status: string, otherLanguageEntries: number, candidates: any[], forms: { form: string, tags: string[] }[] }}
 */
export function normalizeWiktionary({ query, context = "", definitions, full }) {
  if (!definitions || definitions.status !== 200 || !definitions.body?.definitions) {
    return { found: false, status: definitions?.status === 404 ? "not-found (404)" : `unavailable (${definitions?.status ?? "no response"})`, otherLanguageEntries: 0, candidates: [], forms: [] };
  }
  const entries = definitions.body.definitions;
  const fullEntries = full?.status === 200 && full.body?.entries?.length === entries.length ? full.body.entries : null;
  const contextStems = new Set(words(context).map(stem));

  const candidates = [];
  const forms = [];
  let otherLanguageEntries = 0;

  entries.forEach((entry, entryIndex) => {
    if (entry.lang_code !== "en") { otherLanguageEntries++; return; }
    const fullEntry = fullEntries?.[entryIndex];
    // All listed forms (plural, alternative, ...): used to verify that a pointer is confirmed from the target side.
    for (const form of fullEntry?.forms ?? []) forms.push({ form: form.form, tags: form.tags ?? [] });

    entry.senses.forEach((sense, senseIndex) => {
      const extra = fullEntry?.senses?.[senseIndex] ?? {};
      // The two lists are joined by index; the gloss must agree or the extras are dropped.
      const aligned = !extra.glosses || JSON.stringify(extra.glosses) === JSON.stringify(sense.glosses);
      const e = aligned ? extra : {};
      const tags = sense.tags ?? [];
      const qualifiers = leadingQualifiers(e.raw_glosses?.[0]);
      const gloss = (sense.glosses ?? []).join(" — ");
      const altOf = (e.alt_of ?? []).map((x) => x.word).filter(Boolean);
      const formOf = (e.form_of ?? []).map((x) => x.word).filter(Boolean);

      const candidate = {
        provider: "wiktionary",
        via: "wiktapi",
        queried: query,
        headword: query,
        pos: POS[entry.pos] ?? entry.pos,
        posRaw: entry.pos,
        gloss,
        tags,
        qualifiers,
        topics: e.topics ?? [],
        examples: (sense.examples ?? []).filter((x) => x.type === "example").map((x) => x.text),
        quotations: (sense.examples ?? []).filter((x) => x.type !== "example").length,
        sourceSenseId: sense.id ?? e.id ?? null,
        pointer: null,
        relationship: null,
        attribution: ATTRIBUTION,
        verdict: "keep",
        reasons: [],
        enrichedFromFullEntry: Boolean(aligned && fullEntry),
      };

      // 1. Pointers are not independent meanings.
      if (altOf.length || formOf.length) {
        candidate.pointer = { kind: altOf.length ? "alt-of" : "form-of", targets: altOf.length ? altOf : formOf, structured: true };
      } else if (tags.some((t) => POINTER_TAGS.has(t)) || POINTER_GLOSS.test(gloss)) {
        candidate.pointer = { kind: "pointer-like", targets: [], structured: false };
      }
      if (candidate.pointer) { candidate.verdict = "pointer"; candidate.reasons.push(`pointer (${candidate.pointer.kind}${candidate.pointer.targets.length ? " -> " + candidate.pointer.targets.join(", ") : ", target not structured"})`); }

      // 2. Labels that make a sense wrong for a general learner.
      for (const tag of new Set([...tags, ...qualifiers])) {
        if (REJECT_TAGS_VERIFIED.has(tag)) { candidate.verdict = "reject"; candidate.reasons.push(`${tag} (label seen in live data)`); }
        else if (REJECT_TAGS_UNVERIFIED.has(tag)) { candidate.verdict = "reject"; candidate.reasons.push(`${tag} (label NOT seen in any captured response)`); }
      }
      // 3. De-prioritise: rare (only visible in the raw gloss qualifier), dated, historical.
      if (candidate.verdict === "keep") {
        if (qualifiers.some((q) => /\brare\b/.test(q))) { candidate.verdict = "deprioritize"; candidate.reasons.push('rare (only in the raw gloss qualifier, not in tags)'); }
        for (const tag of tags) if (DEPRIORITIZE_UNVERIFIED.has(tag)) { candidate.verdict = "deprioritize"; candidate.reasons.push(`${tag} (label NOT seen in any captured response)`); }
      }
      // 4. Domain-specific senses: only when the context supports the domain.
      if (candidate.verdict === "keep" && candidate.topics.length > 0) {
        const supported = candidate.topics.some((topic) => contextStems.has(stem(topic.replace(/-/g, " ").split(" ")[0])));
        if (!supported) { candidate.verdict = "reject"; candidate.reasons.push(`domain-specific (${[...new Set([qualifiers[0], ...candidate.topics.slice(0, 2)].filter(Boolean))].join(", ")}); the context does not support it`); }
      }
      // 5. A real, independent gloss.
      if (candidate.verdict === "keep" && (gloss.length < 12 || gloss.toLowerCase() === query.toLowerCase())) {
        candidate.verdict = "reject"; candidate.reasons.push("gloss is empty or just the word");
      }
      candidates.push(candidate);
    });
  });

  // A domain label cannot delete a word's last sense. If every English sense of the word was rejected only
  // for its domain label, the domain is the word's own field (e.g. "congestion charge" is a transport term),
  // so those senses are kept. Found on a real benchmark case; see spikes/wiktapi/README.md.
  if (!candidates.some((c) => c.verdict === "keep")) {
    for (const c of candidates) {
      if (c.verdict === "reject" && c.reasons.length > 0 && c.reasons.every((r) => r.startsWith("domain-specific"))) {
        c.verdict = "keep";
        c.reasons.push("kept: every English sense of this word carries a domain label, so the domain is the word's own field");
      }
    }
  }

  return { found: candidates.length > 0, status: candidates.length > 0 ? "found" : "no English entry", otherLanguageEntries, candidates, forms };
}
