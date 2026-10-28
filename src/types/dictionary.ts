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

export interface SavedWordItem {
  id: string;
  word: string;
  partOfSpeech: string;
  definition: string;
  definitionVi?: string;
  example?: string;
  exampleVi?: string;
  dateAdded: string;
  sourceWord?: string;
  listIds?: string[]; // Reserved for future lists/collections
  // Learning state. Absent is treated as false; never required.
  hasPracticed?: boolean;
  needsAnotherLook?: boolean;
}
