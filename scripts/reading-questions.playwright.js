async (page) => {
  // Real-browser checks for Reading Questions V1 (desktop, then ~390px). Run via `npm run check:reading-questions`
  // (see scripts/check-reading-questions.mjs). __STUBS__ is replaced with real captured Merriam-Webster lookups
  // resolved offline from the production code. Word clicks use real mouse input; answers use real clicks and typing.
  const stubs = __STUBS__;
  const results = [];
  const check = (name, pass, detail = "") => results.push(`${pass ? "PASS" : "FAIL"}  ${name}${pass ? "" : "  -> " + detail}`);
  const UNRESOLVED_LIST = new RegExp("(^|\n)Meanings(\n|$)"); // the neutral unresolved label (case-sensitive: "Show other uses" is not it)
  const SINGLE_LABEL = new RegExp("(^|\n)Meaning(\n|$)"); // the single-candidate label: these controls retain several senses
  const wait = (ms) => page.waitForTimeout(ms);

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.route("**/api/dictionary/**", (route) => {
    const url = new URL(route.request().url());
    const word = decodeURIComponent(url.pathname.split("/").pop());
    if (url.searchParams.get("family") === "1") return route.fulfill({ json: { family: [] } });
    if (url.searchParams.get("wikt") === "1") return route.fulfill({ json: { notFound: true, word, suggestions: [] } });
    if (url.searchParams.get("units") === "1") return route.fulfill({ json: { units: [] } });
    return route.fulfill({ json: stubs[word] ?? { notFound: true, word, suggestions: [] } });
  });
  const origin = new URL(page.url()).origin;
  const url = `${origin}/reading/cities-congestion`;

  const Q = { roads: "q1-new-roads", strike: "q2-strike-roads", cycling: "q3-switched-to-cycling", oslo: "q4-oslo-bergen", fair: "q5-fairness" };
  const card = (id) => page.locator(`[data-question-id="${id}"]`);
  const choose = (id, text) => card(id).locator('[role="radio"]', { hasText: text }).click();
  const status = async (id) => (await card(id).getAttribute("data-status")) ?? "(none)";
  const statuses = async () => Object.fromEntries(await Promise.all(Object.entries(Q).map(async ([k, id]) => [k, await status(id)])));
  const checked = async (id, text) => (await card(id).locator('[role="radio"]', { hasText: text }).getAttribute("aria-checked")) === "true";
  const clickByText = (name) => page.getByRole("button", { name, exact: true }).click();
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem("wordly_saved_words") || "[]").map((w) => w.id));
  const pageText = () => page.evaluate(() => document.body.innerText);
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  const visible = (selector) => page.evaluate((s) => [...document.querySelectorAll(s)].some((el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden"), selector);
  const inViewport = (selector) => page.evaluate((s) => {
    const el = [...document.querySelectorAll(s)].find((e) => e.getClientRects().length > 0);
    if (!el) return false;
    const r = el.getBoundingClientRect();
    return r.bottom > 0 && r.top < window.innerHeight;
  }, selector);
  const markedParagraphs = () => page.evaluate(() => [...document.querySelectorAll("[data-evidence-region]")].map((p) => p.id));
  const rectOf = (word, sentence) => page.evaluate(({ word, sentence }) => {
    const el = [...document.querySelectorAll("[data-reading-word]")].filter((t) => t.getClientRects().length > 0 && t.textContent.trim().toLowerCase() === word && t.closest("[data-sentence]").dataset.sentence.includes(sentence))[0];
    if (!el) return null;
    el.scrollIntoView({ block: "center" });
    const r = el.getBoundingClientRect();
    return { l: r.left, w: r.width, cy: r.top + r.height / 2 };
  }, { word, sentence });
  const clickWord = async (word, sentence) => {
    const r = await rectOf(word, sentence);
    if (!r) return false;
    await wait(150);
    const r2 = await rectOf(word, sentence);
    await page.mouse.move(r2.l + r2.w / 2, r2.cy);
    await page.mouse.down();
    await page.mouse.up();
    return true;
  };
  const panelHeading = async (expected) => {
    for (let i = 0; i < 25; i++) {
      const text = ((await page.locator("aside h2").first().textContent({ timeout: 200 }).catch(() => "")) || "").trim().toLowerCase();
      if (text === expected) return text;
      await wait(150);
    }
    return ((await page.locator("aside h2").first().textContent({ timeout: 200 }).catch(() => "")) || "").trim().toLowerCase() || "(no panel)";
  };
  const saveCurrent = async () => {
    const fallback = page.locator("aside details[data-dictionary-meanings]:not([open]) > summary");
    if (await fallback.count()) await fallback.click();
    // Save the first displayed exact meaning directly; no intermediate chooser.
    for (let i = 0; i < 30; i++) {
      if ((await page.locator("aside button", { hasText: "Add this meaning" }).count()) > 0) break;
      await wait(150);
    }
    await page.locator("aside button", { hasText: "Add this meaning" }).first().click();
    await wait(250);
  };
  const closePanel = async () => { await page.locator('aside button[aria-label^="Close"]').click().catch(() => {}); await wait(300); };

  const PASSAGE_SENTENCE = "Wider streets and new highways seem to offer extra space";
  const FORBIDDEN_REVEALS = ["Answer:", "Cycling is not mentioned", "It depends on where different groups live", "Delays rose most on the roads"];

  // =====================================================================================================================
  // DESKTOP (1280 x 900)
  // =====================================================================================================================
  await page.goto(url);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForSelector("[data-reading-word]");

  check("D1 end of passage: the primary action is 'Check your understanding'", (await page.getByRole("button", { name: "Check your understanding", exact: true }).count()) === 1);
  check("D1 no 'Finish without questions' / skip control, and 'Finish reading' is not the end-of-passage action here", (await page.getByRole("button", { name: /Finish without questions|Skip questions/ }).count()) === 0 && (await page.getByRole("button", { name: "Finish reading", exact: true }).count()) === 0);
  check("D1 no estimated reading time is shown to the learner", !/~\s*\d+\s*min/.test(await pageText()));
  check("D1 questions are not shown while reading", (await page.locator("[data-question-id]").count()) === 0);

  // ---- Selective Context Support POC (attractive, alternative validated; alongside and relief are negative controls: relief's mapping was removed in the final audit, 2026-11-12) ----------------
  const panelText = () => page.locator("aside").innerText();
  const openWord = async (word, sentence) => { await clickWord(word, sentence); await panelHeading(word); await wait(400); const fallback=page.locator("aside details[data-dictionary-meanings]:not([open]) > summary"); if(await fallback.count()) await fallback.click(); return panelText(); };
  const addDirect = async () => { await page.locator("aside button", { hasText: "Add this meaning" }).first().click(); await wait(300); };
  const SUPPORTED = [["attractive", "Faster journeys make driving more attractive", "mw:attractive:adjective:2", "Appealing; having qualities people like"], ["alternative", "gave drivers a realistic alternative", "mw:alternative:noun:1", "Another choice"]];
  for (const [word, sentence, id, gloss] of SUPPORTED) {
    const text = await openWord(word, sentence);
    check("C " + word + ": no chooser; 'Meaning here' with the sense's short gloss", text.includes("Meaning here") && !/isn[’']t sure which meaning/i.test(text) && text.includes(gloss), text.slice(0, 200));
    check("C " + word + ": the other meanings stay reachable", (await page.locator("aside a", { hasText: /Open in Dictionary/i }).count()) > 0);
    if (word === "attractive") {
      await page.evaluate(() => {
        window.wordlyOriginalSetItem = Storage.prototype.setItem;
        Storage.prototype.setItem = function (key, value) {
          if (key === "wordly_saved_words") throw new DOMException("Full", "QuotaExceededError");
          return window.wordlyOriginalSetItem.call(this, key, value);
        };
      });
      await addDirect();
      check("C failed save: no stored meaning and Add stays available", !(await saved()).includes(id) && await page.locator("aside button", { hasText: "Add this meaning" }).first().isEnabled());
      check("C failed save: storage error is visible", await page.getByRole("alert").filter({ hasText: "could not be saved" }).isVisible());
      await page.evaluate(() => { Storage.prototype.setItem = window.wordlyOriginalSetItem; });
    }
    await addDirect();
    check("C " + word + ": Add saves exactly " + id + ", with no second confirmation", (await saved()).includes(id), JSON.stringify(await saved()));
    await closePanel();
  }
  const alongText = await openWord("alongside", "ran alongside busy transit lines");
  check("C alongside (negative control): unresolved neutral `Meanings` list (no false 'Meaning here', no resolved or chosen state, no single-meaning label)", UNRESOLVED_LIST.test(alongText) && !/isn.t sure which meaning|pick the one you mean|which meaning fits/i.test(alongText) && !alongText.includes("Meaning here") && !alongText.includes("Your choice") && !SINGLE_LABEL.test(alongText) && (await page.locator("aside [data-reading-sense]", { hasText: /Along or close at the side/ }).count()) === 1, alongText.slice(0, 200));
  await closePanel();
  const relText = await openWord("relief", "the relief rarely lasts");
  check("C relief (negative control, mapping removed): unresolved neutral `Meanings` list (no false 'Meaning here', no resolved or chosen state, no single-meaning label)", UNRESOLVED_LIST.test(relText) && !/isn.t sure which meaning|pick the one you mean|which meaning fits/i.test(relText) && !relText.includes("Meaning here") && !relText.includes("Your choice") && !SINGLE_LABEL.test(relText), relText.slice(0, 200));
  check("C relief: both plausible senses stay reachable (the feeling, and the reducing of something unpleasant)", /pleasant and relaxed feeling/i.test(relText) && /an easing of a problem/i.test(relText), relText.slice(0, 400));
  check("C alongside/relief: nothing was selected or saved silently", (await saved()).length === 2 && !(await saved()).some((x) => x.startsWith("mw:relief")) && !(await saved()).some((x) => x.startsWith("mw:alongside")));
  await closePanel();
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("wordly_saved_words") || "[]").map((w) => [w.id, w.word, w.sourceWord]));
  check("C saved items keep the canonical word and the encountered surface", JSON.stringify([...stored].sort()) === JSON.stringify([["mw:alternative:noun:1", "alternative", "alternative"], ["mw:attractive:adjective:2", "attractive", "attractive"]]), JSON.stringify(stored));
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForSelector("[data-reading-word]");

  await clickByText("Check your understanding");
  await page.waitForSelector("[data-question-id]");
  check("D2 all 5 questions are on screen together (no one-question-per-page)", (await page.locator("[data-question-id]").count()) === 5 && (await visible("[data-question-id]")));
  const boxes = await page.evaluate(() => { const a = document.querySelector("article").getBoundingClientRect(); const s = document.querySelector('section[aria-label="Check your understanding"]').getBoundingClientRect(); return { articleRight: a.right, sectionLeft: s.left, articleTop: a.top, sectionTop: s.top }; });
  check("D2 desktop layout: passage on the left, questions on the right, side by side", boxes.articleRight <= boxes.sectionLeft + 1 && Math.abs(boxes.articleTop - boxes.sectionTop) < 40, JSON.stringify(boxes));
  check("D2 the passage stays readable and clickable beside the questions", (await visible("[data-reading-word]")) && (await overflow()) <= 1, String(await overflow()));
  check("D2 saved vocabulary count is still shown, and no questions have been graded", (await pageText()).includes("0 meanings saved") && Object.values(await statuses()).every((s) => s === "open"));

  // Answer in any order; leave Q3 and Q5 unanswered.
  await choose(Q.oslo, "Oslo spent the income");
  await choose(Q.roads, "False");
  await card(Q.strike).locator("input").fill("ran alongside");
  check("D3 answers can be given in any order and are kept", (await checked(Q.oslo, "Oslo spent the income")) && (await checked(Q.roads, "False")) && (await card(Q.strike).locator("input").inputValue()) === "ran alongside");
  const selectedBg = await card(Q.oslo).locator('[role="radio"][aria-checked="true"]').evaluate((el) => getComputedStyle(el).backgroundColor);
  check("D3 a selected, ungraded answer is neutral (not green)", !["rgb(234, 242, 236)", "rgb(237, 244, 237)"].includes(selectedBg), selectedBg);
  check("D3 no result, tick or score appears while answering", (await status(Q.roads)) === "open" && !/\b\d\s*\/\s*5\b|score/i.test(await pageText()));

  // Vietnamese support is for the question objects only.
  await clickByText("Tiếng Việt");
  const viText = await card(Q.roads).innerText();
  check("D4 Vietnamese support shows the question and its options together", viText.includes("Xây thêm đường mới") && viText.includes("Đúng") && viText.includes("Không được đề cập"), viText);
  check("D4 the passage is not translated", (await page.locator("article [lang=vi]").count()) === 0);
  check("D4 using Vietnamese changes no answer or state", (await checked(Q.roads, "False")) && (await status(Q.roads)) === "open");
  await clickByText("Tiếng Việt");
  check("D4 Vietnamese turns off again; English stays primary", (await page.locator('section[aria-label="Check your understanding"] [lang=vi]').count()) === 0);

  // First check: nothing revealed, nothing saved.
  await clickByText("Check answers");
  await wait(200);
  let st = await statuses();
  check("D5 first check: correct answers are marked, the rest ask for another look", st.roads === "correct" && st.oslo === "correct" && st.strike === "correct" && st.cycling === "review" && st.fair === "review", JSON.stringify(st));
  const afterFirst = await pageText();
  check("D5 first check reveals no correct answer and no explanation", FORBIDDEN_REVEALS.every((text) => !afterFirst.includes(text)), FORBIDDEN_REVEALS.filter((t) => afterFirst.includes(t)).join());
  check("D5 an unanswered question gets 'Take another look' with 'Review in reading', not a penalty", (await card(Q.cycling).innerText()).includes("Take another look") && (await card(Q.cycling).getByRole("button", { name: "Review in reading" }).count()) === 1);
  check("D5 a correct answer has no long explanation, only an optional 'See it in the reading'", (await card(Q.roads).getByRole("button", { name: "See it in the reading" }).count()) === 1 && !(await card(Q.roads).innerText()).includes("New roads help"));
  check("D5 'Check again' is disabled until something has changed or been reviewed", await page.getByRole("button", { name: "Check again", exact: true }).isDisabled());
  const lead = await page.evaluate(() => { const el = document.querySelector('[data-question-id][data-status="review"]'); const r = el.getBoundingClientRect(); const a = document.activeElement; return { id: el.dataset.questionId, top: r.top, vh: window.innerHeight, focusReview: el.contains(a) && a.hasAttribute("data-review-control"), marked: document.querySelectorAll("[data-evidence-region]").length, reading: [...document.querySelectorAll("[data-reading-word]")].some((w) => w.getClientRects().length > 0) }; });
  check("D5 after Check answers the Questions pane leads to the first question needing review: in view, focus on its Review control, no evidence opened", lead.id === Q.cycling && lead.top >= 0 && lead.top < lead.vh && lead.focusReview && lead.marked === 0, JSON.stringify(lead));
  check("D5 the review block says what to do: 'Take another look', 'Review the relevant part of the reading, then try again.', an actionable 'Review in reading' (and no red)", (await card(Q.cycling).innerText()).includes("Review the relevant part of the reading, then try again.") && !/rgb\(164, 59, 53\)/.test(await card(Q.cycling).locator('[role="status"]').evaluate((el) => getComputedStyle(el).color + getComputedStyle(el).backgroundColor + getComputedStyle(el).borderColor)));
  check("D5 a confirmed-correct choice is green with '✓ Correct answer'", (await card(Q.oslo).innerText()).includes("Correct answer") && (await card(Q.oslo).locator('[role="radio"][aria-checked="true"]').evaluate((el) => getComputedStyle(el).backgroundColor)) === "rgb(237, 244, 237)");
  check("D5 checking answers saved no vocabulary", (await saved()).length === 0);

  // Evidence review of Q5.
  await card(Q.fair).getByRole("button", { name: "Review in reading" }).click();
  await wait(1100);
  check("D6 evidence review: the Not Given/support paragraph is marked and nothing else", JSON.stringify(await markedParagraphs()) === JSON.stringify(["reading-paragraph-4"]), JSON.stringify(await markedParagraphs()));
  check("D6 a support question's review banner says 'Reread this part with the question in mind.'", (await page.locator('[role="region"][aria-label="Evidence review"]').innerText()).includes("Reread this part with the question in mind."));
  check("D6 a clear 'Back to questions' action is available", (await page.getByRole("button", { name: "Back to questions" }).count()) === 1);
  check("D6 the marked paragraph is brought into view", await inViewport("#reading-paragraph-4"));
  const reviewText = await pageText();
  check("D6 reviewing reveals no answer and no explanation", FORBIDDEN_REVEALS.every((text) => !reviewText.includes(text)));
  check("D6 all answers are still intact after navigating to the evidence", (await checked(Q.oslo, "Oslo spent the income")) && (await status(Q.cycling)) === "review");

  // Vocabulary lookup during evidence review, and the questions' scroll position.
  await page.evaluate(() => { document.querySelector("aside").scrollTop = 220; });
  const scrollBefore = await page.evaluate(() => document.querySelector("aside").scrollTop);
  const clicked = await clickWord("space", PASSAGE_SENTENCE);
  check("D7 a word in the passage can be clicked during evidence review", clicked);
  check("D7 normal Wordly lookup opens for that exact word", (await panelHeading("space")) === "space", await panelHeading("space"));
  await saveCurrent();
  const savedAfter = await saved();
  check("D7 the learner explicitly saves one exact meaning through the existing lookup", savedAfter.length === 1 && /^mw:space/.test(savedAfter[0]), JSON.stringify(savedAfter));
  await closePanel();
  await wait(300);
  const scrollAfter = await page.evaluate(() => document.querySelector("aside").scrollTop);
  check("D7 closing the lookup returns to the questions where the learner was", Math.abs(scrollAfter - scrollBefore) <= 6, `${scrollBefore} -> ${scrollAfter}`);
  check("D7 answers, review state and the saved meaning all survived the lookup", (await checked(Q.roads, "False")) && (await card(Q.strike).locator("input").inputValue()) === "ran alongside" && (await status(Q.fair)) === "review" && (await saved()).length === 1 && (await pageText()).includes("1 meaning saved"));
  check("D7 the evidence mark is still there and the way back is still offered", (await markedParagraphs()).length === 1 && (await page.getByRole("button", { name: "Back to questions" }).count()) === 1);

  await clickByText("Back to questions");
  // Context Support during evidence review: Q1's evidence paragraph contains 'relief'. Question state must not change.
  await card(Q.roads).getByRole("button", { name: "See it in the reading" }).click();
  await wait(900);
  const before = JSON.stringify(await statuses());
  const reliefText = await openWord("relief", "the relief rarely lasts");
  check("C evidence review: relief is an honest unresolved `Meanings` list (no authored mapping), and the evidence mark and way back stay", UNRESOLVED_LIST.test(reliefText) && !/isn.t sure which meaning|pick the one you mean|which meaning fits/i.test(reliefText) && !reliefText.includes("Meaning here") && !reliefText.includes("Your choice") && !SINGLE_LABEL.test(reliefText) && (await markedParagraphs()).length === 1 && (await page.getByRole("button", { name: "Back to questions" }).count()) === 1, reliefText.slice(0, 160));
  check("C evidence review: looking up a supported word changed no question state and saved nothing", JSON.stringify(await statuses()) === before && (await saved()).length === 1);
  await closePanel();
  await clickByText("Back to questions");
  check("D8 back to questions: the evidence mark and banner are gone, nothing was reset", (await markedParagraphs()).length === 0 && (await page.getByRole("button", { name: "Back to questions" }).count()) === 0 && (await status(Q.roads)) === "correct");

  // Not Given review marks the region, then a meaningful retry.
  await card(Q.cycling).getByRole("button", { name: "Review in reading" }).click();
  await wait(900);
  check("D9 Not Given: the learner is returned to the relevant region (a paragraph), with no invented sentence", JSON.stringify(await markedParagraphs()) === JSON.stringify(["reading-paragraph-2"]) && (await page.locator("[data-evidence-region] mark, [data-evidence-region] [data-exact-span]").count()) === 0);
  check("D9 a True/False/Not Given review banner asks whether the information is stated, without saying it is absent", await (async () => { const t = await page.locator('[role="region"][aria-label="Evidence review"]').innerText(); return t.includes("Check this part of the reading.") && t.includes("Is the information in the question actually stated here?") && !/not given|absent|not stated|isn't|is not mentioned/i.test(t); })());
  await clickByText("Back to questions");
  await choose(Q.cycling, "Not Given");
  check("D9 changing an answer after a check makes 'Check again' available", await page.getByRole("button", { name: "Check again", exact: true }).isEnabled());
  await choose(Q.fair, "They always are"); // the learner now picks a wrong option for Q5 (its evidence was reviewed in D6)
  await clickByText("Check again");
  await wait(250);
  st = await statuses();
  check("D10 a corrected answer is now marked correct", st.cycling === "correct", JSON.stringify(st));
  check("D10 a question still wrong after a reviewed retry reveals its answer and a short explanation", st.fair === "revealed" && (await card(Q.fair).innerText()).includes("It depends on where different groups live"), (await card(Q.fair).innerText()));
  const fairOptions = await card(Q.fair).locator('[role="radio"]').evaluateAll((els) => els.map((el) => ({ text: el.innerText, bg: getComputedStyle(el).backgroundColor })));
  check("D10 revealed: the correct option is green with '✓ Correct answer'; the learner's wrong pick is light red with '× Your answer'; the rest stay plain", fairOptions[1].text.includes("Correct answer") && fairOptions[1].bg === "rgb(237, 244, 237)" && fairOptions[0].text.includes("Your answer") && fairOptions[0].bg === "rgb(248, 237, 235)" && !/Correct answer|Your answer/.test(fairOptions[2].text + fairOptions[3].text), JSON.stringify(fairOptions));
  check("D10 a choice reveal does not repeat 'Answer: <option>'; it shows a short 'Why?' block", !(await card(Q.fair).innerText()).includes("Answer:") && (await card(Q.fair).innerText()).includes("Why?"));
  check("D10 the explanation is one short line, not a mini-lesson", ((await card(Q.fair).innerText()).split("\n").filter((line) => line.startsWith("It depends on where different groups")).join("").length) < 170);
  check("D10 a revealed answer is locked (no infinite retry loop)", (await card(Q.fair).locator('[role="radio"]').first().isDisabled()) && (await card(Q.fair).getByRole("button", { name: "See it in the reading" }).count()) === 1);

  await clickByText("Tiếng Việt");
  check("D11 Vietnamese keeps the equivalent labels (Đáp án đúng, Câu bạn chọn, Vì sao?)", await (async () => { const t = await card(Q.fair).innerText(); return t.includes("Đáp án đúng") && t.includes("Câu bạn chọn") && t.includes("Vì sao?"); })());
  check("D11 the explanation has Vietnamese support on request", (await card(Q.fair).innerText()).includes("Điều đó phụ thuộc vào nơi các nhóm người khác nhau"));
  await clickByText("Tiếng Việt");

  // Completion.
  const completeText = await page.locator("[data-questions-complete]").innerText().catch(() => "");
  check("D12 completion is restrained: 'Reading complete', how many needed another look, how many meanings saved", completeText.includes("Reading complete") && completeText.includes("2 questions needed another look") && completeText.includes("1 meaning saved"), completeText);
  check("D12 completion leads with no score", !/\b\d\s*\/\s*5\b|score|%/i.test(completeText));
  check("D12 with a saved meaning the primary action is 'Practice 1 meaning'", (await page.getByRole("button", { name: "Practice 1 meaning" }).count()) === 1 && (await page.getByRole("link", { name: "Back to Reading library" }).count()) === 1);
  check("D12 the question flow saved nothing beyond the one lookup the learner chose", (await saved()).length === 1);
  check("D12 desktop has no horizontal overflow", (await overflow()) <= 1, String(await overflow()));

  // Practice enters the existing, unchanged Day 0 flow.
  await clickByText("Practice 1 meaning");
  await page.waitForSelector("text=Which meaning did you save?");
  const pool = await pageText();
  check("D13 'Practice N meanings' goes directly to Day 0 Practice for the one saved meaning (no selection screen; Understand bypassed)", /space/i.test(pool) && !pool.includes("Choose what to learn now") && !pool.includes("Start learning") && !/Understand/.test(pool), pool.slice(0, 300));
  await page.locator("header button").first().click();
  await page.waitForSelector("[data-question-id]");
  check("D13 going back from Day 0 lands on the questions with their state kept (not reset)", (await page.locator("[data-question-id]").count()) === 5 && (await status(Q.fair)) === "revealed" && (await status(Q.cycling)) === "correct" && (await saved()).length === 1, JSON.stringify(await statuses()));

  // =====================================================================================================================
  // MOBILE (390 x 844)
  // =====================================================================================================================
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(url);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForSelector("[data-reading-word]");
  check("M1 mobile: no horizontal overflow on the reading", (await overflow()) <= 1, String(await overflow()));

  await clickByText("Check your understanding");
  await page.waitForSelector("[data-question-id]");
  await wait(300);
  check("M2 mobile shows the Questions pane, not two cramped columns", (await visible("[data-question-id]")) && !(await visible("[data-reading-word]")));
  check("M2 a Reading / Questions switch is available", (await page.getByRole("navigation", { name: "Reading and Questions" }).count()) === 1 && (await page.getByRole("button", { name: "Questions", exact: true }).getAttribute("aria-pressed")) === "true");
  check("M2 no horizontal overflow in the Questions pane", (await overflow()) <= 1, String(await overflow()));

  await choose(Q.roads, "True");
  await choose(Q.oslo, "Oslo spent the income");
  await card(Q.strike).locator("input").fill("ran alongside");
  await clickByText("Check answers");
  await wait(250);
  check("M3 first check on mobile: wrong answer asks for another look, nothing revealed", (await status(Q.roads)) === "review" && !(await pageText()).includes("New roads help only"));
  await page.evaluate(() => window.scrollTo(0, 500));
  await wait(150);
  const qScroll = await page.evaluate(() => window.scrollY);

  await page.getByRole("button", { name: "Reading", exact: true }).click();
  await wait(300);
  check("M4 switching to Reading shows the passage and hides the questions", (await visible("[data-reading-word]")) && !(await visible("[data-question-id]")));
  await page.evaluate(() => window.scrollTo(0, 900));
  await wait(150);
  const rScroll = await page.evaluate(() => window.scrollY);
  await page.getByRole("button", { name: "Questions", exact: true }).click();
  await wait(300);
  const qScrollBack = await page.evaluate(() => window.scrollY);
  check("M4 answers survive switching panes", (await checked(Q.roads, "True")) && (await checked(Q.oslo, "Oslo spent the income")) && (await card(Q.strike).locator("input").inputValue()) === "ran alongside" && (await status(Q.roads)) === "review");
  check("M4 the Questions scroll position is restored", Math.abs(qScrollBack - qScroll) <= 40, `${qScroll} -> ${qScrollBack}`);
  await page.getByRole("button", { name: "Reading", exact: true }).click();
  await wait(300);
  const rScrollBack = await page.evaluate(() => window.scrollY);
  check("M4 the Reading position is restored", Math.abs(rScrollBack - rScroll) <= 40, `${rScroll} -> ${rScrollBack}`);
  await page.getByRole("button", { name: "Questions", exact: true }).click();
  await wait(300);

  // Evidence review on mobile.
  await card(Q.roads).getByRole("button", { name: "Review in reading" }).click();
  await wait(1200);
  check("M5 'Review in reading' switches to the passage and marks the evidence paragraph", (await visible("[data-reading-word]")) && JSON.stringify(await markedParagraphs()) === JSON.stringify(["reading-paragraph-0"]), JSON.stringify(await markedParagraphs()));
  check("M5 the marked paragraph is in view", await inViewport("#reading-paragraph-0"));
  const bar = await page.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => x.textContent.includes("Back to questions")); if (!b) return null; const r = b.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, h: window.innerHeight, w: r.width }; });
  check("M5 a clear 'Back to questions' action is visible on screen", bar !== null && bar.bottom <= bar.h && bar.top >= 0 && bar.w >= 100, JSON.stringify(bar));
  const mReviewText = await pageText();
  check("M5 no answer or explanation is shown while reviewing", FORBIDDEN_REVEALS.every((text) => !mReviewText.includes(text)) && !mReviewText.includes("New roads help"));

  // Lookup during review on mobile.
  const mClicked = await clickWord("space", PASSAGE_SENTENCE);
  check("M6 a word can be clicked during evidence review on mobile", mClicked);
  check("M6 the lookup opens for that word", (await panelHeading("space")) === "space", await panelHeading("space"));
  const sheet = await page.evaluate(() => { const a = document.querySelector("aside"); const r = a.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, h: window.innerHeight }; });
  check("M6 the lookup panel is on screen (not stranded under the passage)", sheet.top >= 0 && sheet.bottom <= sheet.h + 1, JSON.stringify(sheet));
  await saveCurrent();
  check("M6 the learner saves one exact meaning", (await saved()).length === 1);
  await closePanel();
  check("M6 closing the lookup keeps the evidence mark and the way back", (await markedParagraphs()).length === 1 && (await page.getByRole("button", { name: "Back to questions" }).count()) === 1);
  check("M6 mobile review has no horizontal overflow", (await overflow()) <= 1, String(await overflow()));

  await clickByText("Back to questions");
  await wait(400);
  check("M7 back on the Questions pane with all state intact and the saved meaning kept", (await visible("[data-question-id]")) && (await checked(Q.roads, "True")) && (await status(Q.roads)) === "review" && (await saved()).length === 1 && (await markedParagraphs()).length === 0);
  await choose(Q.roads, "False");
  await clickByText("Check again");
  await wait(250);
  check("M7 retry on mobile: the corrected answer is marked correct", (await status(Q.roads)) === "correct");
  check("M7 mobile questions never saved anything on their own", (await saved()).length === 1);
  check("M7 no horizontal overflow at the end", (await overflow()) <= 1, String(await overflow()));

  return results.join("\n");
}
