"use client";

import { useSavedWordsError } from "@/lib/guest-storage";

export function StorageNotice() {
  const error = useSavedWordsError();
  if (!error) return null;

  return (
    <div role="alert" className="border-b border-border bg-surface px-4 py-3 text-support text-foreground">
      <p className="mx-auto max-w-3xl">{error}</p>
    </div>
  );
}
