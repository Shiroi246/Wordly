import type { SavedWordItem } from "@/types/dictionary";
const DAY = 86_400_000;
const INTERVALS = [2, 4, 7, 14, 30];
export function isReviewReady(item: SavedWordItem, now = Date.now()): boolean {
  const due = Date.parse(item.reviewDueAt ?? "");
  return !Number.isFinite(due) || due <= now;
}
export function nextReviewDate(items: SavedWordItem[]): string | null {
  return items.map(i => i.reviewDueAt).filter((d): d is string => typeof d === "string" && Number.isFinite(Date.parse(d))).sort((a, b) => Date.parse(a) - Date.parse(b))[0] ?? null;
}
/** Initial intervals are a simple product policy, not a proficiency estimate. */
export function scheduleReview(item: SavedWordItem, success: boolean, now = Date.now()) {
  const currentStep = Number.isInteger(item.reviewStep) && item.reviewStep! >= 0 ? Math.min(item.reviewStep!, INTERVALS.length - 1) : 0;
  // Rehearsing early or succeeding after a miss in this round cannot inflate the interval.
  if (success && !isReviewReady(item, now)) return { lastReviewedAt: new Date(now).toISOString() };
  const step = success ? currentStep : 0;
  return {
    lastReviewedAt: new Date(now).toISOString(),
    reviewDueAt: new Date(now + (success ? INTERVALS[step] : 1) * DAY).toISOString(),
    reviewStep: success ? Math.min(step + 1, INTERVALS.length - 1) : 0,
  };
}
