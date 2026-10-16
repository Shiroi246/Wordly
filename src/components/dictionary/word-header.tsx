"use client";

import { useState } from "react";
import { Volume2 } from "lucide-react";
import { PronunciationAccent } from "@/types/dictionary";

interface WordHeaderProps {
  word: string;
  ipa: string;
  partOfSpeech: string;
  accent: PronunciationAccent;
  onAccentChange: (accent: PronunciationAccent) => void;
}

export function WordHeader({
  word,
  ipa,
  partOfSpeech,
  accent,
  onAccentChange,
}: WordHeaderProps) {
  const [audioNotice, setAudioNotice] = useState<string | null>(null);

  const handleSpeakerClick = () => {
    setAudioNotice("Audio will be available when pronunciation data is connected.");
    setTimeout(() => {
      setAudioNotice(null);
    }, 3500);
  };

  return (
    <div className="space-y-1.5 pb-4 border-b border-border">
      <div className="flex items-center gap-3">
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-foreground">
          {word}
        </h1>

        {/* Compact Pronunciation Control: Speaker + Accent Selector */}
        <div className="inline-flex items-center rounded-full border border-border bg-white px-2.5 py-1 gap-2 text-xs">
          <button
            type="button"
            onClick={handleSpeakerClick}
            aria-label={`Listen to ${accent} pronunciation of ${word} (audio coming soon)`}
            title="Audio will be available when pronunciation data is connected"
            className="text-foreground hover:text-foreground/70 transition-colors focus:outline-none focus:ring-1 focus:ring-foreground rounded"
          >
            <Volume2 className="h-4 w-4" />
          </button>

          <span className="h-3 w-px bg-border" aria-hidden="true" />

          <div className="flex items-center">
            <label htmlFor="accent-select" className="sr-only">
              Pronunciation accent
            </label>
            <select
              id="accent-select"
              value={accent}
              onChange={(e) =>
                onAccentChange(e.target.value as PronunciationAccent)
              }
              className="bg-transparent font-medium text-foreground text-xs focus:outline-none cursor-pointer pr-0.5"
            >
              <option value="US">US</option>
              <option value="UK">UK</option>
            </select>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2.5 text-sm sm:text-base text-muted-foreground">
        <span className="font-mono tracking-wide">{ipa}</span>
        <span aria-hidden="true">·</span>
        <span className="italic">{partOfSpeech}</span>
      </div>

      {audioNotice && (
        <p className="text-xs text-muted-foreground pt-1" role="status">
          {audioNotice}
        </p>
      )}
    </div>
  );
}
