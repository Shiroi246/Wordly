export type LanguageMode = "EN" | "VI";

export interface Meaning {
  id: string;
  definition: string;
  definitionVi: string;
  frequencyLabel: "Common meaning" | "Less common meaning";
  tags?: string[];
  example: string;
  exampleVi: string;
  collocations?: string[];
}

export interface WordConnection {
  id: string;
  word: string;
  partOfSpeech: string;
  definition: string;
  definitionVi: string;
}

export interface WordEntry {
  word: string;
  ipa: string;
  partOfSpeech: string;
  meanings: Meaning[];
  connections: WordConnection[];
  synonyms: string[];
}

/**
 * Where an exact sense came from, when it is not Merriam-Webster. Absent means Merriam-Webster
 * (existing `mw:*` ids are unchanged). The sense's own source-specific id is `SavedWordItem.id`;
 * senses from different dictionaries never share an id or are treated as the same sense.
 */
export interface SenseSource {
  provider: "wiktionary";
  /** The source entry (page) the sense belongs to, e.g. "greenspace". */
  entry: string;
  /** Page of that entry, for attribution. */
  url: string;
  /** License of the source text, e.g. "CC BY-SA 4.0". */
  license: string;
  licenseUrl: string;
}

export interface SavedWordItem {
  id: string;
  /** The dictionary form of the lexical unit (e.g. "greenspace"); `sourceWord` is what the Reading contained. */
  word: string;
  partOfSpeech: string;
  definition: string;
  definitionVi?: string;
  example?: string;
  exampleVi?: string;
  dateAdded: string;
  sourceWord?: string;
  /** Set for senses not from Merriam-Webster; keeps the source, entry, URL and license with the definition. */
  source?: SenseSource;
  listIds?: string[]; // Reserved for future lists/collections
  // Learning state. Absent is treated as false; never required.
  hasPracticed?: boolean;
  needsAnotherLook?: boolean;
}
