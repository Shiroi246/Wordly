"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Navbar } from "@/components/navbar";
import { useLanguage } from "@/components/language-provider";
import { useAccount } from "@/components/account-provider";
import { getAccountClient } from "@/lib/account/client";
import { browserFetch } from "@/lib/browser-fetch";
import { getStorageOwner } from "@/lib/account/storage";
import { DEMO_LIMITS, DEMO_PLUS, type DemoAction, type DemoSnapshot } from "@/lib/billing/demo";

const price = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 }).format(DEMO_PLUS.amount);
const date = (value: number) => new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" }).format(value);
export default function PlansPage() {
  const { language, setLanguage } = useLanguage();
  const { user } = useAccount();
  const [data, setData] = useState<DemoSnapshot | null>(null);
  const [busy, setBusy] = useState(false);
  const [disabled, setDisabled] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const pending = useRef<AbortController | null>(null);
  const nextFocus = useRef<"checkout" | "allowances" | null>(null);
  const checkoutRef = useRef<HTMLElement | null>(null);
  const allowancesRef = useRef<HTMLElement | null>(null);
  const execute = useCallback(async (action?: DemoAction, orderId?: string) => {
    if (!user || pending.current) return;
    const id = user.id, controller = new AbortController(); pending.current = controller;
    setBusy(true); setError(""); setMessage("");
    try {
      const { data: auth, error: authError } = await getAccountClient().auth.getSession();
      if (authError || !auth.session || auth.session.user.id !== id) throw new Error("Sign in again to continue.");
      if (controller.signal.aborted || getStorageOwner() !== id) return;
      const response = await browserFetch("/api/billing-demo", { method: action ? "POST" : "GET", headers: { Authorization: `Bearer ${auth.session.access_token}`, ...(action ? { "Content-Type": "application/json" } : {}) }, ...(action ? { body: JSON.stringify({ action, ...(orderId ? { orderId } : {}) }) } : {}), signal: controller.signal });
      const result = await response.json();
      if (controller.signal.aborted || getStorageOwner() !== id) return;
      if (!response.ok) throw new Error(result.error || "Could not load the checkout demo.");
      if (result.enabled === false) { setDisabled(true); return; }
      if (action === "create") nextFocus.current = "checkout";
      if (action === "pay") nextFocus.current = "allowances";
      setData(result);
      if (action === "use-ai") setMessage("Demo answer: reluctant — unwilling or hesitant to do something. No AI request was sent.");
      if (action === "add-reading") setMessage("Demo reading added to the counter. Your actual readings have not changed.");
      if (action === "reset") setMessage("Demo reset. Your words, practice and personal readings are unchanged.");
    } catch (e) { if (!controller.signal.aborted && getStorageOwner() === id) setError(e instanceof Error ? e.message : "Please retry."); }
    finally { if (pending.current === controller) { pending.current = null; if (!controller.signal.aborted) setBusy(false); } }
  }, [user]);
  useEffect(() => {
    const timer = setTimeout(() => { void execute(); }, 0);
    const refresh = () => { void execute(); };
    const interval = setInterval(refresh, 30_000);
    window.addEventListener("focus", refresh);
    return () => { clearTimeout(timer); clearInterval(interval); window.removeEventListener("focus", refresh); pending.current?.abort(); pending.current = null; };
  }, [execute]);
  useEffect(() => {
    if (!nextFocus.current) return;
    const target = nextFocus.current === "checkout" ? checkoutRef.current : allowancesRef.current;
    nextFocus.current = null;
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "start", behavior: "instant" });
  }, [data]);
  const button = "inline-flex min-h-11 items-center justify-center rounded-md bg-primary px-4 py-3 text-control font-medium text-white transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50";
  const secondary = "inline-flex min-h-11 items-center justify-center rounded-md border border-border bg-surface px-4 py-2 text-control text-primary transition-colors hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50";
  const order = data?.order;
  const action = (a: DemoAction, id?: string) => () => { void execute(a, id); };
  return <>
    <Navbar language={language} onLanguageChange={setLanguage} />
    <main className="mx-auto max-w-4xl space-y-7 px-4 py-10 sm:px-6">
      <div className="space-y-3"><p className="text-support font-medium text-primary">Payment preview · no real charges</p><h1 className="text-3xl font-semibold">Free and Wordly Plus</h1>
        <p className="max-w-2xl text-muted-foreground">Explore a possible paid plan. Prices and allowances below are examples, not a live offer. Demo Plus never changes your real learning access.</p></div>
      <div className="grid gap-5 sm:grid-cols-2">
        <section className="flex flex-col rounded-xl border border-border bg-surface p-5 sm:p-6"><h2 className="text-xl font-semibold">Free</h2><p className="mt-3 text-3xl font-semibold">0 ₫</p><p className="mt-2 text-support text-muted-foreground">Read, look up meanings and practise what you save.</p><ul className="my-6 space-y-3 text-support"><li><strong>{DEMO_LIMITS.free.ai}</strong> demo AI explanations / day</li><li><strong>{DEMO_LIMITS.free.readings}</strong> demo personal readings</li><li>Sync your learning with an account.</li></ul><Link href="/reading" className={`${secondary} mt-auto w-full`}>Continue learning</Link></section>
        <section className="flex flex-col rounded-xl border border-primary/40 bg-surface p-5 sm:p-6"><h2 className="text-xl font-semibold">Wordly Plus</h2><p className="mt-3"><span className="text-3xl font-semibold">{price}</span><span className="text-support text-muted-foreground"> / 30 days</span></p><p className="mt-2 text-support text-muted-foreground">Example price · not on sale</p><ul className="my-6 space-y-3 text-support"><li><strong>{DEMO_LIMITS.plus.ai}</strong> demo AI explanations / day</li><li><strong>{DEMO_LIMITS.plus.readings}</strong> demo personal readings</li><li>No automatic renewal. Saved learning is kept.</li></ul>
          <div className="mt-auto">{!user ? <Link href="/account" className={`${button} w-full`}>Sign in to try the demo</Link> : <button className={`${button} w-full`} disabled={busy || disabled || !data || data.plan === "plus"} onClick={action("create")}>{data?.plan === "plus" ? "Demo Plus active" : order?.status === "pending" ? "Resume demo checkout" : "Try demo checkout"}</button>}</div>
        </section>
      </div>
      <section className="space-y-2 text-support" aria-label="How to try the demo">
        <p lang="vi" className="text-muted-foreground">{data?.plan === "plus" ? "Đã mở Plus trong bản thử. Thử bộ đếm bên dưới để xem hạn mức mới." : order?.status === "pending" ? "Đơn thử đã sẵn sàng. Bấm Simulate successful payment bên dưới để tiếp tục." : "Bắt đầu bằng Try demo checkout trong ô Plus. Đây là bản thử, không cần chuyển tiền."}</p>
        <details><summary className="min-h-11 cursor-pointer py-3 text-primary">How to try · Cách thử</summary>
        <ol lang="vi" className="list-decimal space-y-2 pl-5 text-support">
          <li>Bấm <strong>Try demo checkout</strong> trong ô Wordly Plus để tạo đơn thử. Nếu chưa đăng nhập, bấm <strong>Sign in to try the demo</strong> trước.</li>
          <li>Bấm <strong>Simulate successful payment</strong> trong đơn vừa hiện ra. Đây là giả lập thành công, không chuyển tiền hay quét QR.</li>
          <li>Gói thử chuyển sang <strong>Plus</strong>, hạn mức AI tăng từ <strong>3 lên 30 lượt/ngày</strong>. Bấm <strong>Try one demo explanation</strong> để xem bộ đếm tăng.</li>
        </ol>
        <p lang="vi" className="mt-3 text-support text-muted-foreground">Muốn thử lại từ đầu: mở <strong>Other test controls → Reset demo only</strong>. Từ và bài đọc thật của bạn không bị thay đổi.</p>
        </details>
      </section>
      {user && <section className="space-y-5 border-t border-border pt-7" aria-label="Billing demo">
        <div className="space-y-2"><h2 className="text-xl font-semibold">Your payment demo</h2><p className="text-support text-muted-foreground">This local demo uses separate counters. Nothing is charged, no bank details are collected, and no real AI calls are made. Demo state resets when the server restarts or after a day without activity.</p></div>
        {busy && <p role="status">Updating demo…</p>}
        {error && <div role="alert" className="space-y-2"><p>{error}</p><button className={secondary} disabled={busy} onClick={() => void execute()}>Refresh demo</button></div>}
        {message && <p role="status" className="text-primary">{message}</p>}
        {disabled && <p role="status">This checkout demo is disabled here. No payment can be taken.</p>}
        {data && !disabled && <>
          <p className="font-medium">Demo plan: {data.plan === "plus" ? "Plus" : "Free"}{data.plan === "plus" && data.plusUntil ? ` · until ${date(data.plusUntil)} (Vietnam time)` : ""}</p>
          {order && <section ref={checkoutRef} tabIndex={-1} className="scroll-mt-36 space-y-3 rounded-lg border border-border p-4 focus-visible:outline-primary sm:scroll-mt-20" aria-label="Demo checkout">
            <h3 className="font-semibold">Demo checkout — {price}</h3><p role="status">Demo order: {order.status}</p>
            <p className="break-all text-metadata text-muted-foreground">Reference: {order.id}</p>
            {order.status === "pending" && <><p>Choose a simulated result below. No transfer is needed. This demo order closes at {date(order.expiresAt)} (Vietnam time).</p><div className="flex flex-wrap gap-3"><button className={button} disabled={busy} onClick={action("pay", order.id)}>Simulate successful payment</button><button className={secondary} disabled={busy} onClick={action("cancel", order.id)}>Cancel demo order</button></div>
              <details><summary className="cursor-pointer py-3 text-primary">Test failure or timeout</summary><div className="flex flex-wrap gap-3"><button className={secondary} disabled={busy} onClick={action("fail", order.id)}>Simulate failed payment</button><button className={secondary} disabled={busy} onClick={action("expire-order", order.id)}>Simulate checkout timeout</button></div></details></>}
            {order.status === "paid" && <p>Simulated payment confirmed. Only the demo allowances are unlocked.</p>}
            {["cancelled", "failed", "expired"].includes(order.status) && <p>No demo access was granted by this order. You can start another demo checkout.</p>}
            {order.status === "refunded" && <p>Simulated refund complete. No money moved; demo access from this order ended.</p>}
          </section>}
          <section ref={allowancesRef} tabIndex={-1} className="scroll-mt-36 space-y-4 focus-visible:outline-primary sm:scroll-mt-20" aria-label="Demo allowances">
            <h3 className="font-semibold">Try the allowances</h3>
            <div className="grid gap-6 sm:grid-cols-2">
              <div className="flex flex-col items-start gap-3">
                <p className="font-medium">Demo AI explanations: {data.aiUsed} / {data.limits.ai} today</p>
                <p className="text-support text-muted-foreground">Try an example answer. Resets at midnight in Vietnam.</p>
                <button className={`${secondary} mt-auto`} disabled={busy} onClick={action("use-ai")}>Try one demo explanation</button>
              </div>
              <div className="flex flex-col items-start gap-3 border-t border-border pt-5 sm:border-l sm:border-t-0 sm:pl-6 sm:pt-0">
                <p className="font-medium">Demo personal readings: {data.readings} / {data.limits.readings}</p>
                <p className="text-support text-muted-foreground">Try the counter without changing your saved passages.</p>
                <div className="mt-auto flex flex-wrap gap-2"><button className={secondary} disabled={busy} onClick={action("add-reading")}>Add a demo reading</button><button className={secondary} disabled={busy || data.readings === 0} onClick={action("remove-reading")}>Remove a demo reading</button></div>
              </div>
            </div>
          </section>
          <details className="border-t border-border pt-3"><summary className="min-h-11 cursor-pointer py-3 text-primary">Other test controls</summary><p className="text-support text-muted-foreground">Test an error, expiry or refund, or start again. Simulated errors use no allowance.</p><div className="flex flex-wrap gap-3 py-3"><button className={secondary} disabled={busy} onClick={action("ai-error")}>Simulate AI error</button><button className={secondary} disabled={busy || data.plan !== "plus"} onClick={action("expire-plan")}>Simulate Plus expiry</button><button className={secondary} disabled={busy || order?.status !== "paid"} onClick={action("refund", order?.id)}>Simulate refund</button><button className={secondary} disabled={busy} onClick={action("reset")}>Reset demo only</button></div></details>
        </>}
      </section>}
      <p className="text-support text-muted-foreground">Real checkout will be available only after merchant setup, pricing and usage limits are approved and verified.</p>
    </main>
  </>;
}
