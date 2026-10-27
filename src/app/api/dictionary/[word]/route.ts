/**
 * Wordly Dictionary API v1.
 *
 * GET /api/dictionary/:word
 *
 * Server-side only. The Merriam-Webster API key is read from
 * process.env.MERRIAM_WEBSTER_API_KEY and is never sent to the browser.
 */

import { NextResponse } from "next/server";

import { lookupDictionaryWord } from "@/lib/dictionary/mw";

import { getWordFamily } from "@/lib/dictionary/word-family";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ word: string }> }
) {
  const { word: routeWord } = (await params) ?? {};
  const word = typeof routeWord === "string" ? routeWord.trim() : "";

  if (!word) {
    return NextResponse.json({ error: "A word is required." }, { status: 400 });
  }

  try {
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
