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
        className="inline-flex items-center rounded border border-border px-2 py-0.5 text-xs font-medium text-muted-foreground bg-muted/40 hover:text-foreground hover:bg-muted transition-colors cursor-pointer focus:outline-none focus:ring-1 focus:ring-foreground"
      >
        {label}
      </button>

      {notice && (
        <span
          role="status"
          className="absolute left-0 top-full mt-1 z-20 whitespace-nowrap rounded border border-border bg-white px-2 py-1 text-[11px] text-foreground shadow-sm"
        >
          {notice}
        </span>
      )}
    </div>
  );
}

