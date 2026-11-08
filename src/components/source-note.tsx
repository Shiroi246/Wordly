import type { SenseSource } from "@/types/dictionary";

/**
 * Secondary attribution for a definition that is not from Merriam-Webster (nothing is shown for MW).
 * Names the source, links the entry page and states the license; kept small and out of the learning content.
 */
export function SourceNote({ source, className = "" }: { source?: SenseSource; className?: string }) {
  if (!source) return null;
  const link = "underline underline-offset-2 hover:text-foreground";
  return (
    <p className={`text-metadata text-muted-foreground ${className}`}>
      Source: <a href={source.url} target="_blank" rel="noopener noreferrer" className={link}>Wiktionary</a> ·{" "}
      <a href={source.licenseUrl} target="_blank" rel="noopener noreferrer" className={link}>{source.license}</a>
    </p>
  );
}
