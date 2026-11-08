/**
 * AI enrichment for Merriam-Webster dictionary meanings.
 *
 * Server-side only. Adds a Vietnamese definition and 0-3 synonyms to each
 * existing MW sense. Merriam-Webster stays authoritative: senses are never
 * created, removed, reordered, or rewritten. Any failure, malformed output,
 * or missing API key returns the original entries unchanged.
 *
 * The same exact-sense boundary serves every English source Reading can resolve to: ordinary MW
 * senses, MW defined run-ons ("take place", "point out") and the bounded Wiktionary fallback senses.
 * Vietnamese is Wordly learning support attached to the exact sense it was produced from; it never
 * decides which sense or lexical unit a learner is looking at, and a failure leaves the sense with NO
 * Vietnamese (never a related sense's, a headword's, or a guess).
 *
 * Caching: only validated enrichment is cached, for 30 days. Each cache key is
 * built from the model, the prompt, and the request body (word, part of
 * speech, and MW sense data), so unchanged MW data reuses the stored result
 * and edited MW data or prompt text is re-enriched. Failed or invalid
 * responses throw inside the cached function and are never stored.
 */

import { unstable_cache } from "next/cache";

import { isAnthropicConfigured, requestClaudeText } from "@/lib/ai/anthropic";

import type { DictionaryEntry, DictionaryMeaning } from "./mw";

export const ENRICHMENT_MODEL = "claude-haiku-5-5";
const MAX_OUTPUT_TOKENS = 2048;
const REVALIDATE_SECONDS = 60 * 60 * 24 * 30;
const MAX_SYNONYMS = 2;
const MAX_VI_DEFINITION_LENGTH = 400;
const MAX_SYNONYM_LENGTH = 40;

const SYSTEM_PROMPT = `You enrich English dictionary senses for Vietnamese-speaking learners.

You receive one English headword and its numbered senses from Merriam-Webster, which is the authoritative source. For each sense return:
- definitionVi: a concise, natural Vietnamese translation of that sense's definition.
- synonyms: 0 to 2 English words or short phrases that a learner could use in place of this exact sense, with the same meaning and part of speech.

Rules:
- Return exactly one item per input sense, in the same order, with the same index. Never add, merge, drop, split, reorder, or rename senses.
- The definition is authoritative. Use examples, grammar, usage notes, and the phrase only to tell which meaning is meant.
- Translate the canonical definition, not the situation described in an example.
- Do not narrow, broaden, or negate a definition.
- If a phrase is given, the sense belongs to that phrasal verb. Translate and find synonyms for the phrase's meaning.
- Precision matters more than coverage. Include a synonym only if it helps a learner understand this exact sense.
- Do not include a word just because it could replace the target in one example or collocation.
- Do not include broader or narrower words, context-dependent alternatives, or phrases that shift the meaning.
- Prefer an empty synonyms array over any weak, loose, or uncertain candidate. Never include the headword itself or its inflected forms. Related or collocated words are not synonyms.
- Do not generate examples, definitions, collocations, word families, tags, or new senses.

Respond with JSON only, no prose and no code fence, in exactly this shape:
{"senses":[{"index":0,"definitionVi":"...","synonyms":["..."]}]}`;

export interface SenseEnrichment {
  definitionVi: string;
  synonyms: string[];
}

/** Where the English senses come from. Only the wording of the source note in the prompt differs. */
export type EnrichmentSource = "merriam-webster" | "wiktionary";

/**
 * Same rules, different source note. The Merriam-Webster prompt above is deliberately left untouched so
 * the cached enrichment of ordinary MW senses stays valid.
 */
const WIKTIONARY_SYSTEM_PROMPT = SYSTEM_PROMPT.replace(/Merriam-Webster/g, "Wiktionary");

/**
 * TEST SEAM ONLY. When set, entries are enriched by this function instead of the model, so offline checks
 * can prove which sense each Vietnamese string is attached to without any AI. It must return one item per
 * sense, in order; anything else is treated as a failure exactly like invalid model output.
 */
type TestTranslator = (entry: DictionaryEntry) => Promise<SenseEnrichment[]>;
let testTranslator: TestTranslator | null = null;
export function setEnrichmentTranslatorForTests(translator: TestTranslator | null): void {
  testTranslator = translator;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** The MW semantic data sent to the model for one entry, in sense order. */
function buildRequestPayload(entry: DictionaryEntry) {
  return {
    word: entry.word,
    partOfSpeech: entry.partOfSpeech,
    senses: entry.meanings.map((meaning, index) => ({
      index,
      definition: meaning.definition,
      examples: meaning.examples,
      ...(meaning.grammar ? { grammar: meaning.grammar } : {}),
      ...(meaning.usageNotes ? { usageNotes: meaning.usageNotes } : {}),
      ...(meaning.phrase ? { phrase: meaning.phrase } : {}),
    })),
  };
}

/** Validate one sense item; returns null on any structural or content problem. */
function parseSenseItem(
  item: unknown,
  position: number,
  headword: string
): SenseEnrichment | null {
  if (!isPlainObject(item) || item.index !== position) return null;

  const { definitionVi, synonyms } = item;
  if (typeof definitionVi !== "string") return null;
  const viText = definitionVi.trim();
  if (!viText || viText.length > MAX_VI_DEFINITION_LENGTH) return null;

  if (!Array.isArray(synonyms) || synonyms.length > MAX_SYNONYMS) return null;
  const head = headword.trim().toLowerCase();
  const cleaned: string[] = [];
  for (const synonym of synonyms) {
    if (typeof synonym !== "string") return null;
    const text = synonym.trim();
    if (!text || text.length > MAX_SYNONYM_LENGTH) return null;
    const lower = text.toLowerCase();
    if (lower === head || cleaned.some((kept) => kept.toLowerCase() === lower)) {
      continue;
    }
    cleaned.push(text);
  }

  return { definitionVi: viText, synonyms: cleaned };
}

/**
 * Parse model text into one enrichment per input sense. Returns null unless
 * the output has exactly `expectedCount` valid senses in order.
 */
function parseEnrichment(
  text: string,
  expectedCount: number,
  headword: string
): SenseEnrichment[] | null {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end <= start) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(text.slice(start, end + 1));
  } catch {
    return null;
  }

  if (!isPlainObject(parsed) || !Array.isArray(parsed.senses)) return null;
  if (parsed.senses.length !== expectedCount) return null;

  const result: SenseEnrichment[] = [];
  for (let position = 0; position < expectedCount; position++) {
    const sense = parseSenseItem(parsed.senses[position], position, headword);
    if (!sense) return null;
    result.push(sense);
  }
  return result;
}

/** Return a new entry with enrichment fields added. The input is not mutated. */
function mergeEnrichment(
  entry: DictionaryEntry,
  enrichment: SenseEnrichment[]
): DictionaryEntry {
  return {
    ...entry,
    meanings: entry.meanings.map(
      (meaning: DictionaryMeaning, index): DictionaryMeaning => ({
        ...meaning,
        definitionVi: enrichment[index].definitionVi,
        synonyms: enrichment[index].synonyms,
      })
    ),
  };
}

/**
 * One model request plus validation, cached for 30 days. Every argument is
 * part of the cache key. Throws on invalid output, so only validated results
 * are stored; the caller falls back to the MW entry.
 */
const getCachedEnrichment = unstable_cache(
  async (
    model: string,
    system: string,
    user: string,
    headword: string,
    expectedCount: number
  ): Promise<SenseEnrichment[]> => {
    // Runs only on a cache miss, so this shows when a model request is made.
    if (process.env.NODE_ENV === "development") {
      console.info(`[enrichment] computing ${headword}`);
    }
    const text = await requestClaudeText({
      model,
      system,
      user,
      maxTokens: MAX_OUTPUT_TOKENS,
    });
    const enrichment = parseEnrichment(text, expectedCount, headword);
    if (!enrichment) {
      throw new Error("invalid output");
    }
    return enrichment;
  },
  ["dictionary-enrichment"],
  { revalidate: REVALIDATE_SECONDS }
);

async function enrichEntry(entry: DictionaryEntry, source: EnrichmentSource): Promise<DictionaryEntry> {
  if (entry.meanings.length === 0) return entry;

  try {
    let enrichment: SenseEnrichment[];
    if (testTranslator) {
      enrichment = await testTranslator(entry);
      if (!Array.isArray(enrichment) || enrichment.length !== entry.meanings.length) throw new Error("invalid output");
    } else {
      enrichment = await getCachedEnrichment(
        ENRICHMENT_MODEL,
        source === "wiktionary" ? WIKTIONARY_SYSTEM_PROMPT : SYSTEM_PROMPT,
        JSON.stringify(buildRequestPayload(entry)),
        entry.word,
        entry.meanings.length
      );
    }
    return mergeEnrichment(entry, enrichment);
  } catch (error) {
    const reason = error instanceof Error ? error.message : "unknown error";
    console.warn(`Dictionary enrichment skipped for "${entry.word}": ${reason}`);
    return entry;
  }
}

/**
 * Enrich each entry's meanings. Always resolves with the same number of
 * entries; unenriched entries are returned as they were received.
 */
export async function enrichDictionaryEntries(
  entries: DictionaryEntry[],
  source: EnrichmentSource = "merriam-webster"
): Promise<DictionaryEntry[]> {
  if (!testTranslator && !isAnthropicConfigured()) return entries;
  return Promise.all(entries.map((entry) => enrichEntry(entry, source)));
}
