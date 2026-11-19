// Run against a local production build. This simulates missing APIs, not old WebKit.
async (page) => {
  const base = new URL(page.url()).origin;
  if (!["localhost", "127.0.0.1"].includes(new URL(base).hostname)) throw Error("Use a local test server.");
  const context = await page.context().browser().newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const errors = [];
  try {
    await context.addInitScript(() => { AbortSignal.any = undefined; AbortSignal.timeout = undefined; });
    const mobile = await context.newPage();
    mobile.on("pageerror", error => errors.push(error.message));
    for (const route of ["/", "/reading", "/dictionary", "/my-words", "/account", "/reading/urban-transport"]) {
      await mobile.goto(base + route);
      await mobile.locator("main").waitFor();
      if (await mobile.evaluate(() => document.documentElement.scrollWidth > innerWidth)) throw Error(`Overflow: ${route}`);
    }
    if (errors.length) throw Error(errors.join("\n"));
  } finally { await context.close(); }

  const stalled = await page.context().browser().newContext();
  try {
    await stalled.addInitScript(() => {
      // Same public project fixture as account.playwright.js; never a real token.
      localStorage.setItem("sb-hstdviqfpvyhmvoyaahb-auth-token", JSON.stringify({ access_token: "expired-test-token", refresh_token: "test-only", expires_at: 1, expires_in: 3600, token_type: "bearer", user: { id: "11111111-1111-4111-8111-111111111111" } }));
      const original = window.fetch;
      window.fetch = (input, init) => String(input).includes(".supabase.co") ? new Promise(() => {}) : original(input, init);
    });
    const waiting = await stalled.newPage();
    await waiting.goto(base);
    await waiting.getByRole("button", { name: "Reload Wordly" }).waitFor({ timeout: 20_000 });
    if (await waiting.locator("main").count()) throw Error("Unresolved identity must not expose guest learning storage");
  } finally { await stalled.close(); }
  return { result: "PASS", routes: 6, errors, startupRetry: true, identityBoundaryPreserved: true };
}
