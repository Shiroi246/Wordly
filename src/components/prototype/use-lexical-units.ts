"use client";

import { useEffect, useState } from "react";
import type { LexicalUnit } from "@/lib/reading/lexical-unit";
import type { WordSelection } from "./use-contextual-sense";

type Loaded = { key: string; units: LexicalUnit[] };

/**
 * Verified Merriam-Webster lexical units that contain the selected word (or start the selected span).
 * Discovery only: it never changes the learner's selection. A failure is just "no units".
 */
export function useLexicalUnits(selection: WordSelection | null) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const surface = selection?.surface;
  const sentence = selection?.sentence;
  const index = selection?.span[0];
  const end = selection?.span[1];
  const key = surface === undefined ? null : `${sentence}|${index}|${end}`;

  useEffect(() => {
    if (key === null || surface === undefined || sentence === undefined || index === undefined) return;
    const controller = new AbortController();
    fetch(`/api/dictionary/${encodeURIComponent(surface)}?units=1&index=${index}${end !== undefined && end > index ? `&end=${end}` : ""}&sentence=${encodeURIComponent(sentence)}`, { signal: controller.signal })
      .then((response) => response.json())
      .then((data: { units?: LexicalUnit[] }) => (Array.isArray(data.units) ? data.units : []))
      .catch(() => [] as LexicalUnit[])
      .then((units) => {
        if (!controller.signal.aborted) setLoaded({ key, units });
      });
    return () => controller.abort();
  }, [key, surface, sentence, index, end]);

  const ready = key !== null && loaded?.key === key;
  return { loading: key !== null && !ready, units: ready ? loaded.units : [] };
}
