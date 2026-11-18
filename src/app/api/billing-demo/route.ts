import { createDemoStore, DEMO_ACTIONS, DemoError, type DemoAction } from "@/lib/billing/demo";
import { billingDemoVisible } from "@/lib/billing/visibility";

// No connection to learning storage, real entitlements, payOS or AI providers.
const store = createDemoStore();
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store", "Vary": "Authorization" } });
function enabled(request: Request) {
  return billingDemoVisible(new URL(request.url).host);
}
async function owner(request: Request) {
  const auth = request.headers.get("authorization");
  if (!auth?.startsWith("Bearer ") || auth.length > 8192) throw new DemoError("Sign in to try the checkout demo.", 401);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new DemoError("Account service is unavailable.", 503);
  let response: Response;
  try {
    response = await fetch(`${url}/auth/v1/user`, { headers: { apikey: key, Authorization: auth }, cache: "no-store", signal: AbortSignal.timeout(10_000) });
  } catch { throw new DemoError("Could not verify your account. Please retry.", 503); }
  if (!response.ok) throw new DemoError("Sign in again to continue.", 401);
  const user = await response.json();
  if (typeof user?.id !== "string" || !user.id || user.id.length > 128) throw new DemoError("Account could not be verified.", 401);
  return user.id as string;
}
function failure(error: unknown) {
  return json({ error: error instanceof DemoError ? error.message : "The demo is unavailable. Please retry." }, error instanceof DemoError ? error.status : 503);
}
export async function GET(request: Request) {
  if (!enabled(request)) return json({ enabled: false });
  try { return json(store.snapshot(await owner(request))); } catch (e) { return failure(e); }
}
export async function POST(request: Request) {
  if (!enabled(request)) return json({ error: "Checkout demo is disabled." }, 404);
  if (request.headers.get("origin") !== new URL(request.url).origin) return json({ error: "Request not allowed." }, 403);
  try {
    const id = await owner(request);
    const reader = request.body?.getReader();
    if (!reader) throw new DemoError("Missing demo action.", 400);
    const chunks: Uint8Array[] = []; let length = 0;
    while (true) {
      const part = await reader.read(); if (part.done) break;
      length += part.value.length;
      if (length > 1024) { await reader.cancel(); throw new DemoError("Request too large.", 413); }
      chunks.push(part.value);
    }
    let body;
    try { body = JSON.parse(Buffer.concat(chunks).toString("utf8")); } catch { throw new DemoError("Invalid request.", 400); }
    if (!body || typeof body !== "object" || Array.isArray(body) || !DEMO_ACTIONS.includes(body.action) || Object.keys(body).some(k => !["action", "orderId"].includes(k)) || (body.orderId !== undefined && (typeof body.orderId !== "string" || body.orderId.length > 128))) throw new DemoError("Invalid demo action. Prices and owners are set by the server.", 400);
    return json(store.act(id, body.action as DemoAction, body.orderId));
  } catch (e) { return failure(e); }
}
