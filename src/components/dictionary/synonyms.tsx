interface SynonymsProps {
  synonyms: string[];
}

export function Synonyms({ synonyms }: SynonymsProps) {
  return (
    <section className="pt-6 pb-2 border-t border-border space-y-3">
      <div>
        <h2 className="text-lg sm:text-xl font-semibold tracking-tight text-foreground">
          Synonyms
        </h2>
        <p className="text-sm text-muted-foreground mt-0.5">
          Words with related or overlapping meanings
        </p>
      </div>

      <div className="flex flex-wrap gap-2 pt-1">
        {synonyms.map((synonym) => (
          <button
            key={synonym}
            type="button"
            className="inline-flex items-center rounded-md border border-border bg-white px-3 py-1.5 text-sm font-medium text-foreground hover:bg-muted transition-colors focus:outline-none focus:ring-1 focus:ring-foreground"
          >
            {synonym}
          </button>
        ))}
      </div>
    </section>
  );
}

