import { isAnthropicConfigured, requestClaudeText } from "@/lib/ai/anthropic";
import { EXPLANATION_PROMPT, explanationInput, explanationPayload, parseExplanation } from "@/lib/reading/context-explanation";

// Single-process preview budget; a public deployment needs shared authenticated quotas.
let windowStart = 0, requests = 0, inFlight = 0;
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return json({ error: "Request not allowed." }, 403);
  if (!isAnthropicConfigured()) return json({ error: "Context explanations are unavailable right now. Dictionary meanings are still available." }, 503);
  let input;
  try {
    const reader = request.body?.getReader();
    if (!reader) return json({ error: "A sentence and target are required." }, 400);
    let length = 0;
    const chunks: Uint8Array[] = [];
    while (true) {
      const part = await reader.read(); if (part.done) break;
      length += part.value.length;
      if (length > 16000) { await reader.cancel(); return json({ error: "This sentence is too long." }, 413); }
      chunks.push(part.value);
    }
    input = explanationInput(JSON.parse(Buffer.concat(chunks).toString("utf8")));
  } catch { return json({ error: "Please select a word in a valid sentence." }, 400); }
  if (!input) return json({ error: "Select a word in a sentence of up to 2,500 characters." }, 400);
  if (Date.now() - windowStart >= 3_600_000) { windowStart = Date.now(); requests = 0; }
  if (requests >= 60 || inFlight >= 3) return json({ error: "Context explanations are busy. Please try again later." }, 429);
  requests++; inFlight++;
  try {
    // Contextual meaning needs separate evaluation from dictionary enrichment.
    // Bounded comparison and held-out captures: benchmarks/ai-audit/.
    const raw = await requestClaudeText({ model: "claude-sonnet-5-5", thinking: "between_tools", system: EXPLANATION_PROMPT, user: JSON.stringify(explanationPayload(input)), maxTokens: 220 });
    const result = parseExplanation(raw, input);
    return result ? json(result) : json({ error: "An explanation could not be checked. Try again or use the dictionary meanings." }, 502);
  } catch { return json({ error: "The explanation could not be loaded. Try again or use the dictionary meanings." }, 502); }
  finally { inFlight--; }
}
