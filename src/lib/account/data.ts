import type { SavedWordItem } from "@/types/dictionary";
import { parsePersonalPassages, type PersonalPassage } from "@/lib/reading/personal-passages";

export interface LearningData { words: SavedWordItem[]; passages: PersonalPassage[] }
export interface LocalAccount { data: LearningData; revision: number; dirty: boolean }
export const emptyData = (): LearningData => ({ words: [], passages: [] });
export function parseLearningData(value: unknown): LearningData {
  if (!value || typeof value !== "object") throw new Error("Invalid learning data");
  const v = value as LearningData;
  if (!Array.isArray(v.words) || v.words.length > 5000 || !Array.isArray(v.passages)) throw new Error("Invalid learning data");
  const ids = new Set<string>();
  for (const w of v.words) {
    if (!w || [w.id, w.word, w.partOfSpeech, w.definition, w.dateAdded].some(s => typeof s !== "string" || !s.trim()) || ids.has(w.id)) throw new Error("Invalid saved meaning");
    ids.add(w.id);
    for (const key of ["definitionVi", "example", "exampleVi", "sourceWord", "reviewDueAt", "lastReviewedAt"] as const) {
      if (w[key] !== undefined && typeof w[key] !== "string") throw new Error("Invalid meaning field");
    }
    if (w.reviewStep !== undefined && (!Number.isInteger(w.reviewStep) || w.reviewStep < 0 || w.reviewStep > 5)) throw new Error("Invalid review step");
    if ([w.hasPracticed, w.needsAnotherLook].some(b => b !== undefined && typeof b !== "boolean")) throw new Error("Invalid learning flag");
    if (w.senseOrigin !== undefined && !["authored", "context-resolved", "learner-selected", "ai-selected"].includes(w.senseOrigin)) throw new Error("Invalid sense provenance");
    if (w.source && (w.source.provider !== "wiktionary" || [w.source.entry, w.source.url, w.source.license, w.source.licenseUrl].some(s => typeof s !== "string"))) throw new Error("Invalid source");
  }
  parsePersonalPassages(JSON.stringify(v.passages));
  // Match the database's UTF-8 payload bound, not JS string length.
  if (new TextEncoder().encode(JSON.stringify(v)).length > 2_000_000) throw new Error("Learning data exceeds the account storage limit");
  return { words: v.words, passages: v.passages };
}
export function parseLocalAccount(raw: string | null): LocalAccount {
  if (raw === null) return { data: emptyData(), revision: 0, dirty: false };
  const v = JSON.parse(raw);
  if (!v || !Number.isSafeInteger(v.revision) || v.revision < 0 || typeof v.dirty !== "boolean") throw new Error("Unreadable account data; original data left untouched");
  return { data: parseLearningData(v.data), revision: v.revision, dirty: v.dirty };
}
export function mergeGuest(account: LearningData, guest: LearningData): LearningData {
  const words = new Set(account.words.map(w => w.id));
  const passages = new Set(account.passages.map(p => p.id));
  return parseLearningData({ words: [...account.words, ...guest.words.filter(w => !words.has(w.id))], passages: [...account.passages, ...guest.passages.filter(p => !passages.has(p.id))] });
}

export interface CloudAccount { data: LearningData; revision: number }
export interface SyncPort { read(): Promise<CloudAccount>; write(data: LearningData, revision: number): Promise<number> }
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object") return `{${Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([k,v]) => `${JSON.stringify(k)}:${canonical(v)}`).join(",")}}`;
  return JSON.stringify(value);
}
/** Compare-and-swap snapshots preserve deletions. Conflicts never merge implicitly. */
export async function syncAccount(port: SyncPort, readLocal: () => LocalAccount, saveLocal: (v: LocalAccount) => void, isCurrent: () => boolean) {
  const cloud = await port.read();
  if (!isCurrent()) return;
  let local = readLocal();
  const equal = (a: LearningData, b: LearningData) => canonical(a) === canonical(b);
  if (!local.dirty || equal(local.data, cloud.data)) {
    saveLocal({ data: cloud.data, revision: cloud.revision, dirty: false }); return;
  }
  if (local.revision !== cloud.revision) throw new Error("CONFLICT");
  const sent = local;
  const revision = await port.write(sent.data, sent.revision);
  if (!isCurrent()) return;
  local = readLocal();
  // Edits made during the request remain pending against the newly acknowledged revision.
  saveLocal({ ...local, revision, dirty: !equal(local.data, sent.data) });
}
