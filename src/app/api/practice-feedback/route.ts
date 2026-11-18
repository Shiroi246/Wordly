import { isAnthropicConfigured, requestClaudeText } from "@/lib/ai/anthropic";
import { GRADE_PROMPT, QUESTION_PROMPT, parseFeedback, parseQuestion, readMeaning } from "@/lib/practice/test-first";

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
// Local evaluation only. Per-process bounds are not a distributed production quota.
let start = 0, requests = 0, active = 0;
export async function POST(request: Request) {
  if (process.env.WORDLY_PRACTICE_AI !== "1" || process.env.VERCEL || process.env.NODE_ENV === "production" || !isAnthropicConfigured()) return json({ error: "AI practice is unavailable here. Your answer has not been graded." }, 503);
  if (request.headers.get("origin") !== new URL(request.url).origin) return json({ error: "Request not allowed." }, 403);
  let input;
  try {
    const reader = request.body?.getReader();
    if (!reader) return json({ error: "Missing request." }, 400);
    const chunks: Uint8Array[] = []; let bytes = 0;
    while (true) {
      const part = await reader.read(); if (part.done) break;
      bytes += part.value.length;
      if (bytes > 12000) { await reader.cancel(); return json({ error: "Request too large." }, 413); }
      chunks.push(part.value);
    }
    input = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch { return json({ error: "Invalid request." }, 400); }
  const meaning = readMeaning(input?.meaning);
  const grade = input?.action === "grade";
  if (!meaning || (!grade && input?.action !== "question") || (grade && (typeof input.answer !== "string" || !input.answer.trim() || input.answer.length > 1800))) return json({ error: "Provide a saved meaning and a valid answer." }, 400);
  const model = process.env.WORDLY_PRACTICE_MODEL;
  if (!model) return json({ error: "AI practice model has not been configured." }, 503);
  if (Date.now() - start >= 3600000) { start = Date.now(); requests = 0; }
  if (requests >= 60 || active >= 2) return json({ error: "AI practice is busy. Please try again later." }, 429);
  requests++; active++;
  try {
    const raw = await requestClaudeText({ model, system: grade ? GRADE_PROMPT : QUESTION_PROMPT,
      user: JSON.stringify({ meaning, ...(grade ? { answer: input.answer } : {}) }), maxTokens: 850 });
    const result = grade ? parseFeedback(raw, meaning.id) : parseQuestion(raw, meaning, Math.floor(Math.random() * 4));
    return result ? json(result) : json({ error: "AI could not provide a usable response. Please try again." }, 502);
  } catch { return json({ error: "AI could not respond. Nothing was marked wrong. Please try again." }, 502); }
  finally { active--; }
}
