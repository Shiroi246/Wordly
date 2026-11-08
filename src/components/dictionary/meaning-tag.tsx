"use client";

import { useState } from "react";

export type TagCategory = "topic" | "register" | "learning-track" | "academic" | "general";

interface MeaningTagProps {
  label: string;
  category?: TagCategory;
}

export function MeaningTag({ label, category = "general" }: MeaningTagProps) {
  const [notice, setNotice] = useState<string | null>(null);

  const handleClick = () => {
    setNotice(`Tag discovery for "${label}" will be available in a future phase.`);
    setTimeout(() => {
      setNotice(null);
    }, 3000);
  };

  return (
    <div className="relative inline-block">
      <button
        type="button"
        onClick={handleClick}
        title={`Explore words tagged with ${label}`}
        aria-label={`Tag: ${label}`}
        data-category={category}
        className="group inline-flex min-h-11 cursor-pointer items-center justify-center rounded-md px-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
      >
        <span className="inline-flex min-h-7 items-center rounded-md border border-primary/30 bg-primary-subtle px-2.5 py-1 text-control font-medium text-primary transition-colors group-hover:border-primary/50 group-hover:bg-surface-control group-focus-visible:border-primary group-focus-visible:bg-primary-subtle group-focus-visible:text-primary">
          {label}
        </span>
      </button>

      {notice && (
        <span
          role="status"
          className="absolute left-0 top-full z-20 mt-1 block w-max max-w-80 whitespace-normal rounded border border-border bg-surface px-2 py-1 text-metadata text-foreground shadow-sm"
        >
          {notice}
        </span>
      )}
    </div>
  );
}
