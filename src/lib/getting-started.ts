export type GuideState = "new" | "reading" | "completed" | "skipped" | "returning";
export const guideKey = (owner: string | null) => `wordly_getting_started:v1:${owner ? `account:${owner}` : "guest"}`;
type Store = Pick<Storage, "getItem" | "setItem" | "key" | "length">;

export function readGuide(store: Store, owner: string | null): GuideState | null {
  const value = store.getItem(guideKey(owner));
  if (value === null) return null;
  // Unknown/corrupt versions must not restart onboarding for a returning learner.
  return ["new", "reading", "completed", "skipped", "returning"].includes(value) ? value as GuideState : "returning";
}

function hasPriorVisit(store: Store): boolean {
  for (let i = 0; i < store.length; i++) {
    const key = store.key(i) ?? "";
    // Presence, including an empty saved collection, is prior-use evidence.
    // Never inspect another account's preferences or infer newness from empty data.
    if (/^wordly[_:]/.test(key) && !key.startsWith("wordly_getting_started:") && !key.startsWith("wordly_account:") && !key.startsWith("wordly_conflict_backup:")) return true;
  }
  return false;
}

export function initializeGuide(store: Store, session: Store, owner: string | null, path: string): GuideState {
  const existing = readGuide(store, owner);
  if (existing) return existing;
  // No cloud onboarding preference exists. Unclassified signed-in users may be
  // returning on a new device, so suppress rather than guessing from their data.
  const state = owner || path !== "/" || hasPriorVisit(store) || hasPriorVisit(session) ? "returning" : "new";
  store.setItem(guideKey(owner), state);
  return state;
}

export function advanceGuide(store: Store, owner: string | null, next: "reading" | "completed" | "skipped") {
  const state = readGuide(store, owner);
  if (state !== "new" && state !== "reading") return;
  store.setItem(guideKey(owner), next);
}
