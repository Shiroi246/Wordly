export type LanguageMode = "EN" | "VI";
export type PronunciationAccent = "US" | "UK";

export interface Meaning {
  id: string;
  definition: string;
  definitionVi: string;
  labels: string[];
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

