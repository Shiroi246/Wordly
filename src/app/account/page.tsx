"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useBillingDemo } from "@/components/billing-demo-provider";
import { Navbar } from "@/components/navbar";
import { useLanguage } from "@/components/language-provider";
import { useAccount } from "@/components/account-provider";
import { getAccountClient } from "@/lib/account/client";
import { importGuestData, readAccount } from "@/lib/account/storage";

export default function AccountPage() {
  const demoEnabled = useBillingDemo();
  const { language, setLanguage } = useLanguage();
  const account = useAccount();
  const [mode, setMode] = useState<"signin" | "signup" | "reset">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [backupReady, setBackupReady] = useState(false);
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.has("error") || new URLSearchParams(url.hash.slice(1)).has("error")) {
      queueMicrotask(() => setError("This email link is invalid or expired. Request a new confirmation or password reset."));
    }
  }, []);
  const field = "mt-2 w-full rounded-md border border-border bg-background px-4 py-3";
  const button = "min-h-11 rounded-md bg-primary px-5 py-3 font-medium text-white disabled:opacity-50";
  const run = async (action: () => Promise<void>) => {
    if (busy) return;
    setBusy(true); setError(""); setMessage("");
    try { await action(); } catch (e) { setError(e instanceof Error ? e.message : "Could not complete this action. Please try again."); }
    finally { setBusy(false); }
  };
  const submit = async () => {
    const client = getAccountClient();
    if (account.recovery) {
      const { error } = await client.auth.updateUser({ password });
      if (error) throw error;
      setPassword(""); account.finishRecovery(); setMessage("Password updated."); return;
    }
    const redirectTo = `${window.location.origin}/account`;
    if (mode === "reset") {
      const { error } = await client.auth.resetPasswordForEmail(email.trim(), { redirectTo });
      if (error) throw error;
      setMessage("If this email can receive a reset link, check your inbox. The link may take a few minutes.");
    } else if (mode === "signup") {
      const { data, error } = await client.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: redirectTo } });
      if (error) throw error;
      setPassword("");
      setMessage(data.session ? "Account created." : "Check your inbox to confirm your email. If you already have an account, sign in or reset your password.");
    } else {
      const { error } = await client.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw new Error("Could not sign in. Check your email, password and email confirmation, then try again.");
      setPassword("");
    }
  };
  const download = () => {
    if (!account.user) return;
    const blob = new Blob([JSON.stringify(readAccount(account.user.id), null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = "wordly-learning-backup.json"; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000); setBackupReady(true);
  };
  return <>
    <Navbar language={language} onLanguageChange={setLanguage} />
    <main className="mx-auto max-w-xl space-y-6 px-4 py-10">
      <h1 className="text-3xl font-semibold">{account.user ? "Your account" : "Keep your learning with you"}</h1>
      {demoEnabled && <Link href="/plans" className="inline-flex min-h-11 items-center text-primary underline">Explore Plus · payment demo</Link>}
      {message && <p role="status" className="text-primary">{message}</p>}
      {error && <p role="alert" className="text-danger">{error}</p>}
      {(!account.user || account.recovery) ? <>
        <p className="text-muted-foreground">Sign in to sync your saved meanings, practice dates and personal readings across devices.</p>
        <form className="space-y-5 rounded-xl border border-border bg-surface p-6" onSubmit={e => { e.preventDefault(); void run(submit); }}>
          <h2 className="text-xl font-semibold">{account.recovery ? "Set a new password" : mode === "signup" ? "Create an account" : mode === "reset" ? "Reset your password" : "Sign in"}</h2>
          {!account.recovery && <label className="block">Email<input className={field} type="email" autoComplete="email" required maxLength={254} value={email} onChange={e => setEmail(e.target.value)} /></label>}
          {(mode !== "reset" || account.recovery) && <label className="block">{account.recovery ? "New password" : "Password"}<input aria-label={account.recovery ? "New password" : "Password"} aria-describedby={mode === "signup" || account.recovery ? "password-help" : undefined} className={field} type="password" autoComplete={mode === "signup" || account.recovery ? "new-password" : "current-password"} minLength={mode === "signup" || account.recovery ? 12 : undefined} required maxLength={128} value={password} onChange={e => setPassword(e.target.value)} />{(mode === "signup" || account.recovery) && <span id="password-help" className="text-metadata text-muted-foreground">Use at least 12 characters.</span>}</label>}
          <button className={button} disabled={busy}>{busy ? "Please wait…" : account.recovery ? "Update password" : mode === "signup" ? "Create account" : mode === "reset" ? "Send reset link" : "Sign in"}</button>
        </form>
        {!account.recovery && <div className="flex flex-wrap gap-4">{(["signin", "signup", "reset"] as const).filter(m => m !== mode).map(m => <button key={m} disabled={busy} onClick={() => { setMode(m); setError(""); setMessage(""); setPassword(""); }} className="min-h-11 text-primary underline">{m === "signin" ? "Sign in" : m === "signup" ? "Create an account" : "Forgot password?"}</button>)}</div>}
        {!account.recovery && <button className="flex min-h-11 items-center text-primary underline disabled:opacity-50" disabled={busy || !email.trim()} onClick={() => void run(async () => {
          const { error } = await getAccountClient().auth.resend({ type: "signup", email: email.trim(), options: { emailRedirectTo: `${window.location.origin}/account` } });
          if (error) throw error;
          setMessage("If confirmation is needed, a new email will be sent. Check your inbox.");
        })}>Resend confirmation email</button>}
        <Link className="flex min-h-11 w-fit items-center text-primary underline" href="/reading">Continue reading</Link>
      </> : <>
        <p className="break-all text-muted-foreground">{account.user.email}</p>
        <section className="space-y-4 rounded-xl border border-border bg-surface p-6" aria-label="Learning sync">
          <h2 className="text-xl font-semibold">Your learning data</h2>
          <p role="status">{account.status === "saved" ? "Synced with your account." : account.status === "syncing" ? "Syncing…" : account.status === "conflict" ? "Two copies need your attention." : "Your cloud sync is not up to date yet."}</p>
          {account.error && <p role="alert">{account.error}</p>}
          <button className={button} disabled={busy || account.status === "syncing"} onClick={() => void run(account.sync)}>Sync now</button>
          {account.status === "conflict" && <div className="space-y-3 border-t border-border pt-4">
            <p>Another device has a newer copy. Download this browser’s copy first, then use the cloud copy. Your download keeps any local changes that are not in the cloud.</p>
            <button className="min-h-11 text-primary underline" onClick={() => void run(async () => download())}>Download local backup</button>
            <button className={button} disabled={!backupReady || busy} onClick={() => void run(async () => { await account.useCloud(); setBackupReady(false); })}>Use cloud copy on this device</button>
          </div>}
        </section>
        <section className="space-y-3 rounded-xl border border-border bg-surface p-6">
          <h2 className="text-xl font-semibold">Bring your guest learning</h2>
          <p className="text-muted-foreground">Copy meanings and readings saved while signed out on this browser into this account. Only do this if they are yours. Existing account items are kept; the guest copy stays on this browser.</p>
          <button className={button} disabled={busy || account.status !== "saved"} onClick={() => void run(async () => { importGuestData(account.user!.id); await account.sync(); })}>Copy guest learning to my account</button>
        </section>
        <p className="text-support text-muted-foreground">Signing out keeps unsynced changes on this browser for this account. They will retry after you sign in again.</p>
        <button className="min-h-11 text-primary underline" disabled={busy} onClick={() => void run(async () => { const { error } = await getAccountClient().auth.signOut({ scope: "local" }); if (error) throw error; })}>Sign out</button>
      </>}
    </main>
  </>;
}
