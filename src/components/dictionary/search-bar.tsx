"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";

interface SearchBarProps {
  initialWord?: string;
}

// The parent remounts this component (via key) when the URL word changes, so
// the input always reflects the current lookup after refresh, back, or a
// suggestion click.
export function SearchBar({ initialWord = "" }: SearchBarProps) {
  const router = useRouter();
  const [searchTerm, setSearchTerm] = useState(initialWord);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const term = searchTerm.trim();
    if (!term) return;
    router.push(`/dictionary?word=${encodeURIComponent(term)}`);
  };

  return (
    <form onSubmit={handleSubmit} className="relative w-full" role="search">
      <label htmlFor="dictionary-search" className="sr-only">
        Search any English word
      </label>
      <div className="relative flex items-center">
        <Search className="absolute left-3.5 h-4 w-4 text-muted-foreground pointer-events-none" />
        <input
          id="dictionary-search"
          type="search"
          enterKeyHint="search"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="English word..."
          className="min-h-12 w-full rounded-md border border-border bg-surface-control py-2.5 pl-10 pr-24 text-body text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25 transition-colors"
        />
        <button
          type="submit"
          disabled={!searchTerm.trim()}
          className="absolute right-0 min-h-12 rounded-r-md px-4 text-control font-medium text-primary hover:bg-primary-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-default disabled:text-muted-foreground disabled:hover:bg-transparent"
        >
          Search
        </button>
      </div>
    </form>
  );
}
