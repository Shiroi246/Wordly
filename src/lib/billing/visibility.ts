// Fail closed for the public beta, even if a demo flag was copied from local env.
export function billingDemoVisible(host: string | null) {
  if (process.env.WORDLY_PUBLIC_BETA === "1" || process.env.WORDLY_BILLING_DEMO !== "1" || !host) return false;
  return /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host);
}
