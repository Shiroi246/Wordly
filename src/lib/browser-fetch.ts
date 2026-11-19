/** Fetch with cancellation and a deadline, including Safari 15 (no AbortSignal.any/timeout). */
export async function browserFetch(input: RequestInfo | URL, init?: RequestInit, timeoutMs = 15_000): Promise<Response> {
  const controller = new AbortController();
  const inherited = init?.signal ?? (input instanceof Request ? input.signal : undefined);
  const cleanup = () => {
    clearTimeout(timer);
    inherited?.removeEventListener("abort", cancel);
  };
  const cancel = () => { controller.abort(inherited?.reason); cleanup(); };
  const timer = setTimeout(() => {
    controller.abort(new DOMException("Request timed out", "TimeoutError"));
    cleanup();
  }, timeoutMs);
  if (inherited?.aborted) cancel();
  else inherited?.addEventListener("abort", cancel, { once: true });
  try {
    // Keep cancellation alive after headers: fetch resolves before response.json()
    // finishes. The bounded timer also protects a stalled response body.
    return await fetch(input, { ...init, signal: controller.signal });
  } catch (error) {
    cleanup();
    throw error;
  }
}
