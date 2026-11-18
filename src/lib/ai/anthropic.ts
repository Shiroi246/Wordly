/**
 * Anthropic Messages API transport for Wordly's server-side AI features.
 *
 * Server-side only. Reads ANTHROPIC_API_KEY from the server environment; the
 * key is sent only in the upstream request header and is never logged or
 * returned. Uses native fetch, so no SDK dependency is needed.
 *
 * This module knows nothing about dictionary data. Feature code builds the
 * prompt, and validates the returned text.
 */

const MESSAGES_URL = "https://api.anthropic.com/v1/messages";
const ANTHROPIC_VERSION = "2023-06-01";
const REQUEST_TIMEOUT_MS = 8_000;

export interface ClaudeTextRequest {
  model: string;
  system: string;
  user: string;
  maxTokens: number;
  thinking?: "disabled" | "between_tools";
}

interface MessagesResponse {
  content?: Array<{ type?: unknown; text?: unknown }>;
  stop_reason?: unknown;
}

export function isAnthropicConfigured(): boolean {
  return process.env.WORDLY_PUBLIC_BETA !== "1" && Boolean(process.env.ANTHROPIC_API_KEY);
}

/**
 * Send one Messages API request and return its text output.
 *
 * Not cached here; callers decide what may be stored. Throws when the key is
 * missing, the request fails or times out, the status is not 2xx, the output
 * was cut off, or there is no text.
 */
export async function requestClaudeText({
  model,
  system,
  user,
  maxTokens,
  thinking = "disabled",
}: ClaudeTextRequest): Promise<string> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey || !isAnthropicConfigured()) {
    throw new Error("Anthropic API is not configured.");
  }

  const response = await fetch(MESSAGES_URL, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": ANTHROPIC_VERSION,
    },
    body: JSON.stringify({
      model,
      max_tokens: maxTokens,
      thinking: { type: thinking },
      system,
      messages: [{ role: "user", content: user }],
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error(`Anthropic API responded with status ${response.status}`);
  }

  const data = (await response.json()) as MessagesResponse;
  if (data.stop_reason === "max_tokens") {
    throw new Error("Anthropic API output was truncated.");
  }

  const text = (data.content ?? [])
    .filter((block) => block.type === "text" && typeof block.text === "string")
    .map((block) => block.text as string)
    .join("");

  if (!text.trim()) {
    throw new Error("Anthropic API returned no text.");
  }
  return text;
}
