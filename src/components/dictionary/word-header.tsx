"use client";

import { useEffect, useRef, useState } from "react";
import { Volume2 } from "lucide-react";
import { MeaningTag } from "./meaning-tag";

interface WordHeaderProps {
  word: string;
  ipa?: string | null;
  partOfSpeech?: string;
  tags?: string[];
  /** undefined: audio not connected (fixture); null: no audio, hide control; string: playable URL. */
  audioUrl?: string | null;
}

export function WordHeader({
  word,
  ipa,
  partOfSpeech,
  tags = [],
  audioUrl,
}: WordHeaderProps) {
  const [audioNotice, setAudioNotice] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);

  // One audio instance per header; stop it when the URL changes or on unmount.
  useEffect(() => {
    return () => {
      audioRef.current?.pause();
      audioRef.current = null;
    };
  }, [audioUrl]);

  const showNotice =(message: string) => {
    setAudioNotice(message);
    setTimeout(() => {
      setAudioNotice(null);
    }, 3500);
  };

  const handleSpeakerClick = () => {
    if (audioUrl) {
      if (!audioRef.current) audioRef.current = new Audio(audioUrl);
      const player = audioRef.current;
      player.pause();
      player.currentTime = 0;
      player
        .play()
        .catch(() => showNotice("Pronunciation audio couldn't be played."));
      return;
    }
    showNotice(
      "Pronunciation audio will be available when dictionary data is connected.",
    );
  };

  const hasAudioControl = audioUrl !== null;

  return (
    <div className="space-y-1.5 pb-4 border-b border-border">
      <div className="flex items-center gap-2.5">
        <h1 className="text-dictionary-headword font-semibold tracking-tight text-foreground">
          {word.charAt(0).toUpperCase() + word.slice(1)}
        </h1>

        {hasAudioControl && (
          <button
            type="button"
            onClick={handleSpeakerClick}
            aria-label={
              audioUrl
                ? `Listen to pronunciation of ${word}`
                : `Listen to pronunciation of ${word} (audio not connected yet)`
            }
            title={
              audioUrl ? undefined : "Pronunciation audio is not connected yet"
            }
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-border/70 text-muted-foreground hover:text-foreground hover:bg-surface-subtle transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          >
            <Volume2 className="h-4 w-4" />
          </button>
        )}
      </div>

      {(ipa || partOfSpeech) && (
        <div className="flex items-center gap-2.5 text-metadata text-muted-foreground">
          {ipa && (
  <span className="font-mono text-support tracking-wide text-foreground/70">
    {ipa}
  </span>
)}
          {ipa && partOfSpeech && <span aria-hidden="true">·</span>}
          {partOfSpeech && <span className="italic">{partOfSpeech}</span>}
        </div>
      )}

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
        <p className="text-support text-muted-foreground pt-1" role="status">
          {audioNotice}
        </p>
      )}
    </div>
  );
}
