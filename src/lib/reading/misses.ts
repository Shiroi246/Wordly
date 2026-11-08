import type { TaskResult } from "./practice";

/**
 * Local-only record of Practice misses, kept apart from saved words so My Words
 * is unaffected. It exists so a later Quick Review can use it; there is no
 * scheduling or spaced repetition here.
 */
export const MISSES_STORAGE_KEY = "wordly_prototype_misses";

export interface MissRecord {
  meaningId: string;
  kind: TaskResult["kind"];
  at: string;
}

export function recordMisses(results: TaskResult[]): void {
  const misses = results.filter((result) => !result.correct);
  if (typeof window === "undefined" || misses.length === 0) return;
  try {
    const existing: MissRecord[] = JSON.parse(localStorage.getItem(MISSES_STORAGE_KEY) ?? "[]");
    const at = new Date().toISOString();
    const added = misses.map((miss) => ({ meaningId: miss.meaningId, kind: miss.kind, at }));
    localStorage.setItem(MISSES_STORAGE_KEY, JSON.stringify([...(Array.isArray(existing) ? existing : []), ...added]));
  } catch {
    // Storage unavailable or full; misses are best-effort.
  }
}
