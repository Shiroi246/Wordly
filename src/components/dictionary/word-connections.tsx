"use client";

import { useState } from "react";
import { WordConnection, LanguageMode } from "@/types/dictionary";

interface WordConnectionsProps {
  connections: WordConnection[];
  language: LanguageMode;
}

export function WordConnections({
  connections,
  language,
}: WordConnectionsProps) {
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <section className="pt-6 pb-4 border-t border-border space-y-4">
      <div>
        <h2 className="text-lg sm:text-xl font-semibold tracking-tight text-foreground">
          Word family
        </h2>
      </div>

      <div className="divide-y divide-border/60">
        {connections.map((item) => (
          <div
            key={item.id}
            className="py-3 first:pt-0 last:pb-0"
          >
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setNotice(
                      `Dictionary lookup for "${item.word}" is unavailable in this preview.`
                    )
                  }
                  aria-label={`Look up word family item ${item.word} in Dictionary`}
                  className="inline-flex cursor-pointer items-center rounded-sm px-1 py-0.5 -mx-1 text-sm font-semibold text-foreground transition-colors hover:bg-muted/70 focus-visible:bg-muted/70 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-foreground"
                >
                  {item.word}
                </button>
                <span className="text-xs text-muted-foreground italic">
                  · {item.partOfSpeech}
                </span>
              </div>
              <p className="text-sm text-foreground">{item.definition}</p>
              {language === "VI" && (
                <p className="text-sm text-muted-foreground">
                  {item.definitionVi}
                </p>
              )}
            </div>
          </div>
        ))}
      </div>
      {notice && (
        <p className="text-xs text-muted-foreground" role="status">
          {notice}
        </p>
      )}
    </section>
  );
}
