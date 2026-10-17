export type LanguageMode = "EN" | "VI";

export type LearningStatus =
  | "NEW"
  | "LEARNING"
  | "PRACTICING"
  | "STRONG"
  | "MASTERED"
  | "NEEDS_REVIEW";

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
  status?: LearningStatus;
}

export interface LearnAttempt {
  explanation?: {
    provided: boolean;
    text?: string;
  };
  sentence?: {
    provided: boolean;
    text?: string;
  };
}
