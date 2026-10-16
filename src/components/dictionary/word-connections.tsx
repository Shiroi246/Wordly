import { Plus, Check } from "lucide-react";
import { WordConnection, LanguageMode, SavedWordItem } from "@/types/dictionary";

interface WordConnectionsProps {
  connections: WordConnection[];
  sourceWord: string;
  language: LanguageMode;
  savedItemIds: Set<string>;
  onAdd: (item: SavedWordItem) => void;
}

export function WordConnections({
  connections,
  sourceWord,
  language,
  savedItemIds,
  onAdd,
}: WordConnectionsProps) {
  return (
    <section className="pt-6 pb-4 border-t border-border space-y-4">
      <div>
        <h2 className="text-lg sm:text-xl font-semibold tracking-tight text-foreground">
          Word Connections
        </h2>
        <p className="text-sm text-muted-foreground mt-0.5">
          Related words and family members
        </p>
      </div>

      <div className="divide-y divide-border/60">
        {connections.map((item) => {
          const isAdded = savedItemIds.has(item.id);

          const handleAddClick = () => {
            if (isAdded) return;
            onAdd({
              id: item.id,
              word: item.word,
              partOfSpeech: item.partOfSpeech,
              definition: item.definition,
              definitionVi: item.definitionVi,
              sourceWord,
              dateAdded: new Date().toISOString(),
            });
          };

          return (
            <div
              key={item.id}
              className="py-3 flex items-start justify-between gap-4 first:pt-0 last:pb-0"
            >
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-foreground text-sm">
                    {item.word}
                  </span>
                  <span className="text-xs text-muted-foreground italic">
                    · {item.partOfSpeech}
                  </span>
                </div>
                <p className="text-sm text-foreground">
                  {item.definition}
                </p>
                {language === "VI" && (
                  <p className="text-sm text-muted-foreground">
                    {item.definitionVi}
                  </p>
                )}
              </div>

              {isAdded ? (
                <span
                  aria-label={`${item.word} (${item.partOfSpeech}) is saved to My Words`}
                  title="Saved to My Words. Can be removed in My Words."
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium border border-emerald-600/30 bg-emerald-50 text-emerald-800 select-none cursor-default"
                >
                  <Check className="h-3 w-3 text-emerald-600" aria-hidden="true" />
                  <span>Added</span>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={handleAddClick}
                  aria-label={`Add ${item.word} (${item.partOfSpeech}) to My Words`}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors border border-border text-foreground hover:bg-muted cursor-pointer"
                >
                  <Plus className="h-3 w-3" aria-hidden="true" />
                  <span>Add</span>
                </button>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
