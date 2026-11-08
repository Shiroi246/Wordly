import { LanguageMode, SavedWordItem } from "@/types/dictionary";
import { SourceNote } from "@/components/source-note";
import { getMeaningContext } from "@/data/practice-session";

interface QuickReviewProps {
  meanings: SavedWordItem[];
  language: LanguageMode;
  onContinue: () => void;
}

export function QuickReview({
  meanings,
  language,
  onContinue,
}: QuickReviewProps) {
  return (
    <section className="space-y-7">
      <h1 className="text-page-title font-semibold tracking-tight text-foreground">
        Quick Review
      </h1>

      <div className="rounded-xl border border-warning/20 bg-warning-subtle p-5 sm:p-7">
        <ul className="space-y-6">
          {meanings.map((meaning) => (
            <li
              key={meaning.id}
              className="space-y-3 border-b border-warning/20 pb-6 last:border-b-0 last:pb-0"
            >
              <div className="space-y-1">
                <h2 className="text-dictionary-headword font-semibold tracking-tight text-foreground">
                  {meaning.word}
                </h2>
                <p className="text-metadata italic text-muted-foreground">
                  {meaning.partOfSpeech}
                </p>
              </div>
              <p className="text-body leading-relaxed text-foreground">
                {meaning.definition}
              </p>
              <SourceNote source={meaning.source} />
              {language === "VI" && meaning.definitionVi && (
                <p
                  lang="vi"
                  className="text-support leading-relaxed text-vi"
                >
                  {meaning.definitionVi}
                </p>
              )}
              {getMeaningContext(meaning) && (
                <div className="space-y-1 border-l-2 border-warning/60 pl-4 pt-1">
                  <p className="text-answer leading-relaxed text-foreground/90">
                    {getMeaningContext(meaning)}
                  </p>
                  {language === "VI" && meaning.exampleVi?.trim() && (
                  <p
                    lang="vi"
                    className="text-support leading-relaxed text-vi"
                  >
                    {meaning.exampleVi}
                  </p>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      </div>

      <button
        type="button"
        onClick={onContinue}
        className="inline-flex min-h-12 items-center rounded-md bg-primary px-6 text-control font-semibold text-white transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 motion-reduce:transition-none"
      >
        Continue practice
      </button>
    </section>
  );
}
