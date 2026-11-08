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
        <h2 className="text-section-heading font-semibold tracking-tight text-foreground">
          Synonym
        </h2>
      </div>

      <ul className="flex flex-wrap gap-x-3 gap-y-1 pt-1 text-support text-foreground/80">
        {synonyms.map((synonym) => (
          <li key={synonym}>
            <button
              type="button"
              onClick={() =>
                setNotice(
                  `Dictionary lookup for "${synonym}" is unavailable in this preview.`
                )
              }
              className="inline-flex min-h-11 cursor-pointer items-center rounded-md border border-border/70 bg-surface-control px-3 py-1 text-control text-foreground/80 transition-colors hover:border-border-strong hover:bg-surface-subtle hover:text-foreground focus-visible:border-border-strong focus-visible:bg-surface-subtle focus-visible:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
              aria-label={`Look up synonym ${synonym} in Dictionary`}
            >
              {synonym}
            </button>
          </li>
        ))}
      </ul>
      {notice && (
        <p className="text-support text-muted-foreground" role="status">
          {notice}
        </p>
      )}
    </section>
  );
}
