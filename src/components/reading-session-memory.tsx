"use client";

import { createContext, useContext, useLayoutEffect, useState, type ReactNode } from "react";

const ReadingMemory = createContext<Map<string, unknown> | null>(null);

/** Transient route-roundtrip state. The enclosing account boundary discards it on owner changes;
 * a reload discards it too. Nothing is written to learning storage or inferred from My Words. */
export function ReadingSessionMemory({ children }: { children: ReactNode }) {
  const [memory] = useState(() => new Map<string, unknown>());
  return <ReadingMemory.Provider value={memory}>{children}</ReadingMemory.Provider>;
}

export function useReadingSessionValue<T>(key: string, initial: () => T) {
  const memory = useContext(ReadingMemory);
  const [value, setValue] = useState<T>(() => memory?.has(key) ? memory.get(key) as T : initial());
  useLayoutEffect(() => { memory?.set(key, value); }, [memory, key, value]);
  return [value, setValue] as const;
}
