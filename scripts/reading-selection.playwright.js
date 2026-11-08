async (page) => {
  // Real-mouse checks for Reading: click vs native text selection. Run via
  // `npm run check:reading-selection` (see scripts/check-reading-selection.mjs).
  // Input is page.mouse (real events). window.getSelection() is only READ afterwards,
  // never built. The dictionary API is stubbed: these checks are about input handling.
  const results = [];
  const check = (name, pass, detail = "") => results.push(`${pass ? "PASS" : "FAIL"}  ${name}${pass ? "" : "  -> " + detail}`);

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.route("**/api/dictionary/**", (route) => route.fulfill({ json: { notFound: true, word: "x", suggestions: [] } }));
  await page.reload();
  await page.waitForSelector("[data-reading-word]");

  const rectOf = (word, sentence, nth = 0) =>
    page.evaluate(({ word, sentence, nth }) => {
      const tokens = [...document.querySelectorAll("[data-reading-word]")].filter(
        (el) => el.textContent.trim().toLowerCase() === word && el.closest("[data-sentence]").dataset.sentence.includes(sentence)
      );
      const el = tokens[nth];
      el.scrollIntoView({ block: "center" });
      const r = el.getBoundingClientRect();
      return { l: r.left, r: r.right, w: r.width, cy: r.top + r.height / 2 };
    }, { word, sentence, nth });
  const drag = async (x1, x2, y) => {
    await page.mouse.move(x1, y);
    await page.mouse.down();
    await page.mouse.move((x1 + x2) / 2, y, { steps: 5 });
    await page.mouse.move(x2, y, { steps: 5 });
    await page.mouse.up();
  };
  const clickWord = async (word, sentence) => {
    const r = await rectOf(word, sentence);
    await page.mouse.move(r.l + r.w / 2, r.cy);
    await page.mouse.down();
    await page.mouse.up();
  };
  const heading = async (expected) => {
    for (let i = 0; i < 20; i++) {
      const text = ((await page.locator("aside h2").first().textContent({ timeout: 200 }).catch(() => "")) || "").trim().toLowerCase();
      if (text === expected) return text;
      await page.waitForTimeout(150);
    }
    return ((await page.locator("aside h2").first().textContent({ timeout: 200 }).catch(() => "")) || "").trim().toLowerCase() || "(no panel)";
  };
  const selection = () => page.evaluate(() => ({ text: String(getSelection()).trim(), collapsed: getSelection().isCollapsed }));
  const closePanel = async () => {
    await page.locator('aside button[aria-label^="Close"]').click().catch(() => {});
    await page.waitForTimeout(250);
  };
  const layout = () =>
    page.evaluate(() => JSON.stringify({
      paragraphs: [...document.querySelectorAll(".prototype-reading p")].map((p) => Math.round(p.getBoundingClientRect().height * 10)),
      tokens: [...document.querySelectorAll("[data-reading-word]")].filter((_, i) => i % 25 === 0).map((t) => { const r = t.getBoundingClientRect(); return [Math.round(r.left * 10), Math.round((r.top + scrollY) * 10)]; }),
    }));

  const S1 = "keeping urban areas comfortable";
  const S2 = "raise demand for air conditioning";
  const S3 = "limited green space";
  const before = await layout();

  // 1. A real click looks up exactly one token.
  await clickWord("conditioning", S2);
  check("1 click `conditioning` -> exactly that token", (await heading("conditioning")) === "conditioning" && (await selection()).collapsed, await heading("conditioning"));

  // 2. A real drag over `air conditioning` -> native selection + that exact span.
  await closePanel();
  let a = await rectOf("air", S2), c = await rectOf("conditioning", S2);
  await drag(a.l + a.w / 2, c.r - 1, a.cy);
  let sel = await selection();
  // A drag that starts mid-word natively selects part of that word; the lookup span is whole tokens.
  check("2 drag `air conditioning` -> a native selection exists", !sel.collapsed && sel.text.endsWith("conditioning") && sel.text.includes(" "), JSON.stringify(sel));
  check("2 drag `air conditioning` -> lookup target is the phrase", (await heading("air conditioning")) === "air conditioning", await heading("air conditioning"));
  await page.waitForTimeout(700);
  check("2 no second single-word lookup after the drag's click", (await heading("air conditioning")) === "air conditioning" && !(await selection()).collapsed, await heading("air conditioning"));

  // 3. Another ordinary two-word span.
  await closePanel();
  let u = await rectOf("urban", S1), ar = await rectOf("areas", S1);
  await drag(u.l + u.w / 2, ar.r - 1, u.cy);
  sel = await selection();
  check("3 drag `urban areas` -> native selection + exact span", !sel.collapsed && sel.text.endsWith("areas") && (await heading("urban areas")) === "urban areas", JSON.stringify(sel) + " " + (await heading("urban areas")));

  // 4. Partway through words, both directions, and from/into whitespace.
  await closePanel();
  let k = await rectOf("comfortable", S1), d = await rectOf("during", S1);
  await drag(k.l + k.w * 0.4, d.l + d.w * 0.6, k.cy);
  check("4a mid-word start/end -> whole tokens `comfortable during`", (await heading("comfortable during")) === "comfortable during", await heading("comfortable during"));
  await closePanel();
  k = await rectOf("comfortable", S1); d = await rectOf("during", S1);
  await drag(d.l + d.w * 0.6, k.l + k.w * 0.4, k.cy);
  check("4b right-to-left drag -> same span", (await heading("comfortable during")) === "comfortable during", await heading("comfortable during"));
  await closePanel();
  u = await rectOf("urban", S1); ar = await rectOf("areas", S1);
  // (Chromium itself yields an empty selection when a drag starts at the exact centre of a space,
  // even in plain text, so start/end well inside the gaps.)
  await drag(u.l - 3.5, ar.r + 3, u.cy);
  check("4c start/end in whitespace around `urban areas`", (await heading("urban areas")) === "urban areas", await heading("urban areas"));

  await closePanel();
  check("closing the inspector clears the native highlight", (await selection()).collapsed, "selection still present");

  // 5. Ordinary single clicks still work after selections.
  await closePanel();
  await clickWord("green", S3);
  check("5 click `green` after selections -> exactly that token", (await heading("green")) === "green" && (await selection()).collapsed, await heading("green"));

  // 7. Closing the inspector keeps reading continuity (position + focus returns to the word).
  await closePanel();
  u = await rectOf("urban", S1); ar = await rectOf("areas", S1);
  await drag(u.l + u.w / 2, ar.r - 1, u.cy);
  await heading("urban areas");
  const y0 = await page.evaluate(() => scrollY);
  await closePanel();
  await page.waitForTimeout(700);
  const y1 = await page.evaluate(() => scrollY);
  const focused = await page.evaluate(() => ({ id: document.activeElement?.id ?? "", text: document.activeElement?.textContent ?? "" }));
  check("7 closing the inspector keeps the reading position", Math.abs(y1 - y0) < 3, `scrollY ${y0} -> ${y1}`);
  check("7 focus returns to the first word of the span", focused.id.startsWith("reading-word-") && focused.text === "urban", JSON.stringify(focused));

  // 6. Selecting and closing caused no reflow.
  check("6 no text reflow after all selections", (await layout()) === before, "paragraph heights or token positions changed");

  // 8. Selections that cross a sentence or a paragraph fail safely (no lookup, no odd span).
  await closePanel();
  const edges = await page.evaluate(() => {
    const ps = [...document.querySelectorAll(".prototype-reading p")];
    const toks = (p) => [...p.querySelectorAll("[data-reading-word]")];
    const sentences = [...ps[0].querySelectorAll("[data-sentence-key]")];
    const lastOfS1 = toks(sentences[0]).at(-1), firstOfS2 = toks(sentences[1])[0];
    const lastOfP0 = toks(ps[0]).at(-1), firstOfP1 = toks(ps[1])[0];
    window.scrollTo(0, ps[0].getBoundingClientRect().top + scrollY - 120);
    const R = (e) => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
    return { s1: R(lastOfS1), s2: R(firstOfS2), p0: R(lastOfP0), p1: R(firstOfP1) };
  });
  const emptyPanel = async () => (await page.locator("aside").innerText()).includes("Tap a word");
  await page.mouse.move(edges.s1.x, edges.s1.y); await page.mouse.down(); await page.mouse.move(edges.s2.x, edges.s2.y, { steps: 6 }); await page.mouse.up();
  await page.waitForTimeout(500);
  check("8a drag across two sentences -> no lookup", await emptyPanel(), "a panel opened");
  await page.mouse.move(edges.p0.x, edges.p0.y); await page.mouse.down(); await page.mouse.move(edges.p1.x, edges.p1.y, { steps: 6 }); await page.mouse.up();
  await page.waitForTimeout(500);
  check("8b drag across two paragraphs -> no lookup", await emptyPanel(), "a panel opened");

  // 9. Keyboard: one tab stop per paragraph; arrows move between words; Enter looks one up.
  await page.reload();
  await page.waitForSelector("[data-reading-word]");
  check("9 tab stops: one per paragraph, not one per word", (await page.locator('[data-reading-word][tabindex="0"]').count()) === 5, String(await page.locator('[data-reading-word][tabindex="0"]').count()));
  let reached = false;
  for (let i = 0; i < 20 && !reached; i++) {
    await page.keyboard.press("Tab");
    reached = await page.evaluate(() => document.activeElement?.hasAttribute("data-reading-word"));
  }
  const first = await page.evaluate(() => document.activeElement?.textContent);
  await page.keyboard.press("ArrowRight");
  const second = await page.evaluate(() => document.activeElement?.textContent);
  await page.keyboard.press("Enter");
  check("9 keyboard: Tab reaches the passage, arrow moves a word, Enter looks it up", reached && first === "As" && second === "cities" && (await heading("cities")) === "cities", JSON.stringify({ reached, first, second }));
  await page.keyboard.press("Tab");
  const afterTab = await page.evaluate(() => document.activeElement?.textContent);
  check("9 Tab leaves the paragraph instead of stepping word by word", afterTab !== "grow", String(afterTab));

  return results.join("\n");
}
