async (page) => {
  // Run: WORDLY_URL=<running app> node scripts/check-reading-questions.mjs --continuity
  // Existing captured MW fixtures; actual clicks/navigation, isolated CLI browser profile.
  const stubs = __STUBS__;
  const results = [];
  const check = (name, pass, detail = "") => results.push(`${pass ? "PASS" : "FAIL"}  ${name}${pass ? "" : ` -> ${detail}`}`);
  await page.route("**/api/dictionary/**", (route) => {
    const url = new URL(route.request().url());
    const word = decodeURIComponent(url.pathname.split("/").pop());
    if (url.searchParams.has("family")) return route.fulfill({ json: { family: [] } });
    if (url.searchParams.has("units")) return route.fulfill({ json: { units: [] } });
    return route.fulfill({ json: stubs[word] ?? { notFound: true, word, suggestions: [] } });
  });
  const origin = new URL(page.url()).origin;
  const reading = `${origin}/reading/cities-congestion`;
  const card = (id) => page.locator(`[data-question-id="${id}"]`);
  const q1 = card("q1-new-roads");
  const q2 = card("q2-strike-roads");
  const click = (name) => page.getByRole("button", { name, exact: true }).click();
  const settle = () => page.waitForTimeout(250);
  const word = async (name) => {
    await page.locator("[data-reading-word]").filter({ hasText: new RegExp(`^${name}$`, "i") }).first().click();
    await page.locator("aside").getByRole("link", { name: "Open in Dictionary", exact: true }).waitFor();
  };
  const close = () => page.getByRole("button", { name: /^Close meanings?$/ }).click();
  const position = () => page.evaluate(() => ({ window: scrollY, article: document.querySelector("article")?.scrollTop ?? 0 }));
  const headingVisible = () => page.locator("main h1").evaluate((el) => {
    const r = el.getBoundingClientRect();
    return r.top >= 0 && r.bottom <= innerHeight && document.activeElement === el;
  });

  for (const width of [1280, 390]) {
    const tag = `${width}px`;
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await page.goto(reading);
    await page.waitForSelector("[data-reading-word]");
    await click("Check your understanding");
    await q1.getByRole("radio", { name: "True", exact: true }).click();
    await q2.getByRole("textbox").fill("alongside");
    await click("Check answers");
    await q1.getByRole("button", { name: "Review in reading", exact: true }).click();
    await word("attractive");
    await click("Add this meaning");
    await page.getByRole("button", { name: "Saved", exact: true }).waitFor();
    const link = page.locator("aside").getByRole("link", { name: "Open in Dictionary", exact: true });
    const href = new URL(await link.getAttribute("href"), origin);
    check(`${tag} resolved lookup carries exact ID`, href.searchParams.get("meaning") === "mw:attractive:adjective:2");
    await settle();
    const before = await position();
    await link.click();
    await page.waitForURL(/\/dictionary/);
    await page.goBack();
    await page.getByRole("button", { name: "Back to questions", exact: true }).waitFor();
    await settle();
    const after = await position();
    check(`${tag} evidence review and scroll survive roundtrip`, Math.abs(after.window - before.window) < 8 && Math.abs(after.article - before.article) < 8, JSON.stringify({ before, after }));
    check(`${tag} saved session count survives`, (await page.locator("article").innerText()).includes("1 meaning saved from this reading"));
    await word("attractive");
    check(`${tag} saved exact meaning remains Saved`, await page.getByRole("button", { name: "Saved", exact: true }).isDisabled());
    await close();
    await click("Back to questions");
    check(`${tag} answers and review grading survive`, await q1.getByRole("radio", { name: "True", exact: true }).getAttribute("aria-checked") === "true" && await q2.getByRole("textbox").inputValue() === "alongside" && await q1.getAttribute("data-status") === "review");
    await page.getByRole("link", { name: "Dictionary", exact: true }).click();
    await page.waitForURL(/\/dictionary/);
    await page.goBack();
    await q2.getByRole("textbox").waitFor();
    check(`${tag} Questions pane survives roundtrip`, await q2.getByRole("textbox").inputValue() === "alongside" && (width !== 390 || await page.getByRole("button", { name: "Questions", exact: true }).getAttribute("aria-pressed") === "true"));
    await click("Check again");
    check(`${tag} reviewed question remains eligible for reveal`, await q1.getAttribute("data-status") === "revealed");

    // Unknown senses stay unknown even after the learner saves one.
    await q1.getByRole("button", { name: "See it in the reading", exact: true }).click();
    await word("relief");
    const uncertain = page.locator("aside").getByRole("link", { name: "Open in Dictionary", exact: true });
    check(`${tag} uncertain lookup stays word-level`, !new URL(await uncertain.getAttribute("href"), origin).searchParams.has("meaning"));
    await page.locator("summary").filter({ hasText: "View dictionary meanings" }).click();
    await page.getByRole("button", { name: "Add this meaning", exact: true }).nth(1).click();
    check(`${tag} learner-selected sense does not create exact contextual link`, !new URL(await uncertain.getAttribute("href"), origin).searchParams.has("meaning"));
    await close();
    await click("Back to questions");
    await q2.getByRole("textbox").fill("ran alongside");
    await card("q3-switched-to-cycling").getByRole("radio", { name: "Not Given", exact: true }).click();
    await card("q4-oslo-bergen").getByRole("radio").nth(1).click();
    await card("q5-fairness").getByRole("radio").nth(1).click();
    await click("Check again");
    await page.locator("[data-questions-complete]").waitFor();
    await page.getByRole("button", { name: "Practice 2 meanings", exact: true }).scrollIntoViewIfNeeded();
    await settle();
    const readingPosition = await position();
    await click("Practice 2 meanings");
    await settle();
    check(`${tag} Practice entry at top with focused visible heading`, await headingVisible() && await page.evaluate(() => scrollY === 0));
    await page.screenshot({ path: `.playwright-cli/continuity-practice-${width}.png` });
    await click("Practice");
    await settle();
    check(`${tag} returning from Practice restores Reading position`, Math.abs((await position()).window - readingPosition.window) < 8);
    await click("Practice 2 meanings");
    for (let i = 0; i < 2; i++) {
      await page.evaluate(() => { window.scrollTo(0, 35); window.__handoffScrollCalls = 0; window.__handoffScrollTo = window.scrollTo; window.scrollTo = function (...args) { window.__handoffScrollCalls++; return window.__handoffScrollTo.apply(this, args); }; });
      await page.locator("main button").first().click();
      await settle();
      check(`${tag} answer ${i + 1} does not reset scroll`, await page.evaluate(() => window.__handoffScrollCalls === 0));
      await page.evaluate(() => { window.scrollTo = window.__handoffScrollTo; });
      await click(i === 0 ? "Next" : "Finish");
    }
    await settle();
    check(`${tag} completion heading focused and visible`, await headingVisible() && await page.evaluate(() => scrollY === 0));
    await page.screenshot({ path: `.playwright-cli/continuity-complete-${width}.png` });
    await page.getByRole("link", { name: "Reading", exact: true }).click();
    await page.getByRole("link").filter({ hasText: "Can cities stay cool?" }).click();
    await page.locator("article").waitFor();
    check(`${tag} populated session does not leak to another passage`, (await page.locator("article").innerText()).includes("0 meanings saved from this reading"));
    await page.goBack();
    await page.waitForURL(`${origin}/reading`);
    await page.goBack();
    await page.getByRole("heading", { name: "Practice complete", exact: true }).waitFor();
    await click("Start a new reading session");
    check(`${tag} explicit new session clears progress`, (await page.locator("article").innerText()).includes("0 meanings saved from this reading") && await page.locator("[data-question-id]").count() === 0);
    await page.getByRole("link", { name: "Reading", exact: true }).click();
    await page.getByRole("link").filter({ hasText: "Can cities stay cool?" }).click();
    await page.locator("article").waitFor();
    check(`${tag} different passage starts clean`, (await page.locator("article").innerText()).includes("0 meanings saved from this reading"));
    await page.getByRole("link", { name: "My Words", exact: true }).click();
    await page.getByRole("link", { name: "Attractive", exact: true }).waitFor();
    const savedHref = new URL(await page.getByRole("link", { name: "Attractive", exact: true }).getAttribute("href"), origin);
    check(`${tag} My Words exact navigation unchanged`, savedHref.searchParams.get("meaning") === "mw:attractive:adjective:2");
  }
  // Mock Auth/learning transport only: exercise the existing keyed account boundary without
  // real accounts, email, or writes to Supabase.
  const ids = ["11111111-1111-4111-8111-111111111111", "22222222-2222-4222-8222-222222222222"];
  const user = (id) => ({ id, aud: "authenticated", role: "authenticated", email: `${id}@example.test`, app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() });
  const token = (id) => [Buffer.from('{"alg":"HS256","typ":"JWT"}').toString("base64url"), Buffer.from(JSON.stringify({ sub: id, exp: Math.floor(Date.now() / 1000) + 3600, role: "authenticated", aud: "authenticated" })).toString("base64url"), "test"].join(".");
  await page.route("https://*.supabase.co/**", (route) => {
    const req = route.request(), path = new URL(req.url()).pathname;
    if (path.endsWith("/token")) {
      const id = req.postDataJSON().email.startsWith(ids[0]) ? ids[0] : ids[1];
      return route.fulfill({ json: { access_token: token(id), refresh_token: `test-${id}`, expires_in: 3600, token_type: "bearer", user: user(id) } });
    }
    if (path.endsWith("/user")) {
      const id = JSON.parse(Buffer.from(req.headers().authorization.split(".")[1], "base64url")).sub;
      return route.fulfill({ json: user(id) });
    }
    if (path.endsWith("/wordly_learning")) return route.fulfill({ json: [] });
    if (path.endsWith("/logout")) return route.fulfill({ status: 204 });
    return route.fulfill({ status: 400, json: { message: "Unexpected mocked account request" } });
  });
  const openReading = async () => {
    await page.getByRole("link", { name: "Reading", exact: true }).click();
    await page.getByRole("link").filter({ hasText: "Why Cities Struggle to Clear Their Roads" }).click();
    await page.locator("article").waitFor();
  };
  await openReading();
  await click("Check your understanding");
  await q2.getByRole("textbox").fill("guest progress");
  for (const id of ids) {
    await page.getByRole("link", { name: "Account", exact: true }).click();
    await page.getByLabel("Email", { exact: true }).fill(`${id}@example.test`);
    await page.getByLabel(/^Password/).fill("wordly-test-only-123");
    await click("Sign in");
    await page.getByText("Synced with your account.", { exact: true }).waitFor();
    await openReading();
    check(`account ${id[0]} does not inherit previous session`, await page.locator("[data-question-id]").count() === 0 && (await page.locator("article").innerText()).includes("0 meanings saved from this reading"));
    await click("Check your understanding");
    await q2.getByRole("textbox").fill("private progress");
    await page.getByRole("link", { name: "Account", exact: true }).click();
    await click("Sign out");
    await page.getByRole("heading", { name: "Sign in", exact: true }).waitFor();
    await openReading();
    check(`sign-out ${id[0]} discards transient session`, await page.locator("[data-question-id]").count() === 0);
  }
  return results.join("\n");
}
