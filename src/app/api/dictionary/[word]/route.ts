/**
 * Wordly Dictionary API v1.
 *
 * GET /api/dictionary/:word
 *
 * Server-side only. The Merriam-Webster API key is read from
 * process.env.MERRIAM_WEBSTER_API_KEY and is never sent to the browser.
 */

import { NextResponse } from "next/server";

import {
  lookupDictionaryEnrichment,
  lookupDictionaryForm,
  lookupDictionaryWord,
} from "@/lib/dictionary/mw";

import { getWordFamily } from "@/lib/dictionary/word-family";
import { discoverLexicalUnits, discoverSelectionUnits } from "@/lib/dictionary/lexical-units";
import { lookupFallbackEntries } from "@/lib/dictionary/fallback-wiktionary";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ word: string }> }
) {
  const { word: routeWord } = (await params) ?? {};
  const word = typeof routeWord === "string" ? routeWord.trim() : "";

  if (!word) {
    return NextResponse.json({ error: "A word is required." }, { status: 400 });
  }

  try {
    // ?family=1 returns only dictionary-index word-family data (Reading panel); no sense resolution.
    if (new URL(request.url).searchParams.get("family") === "1") {
      return NextResponse.json({ family: getWordFamily(word) });
    }

    // ?units=1&index=N&sentence=... finds verified Merriam-Webster lexical units around a clicked
    // word (Reading). Discovery only; a failure is "no units", never an error for the Reading.
    if (new URL(request.url).searchParams.get("units") === "1") {
      const params = new URL(request.url).searchParams;
      const sentence = params.get("sentence") ?? "";
      const index = Number(params.get("index"));
      if (!sentence || sentence.length > 800 || !Number.isInteger(index)) return NextResponse.json({ units: [] });
      // &end=M (an explicit selection of words index..M) also reports whether independent evidence supports the exact-span unit.
      const end = Number(params.get("end"));
      if (params.has("end") && Number.isInteger(end) && end > index && end - index < 6) return NextResponse.json({ units: await discoverSelectionUnits(sentence, index, end).catch(() => []) });
      return NextResponse.json({ units: await discoverLexicalUnits(sentence, index).catch(() => []) });
    }

    // ?wikt=1 returns the fallback source's entry for a canonical lexical unit that Merriam-Webster does
    // not define (Reading only; the client asks only for units discovery attributed to the fallback).
    // Same shape as a Merriam-Webster result, with the source on every sense. Never merged with MW.
    if (new URL(request.url).searchParams.get("wikt") === "1") {
      const entries = await lookupFallbackEntries(word.toLowerCase());
      return NextResponse.json(entries.length > 0 ? { entries, collocations: [] } : { notFound: true, word, suggestions: [] });
    }

    // ?form=1 resolves an inflected form from running text (Reading) to its lemma.
    if (new URL(request.url).searchParams.get("form") === "1") {
      return NextResponse.json(await lookupDictionaryForm(word));
    }

// ?enrich=1 returns the slower AI enrichment for an entry the client already has.
    if (new URL(request.url).searchParams.get("enrich") === "1") {
      return NextResponse.json({
        entries: await lookupDictionaryEnrichment(word),
      });
    }

const result = await lookupDictionaryWord(word);

if ("entries" in result && result.entries.length > 0) {
  return NextResponse.json({
    ...result,
    wordFamily: getWordFamily(word).slice(0, 4),
  });
}

return NextResponse.json(result);
  } catch {
    return NextResponse.json(
      { error: "Dictionary service is unavailable." },
      { status: 500 }
    );
  }
}
