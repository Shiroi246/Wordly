import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | undefined;
const boundedFetch: typeof fetch = (input, init) => {
  const inherited = init?.signal ?? (input instanceof Request ? input.signal : undefined);
  const timeout = AbortSignal.timeout(15_000);
  return fetch(input, { ...init, signal: inherited ? AbortSignal.any([inherited, timeout]) : timeout });
};
export function getAccountClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("Account service is not configured.");
  // Browser auth only. Database permissions are enforced by Supabase JWT + RLS,
  // never by a client-side route guard. No service-role key or custom session.
  return client ??= createClient(url, key, { global: { fetch: boundedFetch }, auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
}

export async function getVerifiedDataClient(id: string) {
  const auth = getAccountClient().auth;
  const { data: { session }, error } = await auth.getSession();
  if (error || !session) throw new Error("Sign in again to sync your data.");
  const token = session.access_token;
  const { data, error: invalid } = await auth.getUser(token);
  if (invalid || data.user?.id !== id) throw new Error("Your session could not be verified. Sign in again or retry when online.");
  // Pin every request in this sync to the verified identity, even during account switching.
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, { global: { fetch: boundedFetch }, accessToken: async () => token });
}
