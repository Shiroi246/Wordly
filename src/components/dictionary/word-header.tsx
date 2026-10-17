"use client";

import { useState } from "react";
import { Volume2 } from "lucide-react";
import { MeaningTag } from "./meaning-tag";

interface WordHeaderProps {
  word: string;
  ipa: string;
  partOfSpeech: string;
  tags?: string[];
}

export function WordHeader({
  word,
  ipa,
  partOfSpeech,
  tags = [],
}: WordHeaderProps) {
  const [audioNotice, setAudioNotice] = useState<string | null>(null);

  const handleSpeakerClick = () => {
    setAudioNotice("Pronunciation audio will be available when dictionary data is connected.");
    setTimeout(() => {
      setAudioNotice(null);
    }, 3500);
  };

  return (
    <div className="space-y-1.5 pb-4 border-b border-border">
      <div className="flex items-center gap-2.5">
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-foreground">
          {word}
        </h1>

        <button
          type="button"
          onClick={handleSpeakerClick}
          aria-label={`Listen to pronunciation of ${word} (audio not connected yet)`}
          title="Pronunciation audio is not connected yet"
          className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors focus:outline-none focus:ring-1 focus:ring-foreground"
        >
          <Volume2 className="h-4 w-4" />
        </button>
      </div>

      <div className="flex items-center gap-2.5 text-sm sm:text-base text-muted-foreground">
        <span className="font-mono tracking-wide">{ipa}</span>
        <span aria-hidden="true">·</span>
        <span className="italic">{partOfSpeech}</span>
      </div>

      {tags.length > 0 && (
        <ul aria-label="Word tags" className="flex flex-wrap gap-1.5 pt-1">
          {tags.map((tag) => (
            <li key={tag}>
              <MeaningTag label={tag} />
            </li>
          ))}
        </ul>
      )}

      {audioNotice && (
        <p className="text-xs text-muted-foreground pt-1" role="status">
          {audioNotice}
        </p>
      )}
    </div>
  );
}
