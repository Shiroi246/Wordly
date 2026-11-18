"use client";
import { createContext, useContext } from "react";

const PublicBetaContext = createContext(false);
export const usePublicBeta = () => useContext(PublicBetaContext);
export function PublicBetaProvider({ enabled, children }: { enabled: boolean; children: React.ReactNode }) {
  return <PublicBetaContext.Provider value={enabled}>{children}</PublicBetaContext.Provider>;
}
