interface CollocationsProps {
  collocations: string[];
}

export function Collocations({ collocations }: CollocationsProps) {
  return (
    <section className="pt-6 pb-2 border-t border-border space-y-3">
      <h2 className="text-section-heading font-semibold tracking-tight text-foreground">
        Collocations
      </h2>

      <ul className="flex flex-wrap gap-x-3 gap-y-1 text-support text-foreground/80">
        {collocations.map((collocation) => (
          <li key={collocation}>{collocation}</li>
        ))}
      </ul>
    </section>
  );
}