/** Illustrative sandbox values, NOT an approved price or live entitlement policy. */
export const DEMO_PLUS = { amount: 79_000, currency: "VND", days: 30 } as const;
export const DEMO_LIMITS = { free: { ai: 3, readings: 3 }, plus: { ai: 30, readings: 20 } } as const;
const DAY = 86_400_000;
export type DemoOrderStatus = "pending" | "paid" | "cancelled" | "failed" | "expired" | "refunded";
export interface DemoOrder { id: string; amount: number; currency: "VND"; status: DemoOrderStatus; createdAt: number; expiresAt: number; paidAt?: number }
interface DemoState { plusUntil: number | null; sourceOrder: string | null; aiDay: string; aiUsed: number; readings: number; orders: DemoOrder[]; touched: number }
export type DemoAction = "create" | "pay" | "cancel" | "fail" | "expire-order" | "refund" | "use-ai" | "ai-error" | "add-reading" | "remove-reading" | "expire-plan" | "reset";
export const DEMO_ACTIONS: DemoAction[] = ["create", "pay", "cancel", "fail", "expire-order", "refund", "use-ai", "ai-error", "add-reading", "remove-reading", "expire-plan", "reset"];
export class DemoError extends Error {
  status: number;
  constructor(message: string, status = 409) { super(message); this.status = status; }
}
function dayInVietnam(now: number) { return new Date(now + 7 * 3_600_000).toISOString().slice(0, 10); }
export function createDemoStore(clock = () => Date.now(), newId = () => crypto.randomUUID()) {
  const users = new Map<string, DemoState>();
  function state(owner: string) {
    const now = clock();
    // This is bounded process memory for local demonstrations, never a payment ledger.
    for (const [id, value] of users) if (now - value.touched > DAY) users.delete(id);
    if (!users.has(owner)) {
      if (users.size >= 500) throw new DemoError("Demo is busy. Try again later.", 429);
      users.set(owner, { plusUntil: null, sourceOrder: null, aiDay: dayInVietnam(now), aiUsed: 0, readings: 0, orders: [], touched: now });
    }
    const s = users.get(owner)!; s.touched = now;
    if (s.aiDay !== dayInVietnam(now)) { s.aiDay = dayInVietnam(now); s.aiUsed = 0; }
    for (const o of s.orders) if (o.status === "pending" && o.expiresAt <= now) o.status = "expired";
    return s;
  }
  function snapshot(owner: string) {
    const s = state(owner), plus = s.plusUntil !== null && s.plusUntil > clock();
    return { enabled: true as const, simulation: true as const, plan: plus ? "plus" as const : "free" as const,
      plusUntil: s.plusUntil, limits: DEMO_LIMITS[plus ? "plus" : "free"], aiUsed: s.aiUsed, aiDay: s.aiDay, readings: s.readings,
      order: s.orders.length ? { ...s.orders[s.orders.length - 1] } : null, price: DEMO_PLUS };
  }
  function act(owner: string, action: DemoAction, orderId?: string) {
    const s = state(owner), now = clock();
    if (action === "reset") { users.delete(owner); return snapshot(owner); }
    if (action === "create") {
      if (snapshot(owner).plan === "plus") throw new DemoError("Demo Plus is already active. Renew after it expires.");
      if (!s.orders.some(o => o.status === "pending")) {
        s.orders = s.orders.slice(-19);
        s.orders.push({ id: newId(), amount: DEMO_PLUS.amount, currency: "VND", status: "pending", createdAt: now, expiresAt: now + 10 * 60_000 });
      }
    } else if (["pay", "cancel", "fail", "expire-order", "refund"].includes(action)) {
      const o = s.orders.find(o => o.id === orderId);
      if (!o) throw new DemoError("Demo order not found for this account.", 404);
      const next = ({ pay: "paid", cancel: "cancelled", fail: "failed", "expire-order": "expired", refund: "refunded" } as const)[action as "pay" | "cancel" | "fail" | "expire-order" | "refund"];
      if (o.status === next) return snapshot(owner); // Retries never grant another period.
      if (action === "refund") {
        if (o.status !== "paid") throw new DemoError("Only a paid demo order can be refunded.");
        if (s.sourceOrder === o.id) { s.plusUntil = now; s.sourceOrder = null; }
      } else {
        if (o.status !== "pending") throw new DemoError("This demo order is closed. Create a new one.");
        if (action === "pay") { o.paidAt = now; s.plusUntil = now + DEMO_PLUS.days * DAY; s.sourceOrder = o.id; }
      }
      o.status = next;
    } else if (action === "expire-plan") {
      if (snapshot(owner).plan !== "plus") throw new DemoError("No active demo Plus period to expire.");
      s.plusUntil = now;
    } else if (action === "use-ai") {
      if (s.aiUsed >= snapshot(owner).limits.ai) throw new DemoError("Demo AI allowance reached. Try Demo Plus or wait until the next day in Vietnam.", 429);
      s.aiUsed++;
    } else if (action === "ai-error") {
      throw new DemoError("Simulated AI failure. No demo allowance was used.", 502);
    } else if (action === "add-reading") {
      if (s.readings >= snapshot(owner).limits.readings) throw new DemoError("Demo reading allowance reached. Existing readings are kept; remove one or try Demo Plus.", 429);
      s.readings++;
    } else if (action === "remove-reading") {
      s.readings = Math.max(0, s.readings - 1);
    } else throw new DemoError("Unknown demo action.", 400);
    return snapshot(owner);
  }
  return { snapshot, act };
}
export type DemoSnapshot = ReturnType<ReturnType<typeof createDemoStore>["snapshot"]>;
