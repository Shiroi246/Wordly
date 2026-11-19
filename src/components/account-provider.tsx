"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { User, SupabaseClient } from "@supabase/supabase-js";
import { getAccountClient, getVerifiedDataClient } from "@/lib/account/client";
import { emptyData, parseLearningData, syncAccount, type CloudAccount } from "@/lib/account/data";
import { getStorageOwner, readAccount, setStorageOwner, writeAccount } from "@/lib/account/storage";

type Status = "idle" | "syncing" | "saved" | "pending" | "error" | "conflict";
interface AccountContextValue { user: User | null; recovery: boolean; finishRecovery: () => void; status: Status; error: string; sync: () => Promise<void>; useCloud: () => Promise<void> }
const AccountContext = createContext<AccountContextValue | null>(null);
export function useAccount() {
  const value = useContext(AccountContext);
  if (!value) throw new Error("Account provider missing");
  return value;
}
async function readCloud(id: string, client: SupabaseClient): Promise<CloudAccount> {
  const { data, error } = await client.from("wordly_learning").select("data,revision").eq("user_id", id).maybeSingle();
  if (error) throw new Error("Cloud storage is unavailable. Your local changes are kept; try again later.");
  if (!data) return { data: emptyData(), revision: 0 };
  if (!Number.isSafeInteger(data.revision) || data.revision < 0) throw new Error("Cloud data could not be read.");
  return { data: parseLearningData(data.data), revision: data.revision };
}
export function AccountProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [startupDelayed, setStartupDelayed] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [recovery, setRecovery] = useState(false);
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");
  const epoch = useRef(0);
  const busy = useRef<number | null>(null);
  useEffect(() => {
    let alive = true;
    // Never unlock guest storage while the account identity is still unknown.
    const deadline = setTimeout(() => { if (alive) setStartupDelayed(true); }, 15_000);
    try {
      const client = getAccountClient();
      const { data } = client.auth.onAuthStateChange((event, session) => {
        if (!alive) return;
        clearTimeout(deadline);
        const next = session?.user ?? null;
        if (getStorageOwner() !== (next?.id ?? null)) {
          epoch.current++; busy.current = null;
          setStorageOwner(next?.id ?? null);
          setStatus("idle"); setError(""); setRecovery(false);
        }
        if (event === "PASSWORD_RECOVERY") setRecovery(true);
        setUser(next); setReady(true);
      });
      // onAuthStateChange emits INITIAL_SESSION; no network call inside its callback.
      return () => { alive = false; clearTimeout(deadline); data.subscription.unsubscribe(); };
    } catch {
      clearTimeout(deadline);
      queueMicrotask(() => { if (alive) { setStorageOwner(null); setReady(true); } });
      return () => { alive = false; };
    }
  }, []);
  const sync = useCallback(async () => {
    const id = user?.id;
    if (!id || busy.current !== null) return;
    const version = epoch.current;
    const current = () => epoch.current === version && getStorageOwner() === id;
    busy.current = version; setStatus("syncing"); setError("");
    try {
      const client = await getVerifiedDataClient(id);
      if (!current()) return;
      await syncAccount({ read: () => readCloud(id, client), write: async (data, revision) => {
        if (!current()) throw new Error("Account changed");
        const { data: result, error: failure } = await client.rpc("wordly_save_learning", { p_data: data, p_revision: revision });
        if (failure) throw new Error(failure.code === "40001" ? "CONFLICT" : "Could not sync. Your changes are saved on this browser; try again.");
        if (!Number.isSafeInteger(result) || result <= revision) throw new Error("Cloud acknowledgement could not be checked. Please retry.");
        return result;
      } }, () => readAccount(id), value => writeAccount(id, value), current);
      if (current()) setStatus(readAccount(id).dirty ? "pending" : "saved");
    } catch (e) {
      if (current()) {
        const message = e instanceof Error ? e.message : "Sync failed. Your local data is kept.";
        setStatus(message === "CONFLICT" ? "conflict" : "error");
        setError(message === "CONFLICT" ? "Another device changed your learning data. Your local copy is kept. Open Account to resolve this." : message);
      }
    } finally { if (busy.current === version) busy.current = null; }
  }, [user?.id]);
  useEffect(() => {
    if (!ready || !user) return;
    let timer: ReturnType<typeof setTimeout>;
    const changed = () => {
      if (busy.current !== null) return;
      setStatus(previous => previous === "conflict" ? previous : "pending");
      clearTimeout(timer); timer = setTimeout(() => { void sync(); }, 800);
    };
    const refresh = () => { void sync(); };
    window.addEventListener("wordly_account_changed", changed);
    window.addEventListener("storage", refresh);
    window.addEventListener("online", refresh);
    window.addEventListener("focus", refresh);
    timer = setTimeout(refresh, 0);
    return () => { clearTimeout(timer); window.removeEventListener("wordly_account_changed", changed); window.removeEventListener("storage", refresh); window.removeEventListener("online", refresh); window.removeEventListener("focus", refresh); };
  }, [ready, user?.id, sync, user]);
  useEffect(() => {
    if (status !== "pending") return;
    const timer = setTimeout(() => { void sync(); }, 800);
    return () => clearTimeout(timer);
  }, [status, sync]);
  const useCloud = async () => {
    if (!user || busy.current !== null) return;
    const id = user.id, version = epoch.current;
    busy.current = version;
    try {
      const cloud = await readCloud(id, await getVerifiedDataClient(id));
      if (epoch.current !== version || getStorageOwner() !== id) return;
      // Preserve an additional on-disk recovery copy before any explicit replacement.
      localStorage.setItem(`wordly_conflict_backup:${id}:${Date.now()}`, JSON.stringify(readAccount(id)));
      writeAccount(id, { ...cloud, dirty: false }); setStatus("saved"); setError("");
    } catch { setError("Could not replace the local copy safely. Your data is unchanged."); }
    finally { if (busy.current === version) busy.current = null; }
  };
  return <AccountContext.Provider value={{ user, recovery, finishRecovery: () => setRecovery(false), status, error, sync, useCloud }}>
    {!ready ? <div className="p-6 text-muted-foreground" role="status">
      <p>{startupDelayed ? "Wordly could not finish opening. Please reload and try again." : "Opening Wordly…"}</p>
      {startupDelayed && <button type="button" className="mt-3 min-h-11 text-primary underline" onClick={() => window.location.reload()}>Reload Wordly</button>}
      <noscript>JavaScript must be enabled to open Wordly.</noscript>
    </div> : <div key={user?.id ?? "guest"}>
      {user && (status === "error" || status === "conflict" || status === "pending") && <div role="status" className="border-b border-border bg-surface px-4 py-2 text-support">{status === "pending" ? "Changes saved on this browser. Sync pending." : error} <Link href="/account" className="text-primary underline">Account & sync</Link></div>}
      {children}
    </div>}
  </AccountContext.Provider>;
}
