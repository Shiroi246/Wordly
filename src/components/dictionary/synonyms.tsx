"use client";

import { useState } from "react";

interface SynonymsProps {
  synonyms: string[];
}

export function Synonyms({ synonyms }: SynonymsProps) {
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <section className="pt-6 pb-2 border-t border-border space-y-3">
      <div>
        <h2 className="text-lg sm:text-xl font-semibold tracking-tight text-foreground">
          Synonym
        </h2>
      </div>

      <ul className="flex flex-wrap gap-x-3 gap-y-1 pt-1 text-sm text-foreground/80">
        {synonyms.map((synonym) => (
          <li key={synonym}>
            <button
              type="button"
              onClick={() =>
                setNotice(
                  `Dictionary lookup for "${synonym}" is unavailable in this preview.`
                )
              }
              className="inline-flex cursor-pointer items-center rounded-md border border-border bg-white px-2 py-0.5 text-foreground/80 transition-colors hover:bg-muted/60 hover:text-foreground focus-visible:bg-muted/60 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-foreground"
              aria-label={`Look up synonym ${synonym} in Dictionary`}
            >
              {synonym}
            </button>
          </li>
        ))}
      </ul>
      {notice && (
        <p className="text-xs text-muted-foreground" role="status">
          {notice}
        </p>
      )}
    </section>
  );
}
