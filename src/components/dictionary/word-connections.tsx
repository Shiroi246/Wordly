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
        <h2 className="text-section-heading font-semibold tracking-tight text-foreground">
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
                  className="inline-flex min-h-11 cursor-pointer items-center rounded-md px-1 py-0.5 -mx-1 text-control font-semibold text-foreground transition-colors hover:bg-primary-subtle hover:text-primary focus-visible:bg-primary-subtle focus-visible:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                >
                  {item.word}
                </button>
                <span className="text-metadata text-muted-foreground italic">
                  · {item.partOfSpeech}
                </span>
              </div>
              <p className="text-support text-foreground">{item.definition}</p>
              {language === "VI" && (
                <p className="text-support text-muted-foreground">
                  {item.definitionVi}
                </p>
              )}
            </div>
          </div>
        ))}
      </div>
      {notice && (
        <p className="text-support text-muted-foreground" role="status">
          {notice}
        </p>
      )}
    </section>
  );
}
