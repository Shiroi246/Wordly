import type { DictionaryEntry, DictionaryMeaning } from "./mw";

/**
 * Note senses: senses Merriam-Webster defines ONLY inside a usage or sense note ("used to describe what often
 * happens ..."). Normalisation used to drop them because they have no plain definition text, which removed
 * legitimate, semantically distinct senses (for example `tend` = be likely to) before the resolver ever saw them.
 *
 * They are kept in `DictionaryEntry.noteSenses`, NOT in `meanings`, because exact-sense ids are positional over
 * `meanings`: inserting them there would silently re-number every later sense and break saved items. Keeping
 * them apart leaves every existing id exactly as it was; a note sense has its own id namespace
 * (`mw:{word}:{pos}:n{k}`, k counted per word + part of speech in source order).
 *
 * This is the ONE place that decides the order and the ids of an entry's senses, so the Dictionary page,
 * Reading and the phrasal-verb lookup cannot drift apart.
 */
export interface PlacedMeaning {
  meaning: DictionaryMeaning;
  /** The exact-sense id. Regular senses keep their positional id; note senses get `n{k}`. */
  id: string;
  /** True for a sense recovered from a usage or sense note. */
  note: boolean;
}

export interface IdCounters {
  /** Regular senses seen so far, per counter key. */
  positions: Map<string, number>;
  /** Note senses seen so far, per counter key. */
  notes: Map<string, number>;
}

export const newIdCounters = (): IdCounters => ({ positions: new Map(), notes: new Map() });

/**
 * The entry's senses in display order with their ids. Regular senses come in source order. Note senses are
 * placed after the plain senses of the entry and before its phrasal verbs, and a phrasal verb's own note senses
 * after that phrasal verb's plain senses, so a phrasal-verb section is never interrupted by a plain sense.
 *
 * `counterKey` is what position is counted over (Reading: word + part of speech; the Dictionary page: part of
 * speech); `idBase` is the id prefix (`word:pos`). Counters carry across the entries of one lookup.
 */
export function placeMeanings(entry: DictionaryEntry, counterKey: string, idBase: string, counters: IdCounters): PlacedMeaning[] {
  const notes = entry.noteSenses ?? [];
  const noteBase = counters.notes.get(counterKey) ?? 0;
  counters.notes.set(counterKey, noteBase + notes.length);
  const noteId = (index: number) => `mw:${idBase}:n${noteBase + index + 1}`;

  const order: Array<{ meaning: DictionaryMeaning; note: number | null }> = [];
  const placed = new Set<number>();
  const flush = (accept: (meaning: DictionaryMeaning) => boolean) => {
    notes.forEach((meaning, index) => {
      if (placed.has(index) || !accept(meaning)) return;
      placed.add(index);
      order.push({ meaning, note: index });
    });
  };

  const regular = entry.meanings;
  regular.forEach((meaning, i) => {
    // Plain senses of the entry end where its first phrasal verb starts: the entry's own note senses go there.
    if (meaning.phrase !== undefined && regular[i - 1]?.phrase === undefined) flush((note) => note.phrase === undefined);
    order.push({ meaning, note: null });
    // A phrasal verb's note senses follow its plain senses.
    if (meaning.phrase !== undefined && regular[i + 1]?.phrase !== meaning.phrase) flush((note) => note.phrase === meaning.phrase);
  });
  flush((note) => note.phrase === undefined);
  flush(() => true);

  return order.map(({ meaning, note }) => {
    if (note !== null) return { meaning, id: noteId(note), note: true };
    const position = (counters.positions.get(counterKey) ?? 0) + 1;
    counters.positions.set(counterKey, position);
    return { meaning, id: meaning.id ?? `mw:${idBase}:${position}`, note: false };
  });
}
