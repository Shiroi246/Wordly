"use client";

import { createContext, useContext } from "react";

const BillingDemoContext = createContext(false);
export const useBillingDemo = () => useContext(BillingDemoContext);
export function BillingDemoProvider({ enabled, children }: { enabled: boolean; children: React.ReactNode }) {
  return <BillingDemoContext.Provider value={enabled}>{children}</BillingDemoContext.Provider>;
}
