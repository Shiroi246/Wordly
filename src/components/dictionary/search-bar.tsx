"use client";

import { useState } from "react";
import { Search } from "lucide-react";

export function SearchBar() {
  const [searchTerm, setSearchTerm] = useState("substantial");
  const [notice, setNotice] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchTerm.trim().toLowerCase() !== "substantial") {
      setNotice("Prototype preview: only 'substantial' is currently loaded in mock data.");
    } else {
      setNotice(null);
    }
  };

  return (
    <div className="w-full">
      <form onSubmit={handleSubmit} className="relative w-full">
        <label htmlFor="dictionary-search" className="sr-only">
          Search any English word
        </label>
        <div className="relative flex items-center">
          <Search className="absolute left-3.5 h-4 w-4 text-muted-foreground pointer-events-none" />
          <input
            id="dictionary-search"
            type="text"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              if (notice) setNotice(null);
            }}
            placeholder="Search any English word..."
            className="min-h-12 w-full rounded-md border border-border bg-surface-control py-2.5 pl-10 pr-4 text-body text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25 transition-colors"
          />
        </div>
      </form>
      {notice && (
        <p className="mt-2 text-support text-muted-foreground" role="status">
          {notice}
        </p>
      )}
    </div>
  );
}
