"use client";
import { useEffect, useState } from "react";
/** Recheck due dates while an open tab crosses a review time or regains focus. */
export function useReviewClock() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const refresh = () => setNow(Date.now());
    const timer = window.setInterval(refresh, 60_000);
    window.addEventListener("focus", refresh);
    return () => { clearInterval(timer); window.removeEventListener("focus", refresh); };
  }, []);
  return now;
}
