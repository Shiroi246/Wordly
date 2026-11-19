"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { useAccount } from "@/components/account-provider";
import { useLanguage } from "@/components/language-provider";
import { advanceGuide, guideKey, initializeGuide, readGuide } from "@/lib/getting-started";

const event = "wordly_getting_started_changed";
const readyOwners = new Set<string | null>();
function subscribe(notify: () => void) {
  window.addEventListener("storage", notify);
  window.addEventListener(event, notify);
  return () => { window.removeEventListener("storage", notify); window.removeEventListener(event, notify); };
}

/** Runs inside the existing resolved-account boundary, including non-Home entries. */
export function GettingStartedVisit() {
  const { user } = useAccount();
  const owner = user?.id ?? null;
  const path = usePathname();
  useEffect(() => {
    try {
      const status = initializeGuide(localStorage, sessionStorage, owner, path);
      // Verify persistence before showing even a resumed guide.
      localStorage.setItem(guideKey(owner), status);
      readyOwners.add(owner);
    } catch { readyOwners.delete(owner); }
    window.dispatchEvent(new Event(event));
  }, [owner, path]);
  return null;
}

export function GettingStartedGuide() {
  const { user } = useAccount();
  const { language } = useLanguage();
  const path = usePathname();
  const box = useRef<HTMLElement>(null);
  const [position, setPosition] = useState<{ x: number; y: number; arrow: number; below: boolean; phase: "home" | "word" | "add"; href: string; path: string } | null>(null);
  const owner = user?.id ?? null;
  const state = useSyncExternalStore(subscribe, () => {
    if (!readyOwners.has(owner)) return null;
    try { return readGuide(localStorage, owner); } catch { return null; }
  }, () => null);
  const advance = useCallback((next: "reading" | "completed" | "skipped") => {
    try { advanceGuide(localStorage, owner, next); } catch { readyOwners.delete(owner); }
    window.dispatchEvent(new Event(event));
  }, [owner]);
  const active = (state === "new" && path === "/") || (state === "reading" && path.startsWith("/reading/"));
  useEffect(() => {
    if (!active) return;
    let frame = 0;
    let scrolledHome = false;
    let clickedAdd: HTMLButtonElement | null = null;
    const visible = (el: HTMLElement) => {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height || r.top < 0 || r.bottom > innerHeight) return false;
      for (let parent = el.parentElement; parent; parent = parent.parentElement) {
        if (/(auto|scroll|hidden)/.test(getComputedStyle(parent).overflowY)) {
          const clip = parent.getBoundingClientRect();
          if (r.top < clip.top || r.bottom > clip.bottom) return false;
        }
      }
      return true;
    };
    const update = () => {
      if (clickedAdd?.isConnected && clickedAdd.disabled) { advance("completed"); return; }
      const home = path === "/";
      const add = Array.from(document.querySelectorAll<HTMLButtonElement>("[data-guide-add]:not(:disabled)")).find(visible);
      const lookupOpen = document.querySelector('button[aria-label^="Close meaning"]');
      const phase: "home" | "word" | "add" = home ? "home" : add ? "add" : "word";
      const target = home ? document.querySelector<HTMLElement>("[data-guide-reading]") : add ?? (!lookupOpen ? document.querySelector<HTMLElement>("[data-reading-word]") : null);
      if (!target || !visible(target) || !box.current) { setPosition(null); return; }
      const r = target.getBoundingClientRect();
      const b = box.current.getBoundingClientRect();
      const headerBottom = document.querySelector("header")?.getBoundingClientRect().bottom ?? 0;
      const minY = Math.max(8, headerBottom + 8);
      const above = r.top - b.height - 12;
      // Home guidance stays below the row, keeping the Dictionary search clear.
      const below = home || (phase === "add" && r.bottom + 12 + b.height <= innerHeight - 8) || above < minY;
      const y = below ? r.bottom + 12 : above;
      if (home && !scrolledHome && y + b.height > innerHeight - 8) {
        scrolledHome = true;
        window.scrollBy({ top: y + b.height - innerHeight + 16 });
        return;
      }
      if (y + b.height > innerHeight - 8) { setPosition(null); return; }
      const anchor = r.left + Math.min(r.width / 2, 42);
      const x = Math.max(8, Math.min(anchor - 32, innerWidth - b.width - 8));
      const next = { x, y, arrow: anchor - x, below, phase, href: target.getAttribute("href") ?? "", path };
      setPosition(old => JSON.stringify(old) === JSON.stringify(next) ? old : next);
    };
    const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(update); };
    const click = (e: MouseEvent) => {
      const target = e.target instanceof Element ? e.target : null;
      if (path === "/" && target?.closest("[data-guide-reading]")) advance("reading");
      const add = target?.closest<HTMLButtonElement>("[data-guide-add]:not(:disabled)");
      if (add) clickedAdd = add;
      schedule();
    };
    const submit = (e: Event) => {
      if (e.target instanceof HTMLFormElement && e.target.querySelector("#dictionary-search")) advance("skipped");
    };
    const mutations = new MutationObserver(schedule);
    mutations.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "disabled"] });
    const sizes = new ResizeObserver(schedule);
    if (box.current) sizes.observe(box.current);
    window.addEventListener("scroll", schedule, true);
    window.addEventListener("resize", schedule);
    document.addEventListener("click", click, true);
    document.addEventListener("submit", submit, true);
    schedule();
    return () => { cancelAnimationFrame(frame); mutations.disconnect(); sizes.disconnect(); window.removeEventListener("scroll", schedule, true); window.removeEventListener("resize", schedule); document.removeEventListener("click", click, true); document.removeEventListener("submit", submit, true); };
  }, [active, path, advance]);
  if (!active) return null;
  const phase = position?.phase ?? (path === "/" ? "home" : "word");
  const vi = language === "VI";
  const title = phase === "home" ? (vi ? "Bắt đầu ở đây" : "Start here") : phase === "word" ? (vi ? "Tra một từ" : "Check a word") : (vi ? "Add để lưu nghĩa này" : "Add saves this meaning");
  const copy = phase === "home" ? (vi ? "Chọn một bài đọc ngắn. Bạn có thể tra từ khi đọc." : "Choose a short reading. You can check words as you read.") : (vi ? "Chạm vào một từ trong bài để xem các nghĩa." : "Tap any word in the reading to see its meanings.");
  return <aside ref={box} role="note" aria-label={title} data-coach-mark data-phase={phase} className={`fixed z-50 w-72 max-w-[calc(100vw-16px)] rounded-sm border border-border-strong bg-surface px-4 shadow-sm ${phase === "add" ? "pt-1" : "pt-3"}`} style={{ left: position?.x ?? 0, top: position?.y ?? 0, visibility: position?.path === path ? "visible" : "hidden" }}>
    <span aria-hidden="true" data-coach-pointer className={`absolute h-3 w-3 rotate-45 border-border-strong bg-surface ${position?.below ? "-top-[7px] border-l border-t" : "-bottom-[7px] border-b border-r"}`} style={{ left: (position?.arrow ?? 32) - 6 }} />
    <h2 className="text-control font-semibold text-primary">{title}</h2>
    {phase !== "add" && <p className="mt-1 text-support">{copy}</p>}
    <div className={`flex items-center justify-between gap-3 ${phase === "add" ? "" : "mt-1"}`}>
      <button type="button" onClick={() => advance("skipped")} className="min-h-11 text-support text-muted-foreground underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">{vi ? "Bỏ qua" : "Skip"}</button>
      {phase === "home" && position?.href && <Link href={position.href} onClick={() => advance("reading")} className="inline-flex min-h-11 items-center text-control font-medium text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">{vi ? "Bắt đầu đọc →" : "Start reading →"}</Link>}
    </div>
  </aside>;
}
