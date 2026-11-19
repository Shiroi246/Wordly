import { createClient } from "@supabase/supabase-js";
import { createHash } from "node:crypto";
import { lookupDictionaryForm } from "@/lib/dictionary/mw";
import { flattenSenses } from "@/lib/reading/context-sense";
import { groundedInput, groundedPayload, GROUNDED_SENSE_PROMPT, parseGroundedSense } from "@/lib/reading/grounded-sense";
import { inventoryFingerprint } from "@/lib/reading/passage-senses";

export const maxDuration = 60;
const model = "claude-sonnet-5-5";
const enabled = () => process.env.WORDLY_PASSAGE_SENSES === "1" && Boolean(process.env.ANTHROPIC_API_KEY && process.env.MERRIAM_WEBSTER_API_KEY);
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
export async function GET() { return json({ enabled: enabled() }); }
let start = 0, localRequests = 0;
const pending = new Map<string, Promise<unknown>>();
const recent = new Map<string, { expires: number; value: unknown }>();

async function select(user: string, reversed: boolean) {
  const response = await fetch("https://api.anthropic.com/v1/messages", { method: "POST", headers: { "content-type": "application/json", "x-api-key": process.env.ANTHROPIC_API_KEY!, "anthropic-version": "2023-06-01" }, body: JSON.stringify({ model, max_tokens: 400, thinking: { type: "between_tools" }, system: GROUNDED_SENSE_PROMPT, messages: [{ role: "user", content: user }] }), signal: AbortSignal.timeout(25_000), cache: "no-store" });
  if (!response.ok) throw new Error("Provider unavailable");
  const data = await response.json();
  if (data.stop_reason === "max_tokens") throw new Error("Truncated result");
  const text = (data.content ?? []).filter((b: { type: string; text?: string }) => b.type === "text").map((b: { text: string }) => b.text).join("");
  return { text, reversed };
}

export async function POST(request: Request) {
  if (!enabled()) return json({ error: "AI meaning suggestions are not enabled. Dictionary lookup still works." }, 503);
  if (request.headers.get("origin") !== new URL(request.url).origin) return json({ error: "Request not allowed." }, 403);
  let body;
  try {
    const reader = request.body?.getReader(); if (!reader) return json({ error: "Missing request." }, 400);
    const chunks: Uint8Array[] = []; let size = 0;
    while (true) { const part = await reader.read(); if (part.done) break; size += part.value.length; if (size > 18000) { await reader.cancel(); return json({ error: "Request too large." }, 413); } chunks.push(part.value); }
    body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch { return json({ error: "Invalid request." }, 400); }
  const input = groundedInput(body);
  if (!input || typeof body.paragraph !== "string" || body.paragraph.length > 4000 || !body.paragraph.includes(input.sentence) || (body.inventory !== undefined && (typeof body.inventory !== "string" || body.inventory.length > 100))) return json({ error: "Select a word in a shorter paragraph (up to 4,000 characters)." }, 400);
  if (!Number.isInteger(body.sentenceOffset) || body.sentenceOffset < 0 || body.paragraph.slice(body.sentenceOffset, body.sentenceOffset + input.sentence.length) !== input.sentence) return json({ error: "The selected sentence position is invalid." }, 400);
  const local = process.env.NODE_ENV !== "production" && !process.env.VERCEL && ["localhost", "127.0.0.1", "[::1]"].includes(new URL(request.url).hostname);
  let identity = "local-preview";
  let reserve: (() => Promise<boolean>) | undefined;
  if (!local) {
    const token = request.headers.get("authorization")?.replace(/^Bearer /, "");
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!token || !url || !key) return json({ error: "Sign in to prepare AI meanings. Dictionary lookup is available without signing in." }, 401);
    const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: `Bearer ${token}` }, fetch: (url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(10000) }) } });
    const { data, error } = await client.auth.getUser(token);
    if (error || !data.user) return json({ error: "Sign in again to prepare meanings." }, 401);
    identity = data.user.id;
    reserve = async () => { const { data, error } = await client.rpc("wordly_reserve_sense_check"); return !error && data === true; };
  }
  const cacheKey = createHash("sha256").update(JSON.stringify([identity, model, input, body.paragraph, body.sentenceOffset, body.inventory])).digest("hex");
  const cached = recent.get(cacheKey); if (cached && cached.expires > Date.now()) return json(cached.value);
  if (pending.has(cacheKey)) { try { return json(await pending.get(cacheKey)); } catch { return json({ error: "Could not check this meaning. Try again." }, 502); } }
  if (pending.size >= 3) return json({ error: "Meaning checks are busy. Try again shortly." }, 429);
  if (Date.now() - start > 3600000) { start = Date.now(); localRequests = 0; }
  if (local && localRequests >= 60) return json({ error: "Preview limit reached. Dictionary meanings remain available." }, 429);
  if (local) localRequests++;
  const work = (async () => {
    if (reserve && !await reserve()) throw new Error("QUOTA");
    // Source-only lookup keeps this allowance bounded to the two selection calls.
    const found = await lookupDictionaryForm(input.surface, { enrich: false });
    const senses = flattenSenses("entries" in found ? found.entries : []);
    const inventory = inventoryFingerprint(senses);
    if (body.inventory !== undefined && body.inventory !== inventory) throw new Error("SOURCE_CHANGED");
    if (!senses.length || senses.length > 100) return { model, inventory, selection: null };
    const runs = await Promise.all([false, true].map(async reversed => {
      const candidates = reversed ? [...senses].reverse() : senses;
      const result = await select(JSON.stringify({ ...groundedPayload(input, candidates), paragraph: body.paragraph, sentenceOffsetInParagraph: body.sentenceOffset }), reversed);
      return parseGroundedSense(result.text, candidates);
    }));
    const sense = runs[0] && runs[1]?.id === runs[0].id ? runs[0] : null;
    return { model, inventory, selection: sense ? { ...input, senseId: sense.id, definition: sense.definition, inventory } : null };
  })();
  pending.set(cacheKey, work);
  try {
    const value = await work;
    for (const [key, entry] of recent) if (entry.expires <= Date.now()) recent.delete(key);
    if (recent.size >= 200) recent.delete(recent.keys().next().value!);
    recent.set(cacheKey, { value, expires: Date.now() + 300000 }); return json(value);
  } catch (error) { return json({ error: error instanceof Error && error.message === "QUOTA" ? "AI allowance is unavailable or reached. Dictionary lookup still works." : "Could not check this meaning. Try again." }, error instanceof Error && error.message === "QUOTA" ? 429 : 502); }
  finally { pending.delete(cacheKey); }
}
