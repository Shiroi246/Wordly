async (page) => {
  // Real-mouse checks for Reading lexical-unit promotion, the uncertainty flow and the minimum-explanation
  // panel. Run via `npm run check:reading-uncertainty`. __STUBS__ is replaced with real captured
  // Merriam-Webster lookups, unit discovery and fallback entries resolved offline from the production code
  // (see scripts/check-reading-uncertainty.mjs).
  const stubs = __STUBS__;
  const results = [];
  const check = (name, pass, detail = "") => results.push(`${pass ? "PASS" : "FAIL"}  ${name}${pass ? "" : "  -> " + detail}`);

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.route("**/api/dictionary/**", (route) => {
    const url = new URL(route.request().url());
    const word = decodeURIComponent(url.pathname.split("/").pop());
    if (url.searchParams.get("family") === "1") return route.fulfill({ json: { family: [] } });
    if (url.searchParams.get("wikt") === "1") return route.fulfill({ json: stubs.__wikt[word] ?? { notFound: true, word, suggestions: [] } });
    if (url.searchParams.get("units") === "1") return route.fulfill({ json: { units: stubs.__units[`${url.searchParams.get("sentence")}|${url.searchParams.get("index")}`] ?? [] } });
    return route.fulfill({ json: stubs[word] ?? { notFound: true, word, suggestions: [] } });
  });
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForSelector("[data-reading-word]");

  const rectOf = (word, sentence) =>
    page.evaluate(({ word, sentence }) => {
      const el = [...document.querySelectorAll("[data-reading-word]")].filter(
        (t) => t.textContent.trim().toLowerCase() === word && t.closest("[data-sentence]").dataset.sentence.includes(sentence)
      )[0];
      el.scrollIntoView({ block: "center" });
      const r = el.getBoundingClientRect();
      return { l: r.left, r: r.right, w: r.width, cy: r.top + r.height / 2 };
    }, { word, sentence });
  const clickWord = async (word, sentence) => {
    const r = await rectOf(word, sentence);
    await page.mouse.move(r.l + r.w / 2, r.cy);
    await page.mouse.down();
    await page.mouse.up();
  };
  const dragWords = async (first, last, sentence) => {
    const a = await rectOf(first, sentence), b = await rectOf(last, sentence);
    await page.mouse.move(a.l + a.w / 2, a.cy); await page.mouse.down();
    await page.mouse.move((a.l + b.r) / 2, a.cy, { steps: 5 }); await page.mouse.move(b.r - 1, a.cy, { steps: 5 }); await page.mouse.up();
  };
  const panel = async (needle) => {
    for (let i = 0; i < 25; i++) {
      const text = await page.locator("aside").innerText({ timeout: 300 }).catch(() => "");
      if (text.includes(needle)) return text;
      await page.waitForTimeout(150);
    }
    return await page.locator("aside").innerText({ timeout: 300 }).catch(() => "(no panel)");
  };
  const heading = async () => ((await page.locator("aside h2").first().textContent({ timeout: 300 }).catch(() => "")) || "").trim().toLowerCase();
  const closePanel = async () => {
    await page.locator('aside button[aria-label^="Close"]').click().catch(() => {});
    await page.waitForTimeout(250);
  };
  const layout = () =>
    page.evaluate(() => JSON.stringify({
      paragraphs: [...document.querySelectorAll(".prototype-reading p")].map((p) => Math.round(p.getBoundingClientRect().height * 10)),
      tokens: [...document.querySelectorAll("[data-reading-word]")].filter((_, i) => i % 25 === 0).map((t) => { const r = t.getBoundingClientRect(); return [Math.round(r.left * 10), Math.round((r.top + scrollY) * 10)]; }),
    }));
  const savedItems = () => page.evaluate(() => JSON.parse(localStorage.getItem("wordly_saved_words") || "[]"));
  const saved = async () => (await savedItems()).map((w) => w.id);
  const choiceCount = () => page.locator("aside .grid button").count();
  const addCount = () => page.locator("aside button", { hasText: "Add this meaning" }).count();
  const origin = new URL(page.url()).origin;

  const S2 = "raise demand for air conditioning";
  const S3 = "limited green space";
  const GREATER = "becoming a greater challenge";
  const SENTENCE_FRAGMENT = "comfortable during hot weather"; // from the sentence beside the panel
  const before = await layout();
  let text;

  // A. A standalone uncertain word (`greater`: no lexical unit around it) asks the learner; nothing is called "likely".
  await clickWord("greater", GREATER);
  text = await panel("Which meaning fits");
  check("A standalone `greater` asks about the word the learner clicked", text.includes("Which meaning fits “greater” here?") && text.includes("Choose the meaning you meant in this sentence."), text);
  check("A no candidate is called the likely meaning, and no example is shown for an unconfirmed sense", !text.includes("Likely meaning here") && !text.includes("Meaning here") && !text.includes("Another example") && !text.includes("all creatures great and small"), text);
  check("A no save button before a meaning is chosen; 2-4 real senses plus a Dictionary path", (await addCount()) === 0 && (await choiceCount()) >= 2 && (await choiceCount()) <= 4 && text.includes("Dictionary"), String(await choiceCount()));
  check("A the Reading sentence is not repeated in the panel (it is visible beside it)", !text.includes(SENTENCE_FRAGMENT) && !text.includes("In this reading"), text);
  check("A the underline stays on the clicked word (no bold, no fill)", await page.evaluate(() => { const el = [...document.querySelectorAll("[data-reading-word]")].find((t) => t.textContent.trim() === "greater" && t.className.includes("underline")); if (!el) return false; const s = getComputedStyle(el); return s.fontWeight === "400" && s.backgroundColor === "rgba(0, 0, 0, 0)"; }), "active word styled differently");

  // B. Choose a real sense -> normal exact-sense presentation -> Add through the existing save path.
  await page.locator("aside .grid button", { hasText: "Very large in amount or extent" }).click();
  text = await panel("Meaning here");
  check("B choosing a meaning shows `Meaning here` with Add, `great · adjective`, and no incompatible example", text.includes("Meaning here") && text.includes("great · adjective") && (await addCount()) === 1 && !text.includes("all creatures great and small") && !text.includes("Another example"), text);
  await page.locator("aside button", { hasText: "Add this meaning" }).click();
  await page.waitForTimeout(300);
  check("B the saved meaning is the exact chosen dictionary sense (stable id)", (await saved()).includes("mw:great:adjective:2"), JSON.stringify(await saved()));
  check("B 'Choose a different meaning' returns to the choices", (await page.locator("aside button", { hasText: "Choose a different meaning" }).count()) === 1, "missing");

  // C. `air conditioning` (MW unit): promoted on a click, no standalone senses first, standalone one tap away.
  await closePanel();
  await clickWord("conditioning", S2);
  text = await panel("air conditioning");
  check("C click `conditioning` promotes the verified unit `air conditioning` (no `Check` step)", (await heading()) === "air conditioning" && !text.includes("Check “") && !text.includes("Which meaning fits"), text);
  check("C it shows the unit's meaning with Add, not irrelevant standalone senses", /cool/i.test(text) && text.includes("Meaning here") && (await addCount()) === 1 && !text.includes("To train or influence"), text);
  check("C minimum explanation: no repeated sentence, no example", !text.includes("raise demand for air") && !text.includes("In this reading") && !text.includes("Another example"), text);
  check("C the standalone word is a secondary action (`Just one word`)", text.includes("Just one word:") && (await page.locator("aside button", { hasText: /^conditioning$/ }).count()) === 1, text);
  check("C the underline covers the whole unit (both words)", await page.evaluate(() => [...document.querySelectorAll("[data-reading-word]")].filter((t) => t.className.includes("underline") && ["air", "conditioning"].includes(t.textContent.trim().toLowerCase())).length) >= 2, "unit not underlined");
  await page.locator("aside button", { hasText: "Add this meaning" }).click();
  await page.waitForTimeout(300);
  const idsAfterUnit = await saved();
  check("C the saved identity is the MW exact sense, not the curated duplicate", idsAfterUnit.includes("mw:air-conditioning:noun:1") && !idsAfterUnit.some((id) => id.startsWith("reading:phrase:")), JSON.stringify(idsAfterUnit));
  await page.locator("aside button", { hasText: /^conditioning$/ }).click();
  text = await panel("Which meaning fits");
  check("C `Just one word: conditioning` opens the standalone senses of the word, and does not re-promote", text.includes("Which meaning fits “conditioning” here?") && text.includes("train or influence") && !/cool/i.test(text), text);

  // C2. Asymmetry: the same unit, a different constituent. `air` is accurate on its own, so it stays `air`.
  await closePanel();
  await clickWord("air", S2);
  text = await panel("Also here:");
  check("C2 click `air` stays the single word `air` (the unit does not replace it)", (await heading()) === "air" && !/cooling/i.test(text), `heading=${await heading()} ${text}`);
  check("C2 `air conditioning` is offered next to it: `Also here: air conditioning`", text.includes("Also here:") && (await page.locator("aside button", { hasText: /^air conditioning$/ }).count()) === 1 && !text.includes("Check “"), text);

  // D. Dragging still works (explicit span).
  await closePanel();
  await dragWords("air", "conditioning", S2);
  await panel("air conditioning");
  check("D drag-selecting `air conditioning` still looks up the phrase", (await heading()) === "air conditioning", await heading());

  // E. A confident single word keeps the simple flow (no question, no extra step).
  await closePanel();
  await clickWord("limited", S3);
  text = await panel("Add this meaning");
  check("E a confident lookup shows its meaning directly with Add", text.includes("Add this meaning") && !text.includes("Which meaning fits") && !text.includes("Check “"), text);

  // I. `green space` (Wiktionary fallback unit). Click `green`: the learner asked about `green`, so it stays primary and the unit is offered.
  await closePanel();
  await clickWord("green", S3);
  text = await panel("Also here:");
  check("I click `green` stays the single word and is explained as itself (standalone senses), not replaced by `green space`", (await heading()) === "green" && text.includes("Which meaning fits “green” here?") && text.includes("color of growing grass"), text);
  check("I the larger unit is a secondary offer: `Also here: green space` (no `Check`)", text.includes("Also here:") && (await page.locator("aside button", { hasText: /^green space$/ }).count()) === 1 && !text.includes("Check “"), text);
  await page.locator("aside button", { hasText: /^green space$/ }).click();
  text = await panel("greenspace");
  check("I choosing the offered unit shows it with its short gloss and Wiktionary entry, and no standalone color senses", (await heading()) === "green space" && text.includes("greenspace · noun") && text.includes("Open land in a city, such as a park, that is not built on") && !text.includes("undeveloped landscape") && !text.includes("Having the color") && !text.includes("Which meaning fits"), text);
  check("I attribution stays with the definition: `Source: Wiktionary · CC BY-SA 4.0`", text.includes("Source: Wiktionary · CC BY-SA 4.0") && (await page.locator('aside a[href="https://en.wiktionary.org/wiki/greenspace"]').count()) === 1 && (await page.locator('aside a[href*="creativecommons.org/licenses/by-sa/4.0"]').count()) === 1, text);
  check("I no repeated sentence, no example, no Merriam-Webster Dictionary link for a Wiktionary sense", !text.includes("neighbourhoods with limited") && !text.includes("In this reading") && !text.includes("Another example") && (await page.locator('aside a[href^="/dictionary"]').count()) === 0, text);
  check("I the standalone words are one tap away (`Just one word`)", text.includes("Just one word:") && (await page.locator("aside button", { hasText: /^green$/ }).count()) === 1, text);
  await page.locator("aside button", { hasText: "Add this meaning" }).click();
  await page.waitForTimeout(300);
  const gsSaved = (await savedItems()).find((w) => w.word === "greenspace");
  check("I saved: Wiktionary id, canonical word, encountered form, POS, VERBATIM source gloss and full provenance", /^wikt:greenspace:noun:[0-9a-f]{8}$/.test(gsSaved?.id ?? "") && gsSaved.sourceWord === "green space" && gsSaved.partOfSpeech === "noun" && gsSaved.definition.startsWith("An area of undeveloped landscape") && gsSaved.source?.provider === "wiktionary" && gsSaved.source.entry === "greenspace" && gsSaved.source.license === "CC BY-SA 4.0", JSON.stringify(gsSaved));
  const gsId = gsSaved?.id;
  await page.locator("aside button", { hasText: /^green$/ }).click();
  text = await panel("Which meaning fits");
  check("I `Just one word: green` gives the standalone MW senses (color etc.) on request", text.includes("Which meaning fits “green” here?") && text.includes("color of growing grass"), text);
  await closePanel();
  await dragWords("green", "space", S3);
  text = await panel("greenspace · noun");
  check("I dragging `green space` reaches the same Wiktionary unit (already saved) with the surface kept", (await heading()) === "green space" && text.includes("greenspace · noun") && text.includes("Source: Wiktionary"), text);

  // I1b. Click `space`: standalone `space`, and the same offer.
  await closePanel();
  await clickWord("space", S3);
  text = await panel("Also here:");
  check("I click `space` stays `space` and offers `green space`", (await heading()) === "space" && text.includes("Also here:") && (await page.locator("aside button", { hasText: /^green space$/ }).count()) === 1, text);

  // I2. `green roofs`: click `roofs` and the learner gets `roof`; the compound is offered; its senses appear only when it is chosen.
  await closePanel();
  await clickWord("roofs", "Green roofs may also help");
  text = await panel("Also here:");
  check("I2 click `roofs` is explained as the single word `roofs` (its own `roof` senses)", (await heading()) === "roofs" && text.includes("Which meaning fits “roofs” here?") && text.includes("The cover or top of a building"), text);
  check("I2 the three `green roof` senses are NOT shown before the learner chooses the unit; `Also here: green roofs` is", !text.includes("solar panels") && !text.includes("rainwater") && text.includes("Also here:") && (await page.locator("aside button", { hasText: /^green roofs$/ }).count()) === 1, text);
  await page.locator("aside .grid button", { hasText: "The cover or top of a building" }).click();
  text = await panel("Meaning here");
  await page.locator("aside button", { hasText: "Add this meaning" }).click();
  await page.waitForTimeout(300);
  const roofSaved = (await savedItems()).find((w) => w.word === "roof");
  check("I2 SAVE: the standalone click saves the standalone sense (`roof`, `mw:roof:noun:1`, encountered `Green roofs` form kept as `roofs`), not `green roof`", roofSaved?.id === "mw:roof:noun:1" && roofSaved.sourceWord.toLowerCase() === "roofs" && !roofSaved.source, JSON.stringify(roofSaved));
  await page.locator("aside button", { hasText: /^green roofs$/ }).click();
  text = await panel("Which meaning fits");
  check("I2 choosing the offered unit asks which meaning of THAT unit fits (three concise senses, Wiktionary attribution)", (await heading()) === "green roofs" && text.includes("Which meaning fits “green roofs” here?") && (await choiceCount()) === 3 && text.includes("A roof covered with plants") && text.includes("A roof with solar panels or other energy collectors") && text.includes("A roof designed to collect rainwater") && !text.includes("which is covered with soil") && text.includes("Source: Wiktionary"), text);
  check("I2 not silently #1: no Add and no `Meaning here` before choosing", (await addCount()) === 0 && !text.includes("Meaning here"), text);
  await page.locator("aside .grid button", { hasText: "covered with plants" }).click();
  text = await panel("Meaning here");
  check("I2 choosing one shows `green roof · noun` with the short gloss; encountered `green roofs` kept", (await heading()) === "green roofs" && text.includes("green roof · noun") && text.includes("A roof covered with plants"), text);
  await page.locator("aside button", { hasText: "Add this meaning" }).click();
  await page.waitForTimeout(300);
  const grSaved = (await savedItems()).find((w) => w.word === "green roof");
  check("I2 saved: the chosen exact Wiktionary sense with the VERBATIM source gloss, not the short gloss", /^wikt:green-roof:noun:[0-9a-f]{8}$/.test(grSaved?.id ?? "") && grSaved.sourceWord.toLowerCase() === "green roofs" && grSaved.definition.startsWith("A roof of a house or other building which is covered with soil") && grSaved.source?.entry === "green roof", JSON.stringify(grSaved));

  // I2 VI: switch Vietnamese support on. English stays the primary line; the Vietnamese beneath it belongs to the same exact sense.
  await page.locator('button[aria-label^="Vietnamese support"]:visible').first().click();
  text = await panel("VI«");
  const viSizes = await page.evaluate(() => { const vi = document.querySelector('aside p[lang="vi"]'); const en = vi?.previousElementSibling; return vi && en ? { vi: parseFloat(getComputedStyle(vi).fontSize), en: parseFloat(getComputedStyle(en).fontSize), order: en.compareDocumentPosition(vi) & Node.DOCUMENT_POSITION_FOLLOWING ? "en-first" : "vi-first" } : null; });
  check("I2 VI: the chosen `green roof` sense shows ITS Vietnamese under the English short gloss; the Wiktionary attribution stays with the English", text.includes("A roof covered with plants") && text.includes("VI«a roof of a house or other building which is covered with soil") && text.indexOf("A roof covered with plants") < text.indexOf("VI«") && text.includes("Source: Wiktionary") && !text.includes("solar hot water collectors"), text);
  check("I2 VI: English is primary (listed first and not smaller than the Vietnamese support line)", viSizes && viSizes.order === "en-first" && viSizes.en >= viSizes.vi, JSON.stringify(viSizes));
  await page.locator("aside button", { hasText: "Choose a different meaning" }).click();
  text = await panel("Which meaning fits");
  const viLines = await page.locator('aside .grid p[lang="vi"]').allInnerTexts();
  check("I2 VI: each of the three `green roof` senses shows its OWN Vietnamese in the chooser (no two senses share one)", viLines.length === 3 && new Set(viLines).size === 3 && viLines.some((l) => l.includes("which is covered with soil")) && viLines.some((l) => l.includes("on which solar panels")) && viLines.some((l) => l.includes("designed to collect rainfall")), JSON.stringify(viLines));
  await page.locator('button[aria-label^="Vietnamese support"]:visible').first().click();
  // I3. Controls on the heat page: no source entry, and an ordinary collocation. Nothing is promoted or offered.
  await closePanel();
  await clickWord("heat", "urban heat island");
  await page.waitForTimeout(900);
  text = await page.locator("aside").innerText();
  check("I3 urban heat island: nothing promoted or offered, and nothing shortened to `heat island`", (await heading()) === "heat" && !text.includes("Also here:") && !text.includes("heat island"), text);
  await closePanel();
  await clickWord("health", "increase health risks");
  await page.waitForTimeout(900);
  text = await page.locator("aside").innerText();
  check("I3 an ordinary collocation (`health risks`) is not promoted or offered", (await heading()) === "health" && !text.includes("Also here:") && !text.includes("health risks"), text);
  await closePanel();
  check("I3 no text reflow after the whole flow", (await layout()) === before, "paragraph heights or token positions changed");

  // I4. Reading -> Understand -> My Words -> Practice with the saved fallback sense.
  await page.locator("main button", { hasText: "Continue" }).first().click();
  await page.waitForTimeout(300);
  // The session holds every meaning saved above; learn only the fallback sense so Understand shows it first.
  for (const other of ["great", "air-conditioning", "roof", "green roof"]) await page.locator("main button", { hasText: other }).first().click();
  await page.locator("main button", { hasText: "Start learning" }).click();
  await page.waitForTimeout(400);
  const understand = await page.locator("main").innerText();
  check("I4 Understand step shows the same saved sense with its attribution", understand.includes("greenspace") && understand.includes("Source: Wiktionary · CC BY-SA 4.0"), understand.slice(0, 300));
  await page.goto(`${origin}/my-words`);
  await page.waitForTimeout(500);
  const myWords = await page.locator("main").innerText();
  check("I4 My Words: canonical headword, encountered form, verbatim gloss and attribution", myWords.includes("Greenspace") && myWords.includes("In your reading: “green space”") && myWords.includes("An area of undeveloped landscape") && myWords.includes("Source: Wiktionary · CC BY-SA 4.0"), myWords.slice(0, 400));
  const gsGroup = page.locator("main article", { hasText: "Greenspace" });
  check("I4 My Words: the Wiktionary headword opens the source's own entry, not an MW Dictionary page (MW groups still link to the Dictionary)", (await gsGroup.locator('h2 a[href="https://en.wiktionary.org/wiki/greenspace"]').count()) === 1 && (await gsGroup.locator('h2 a[href^="/dictionary"]').count()) === 0 && (await page.locator('main article h2 a[href^="/dictionary"]').count()) >= 1, "wrong headword link");
  await page.locator('button[aria-label^="Vietnamese support"]:visible').first().click();
  await page.waitForTimeout(300);
  const myWordsVi = await page.locator("main").innerText();
  check("I4 VI: My Words shows the fallback sense's Vietnamese under its English definition (same exact sense), Wiktionary attribution intact", myWordsVi.includes("An area of undeveloped landscape") && myWordsVi.includes("VI«an area of undeveloped landscape") && myWordsVi.indexOf("An area of undeveloped landscape") < myWordsVi.indexOf("VI«an area") && myWordsVi.includes("Source: Wiktionary · CC BY-SA 4.0"), myWordsVi.slice(0, 500));
  await page.evaluate((id) => { const all = JSON.parse(localStorage.getItem("wordly_saved_words") || "[]"); localStorage.setItem("wordly_saved_words", JSON.stringify(all.filter((w) => w.id === id))); }, gsId);
  await page.goto(`${origin}/practice?start=1`);
  await page.waitForTimeout(800);
  const practice = await page.locator("main").innerText();
  check("I4 Practice works with the one saved fallback meaning: the heading is the canonical `greenspace`, the question about the sentence quotes the form it contains (`green space`), id untouched", practice.includes("greenspace") && practice.includes("limited green space") && practice.includes("What does “green space” mean in this sentence?") && (await saved()).join() === gsId, practice.slice(0, 300));
  await page.locator("main textarea, main input[type=text]").first().fill("an open green area in a city");
  await page.locator("main button", { hasText: "Submit" }).click();
  await page.waitForTimeout(500);
  const feedback = await page.locator("main").innerText();
  check("I4 Practice feedback shows the saved source definition with its attribution, and the sentence with the encountered `green space` marked", feedback.includes("An area of undeveloped landscape") && feedback.includes("Source: Wiktionary · CC BY-SA 4.0") && feedback.includes("limited green space"), feedback.slice(0, 400));
  await page.locator("main button", { hasText: "Got it" }).click();
  await page.waitForTimeout(500);
  const cloze = await page.locator("main").innerText();
  check("I4 Practice context task (fill in the blank) blanks the encountered `green space` as ONE target, not `greenspace`, not just one word", cloze.includes("with limited ______ or poorly designed housing") && !cloze.includes("limited green ______") && !cloze.includes("______ space"), cloze.slice(0, 300));
  if ((await page.locator('main input[placeholder="Type a word"]').count()) === 0) { check("I4 the second Practice prompt is the context (fill-in-the-blank) task", false, cloze.slice(0, 500)); return results.join("\n"); }
  await page.locator('main input[placeholder="Type a word"]').fill("green space");
  await page.locator("main button", { hasText: "Check" }).first().click();
  await page.waitForTimeout(400);
  const clozeDone = await page.locator("main").innerText();
  check("I4 the surface from the sentence (`green space`) is the correct answer to the context task", /correct/i.test(clozeDone) && !/not quite|incorrect/i.test(clozeDone) && clozeDone.includes("limited green space"), clozeDone.slice(0, 300));
  // Session B: the canonical form is not a correct answer to a context task, but it IS the answer to the meaning task.
  await page.goto(`${origin}/practice?start=1`);
  await page.waitForTimeout(800);
  await page.locator("main textarea, main input[type=text]").first().fill("an open green area in a city");
  await page.locator("main button", { hasText: "Submit" }).click();
  await page.waitForTimeout(400);
  await page.locator("main button", { hasText: "Got it" }).click();
  await page.waitForTimeout(500);
  if ((await page.locator('main input[placeholder="Type a word"]').count()) === 0) { check("I4 session B: the second Practice prompt is the context task", false, (await page.locator("main").innerText()).slice(0, 400)); return results.join("\n"); }
  await page.locator('main input[placeholder="Type a word"]').fill("greenspace");
  await page.locator("main button", { hasText: "Check" }).first().click();
  await page.waitForTimeout(400);
  const canonicalInContext = await page.locator("main").innerText();
  check("I4 the canonical `greenspace` is NOT accepted in the context task, and the answer shown is the surface `green space`", /not quite|incorrect|try again/i.test(canonicalInContext) && canonicalInContext.includes("green space"), canonicalInContext.slice(0, 400));
  await page.locator("main button", { hasText: "Continue" }).first().click();
  await page.waitForTimeout(500);
  // a missed answer leads to a Quick Review of the saved meaning first (existing Practice flow)
  if ((await page.locator("main button", { hasText: "Continue practice" }).count()) > 0) { await page.locator("main button", { hasText: "Continue practice" }).click(); await page.waitForTimeout(500); }
  const recall = await page.locator("main").innerText();
  if ((await page.locator("main input").count()) === 0) { check("I4 session B: the next Practice prompt is the meaning -> word task", false, recall.slice(0, 500)); return results.join("\n"); }
  await page.locator("main input").first().fill("greenspace");
  await page.locator("main button", { hasText: "Check" }).first().click();
  await page.waitForTimeout(400);
  const recallDone = await page.locator("main").innerText();
  check("I4 the meaning -> word task is about lexical identity: it asks from the meaning (no sentence blank) and accepts the canonical `greenspace`", !recall.includes("______") && /correct/i.test(recallDone) && !/not quite|incorrect/i.test(recallDone), `${recall.slice(0, 200)} || ${recallDone.slice(0, 200)}`);

  // H. `taken place` (AI passage): MW unit promoted from either word; surface as written, canonical `take place`.
  await page.goto(`${origin}/reading/ai-and-learning`);
  await page.waitForSelector("[data-reading-word]");
  await page.evaluate(() => localStorage.clear());
  const S4 = "learning has taken place";
  await clickWord("taken", S4);
  text = await panel("take place");
  check("H click `taken` promotes `taken place` directly: surface as written, dictionary form `take place · phrase`, no standalone senses, no `Check`", (await heading()) === "taken place" && text.includes("take place · phrase") && !text.includes("Check “") && !text.includes("Which meaning fits"), text);
  check("H the meaning is short and shown with Add; no sentence repeat, no example", text.includes("To happen") && (await addCount()) === 1 && !text.includes("more learning has taken") && !text.includes("Another example"), text);
  check("H the standalone word is secondary (`Just one word`)", text.includes("Just one word:") && (await page.locator("aside button", { hasText: /^taken$/ }).count()) === 1, text);
  await closePanel();
  await clickWord("place", S4);
  text = await panel("take place");
  check("H a click on `place` behaves the same (consistent promotion)", (await heading()) === "taken place" && text.includes("take place · phrase"), text);
  await page.locator("aside button", { hasText: "Add this meaning" }).click();
  await page.waitForTimeout(300);
  const takenSaved = await savedItems();
  check("H saved: MW exact sense id, dictionary unit as the word, encountered form kept", takenSaved.length === 1 && takenSaved[0].id === "mw:take-place:phrase:1" && takenSaved[0].word === "take place" && takenSaved[0].sourceWord === "taken place" && !takenSaved[0].source, JSON.stringify(takenSaved));
  await closePanel();
  await dragWords("taken", "place", S4);
  text = await panel("take place");
  check("H dragging `taken place` reaches the same MW unit", (await heading()) === "taken place" && text.includes("take place · phrase"), text);

  // H VI: the run-on's Vietnamese belongs to `take place` = happen (not to generic `take`), through Save and My Words.
  const takenVi = await savedItems();
  check("H VI: the saved `take place` item carries the exact-sense Vietnamese (the run-on's own definition), same id/word/encountered form", takenVi.length === 1 && takenVi[0].id === "mw:take-place:phrase:1" && takenVi[0].definitionVi === "VI«to happen»" && takenVi[0].sourceWord === "taken place", JSON.stringify(takenVi));
  await page.locator('button[aria-label^="Vietnamese support"]:visible').first().click();
  text = await panel("VI«");
  check("H VI: the promoted `take place` panel shows English first, then ITS Vietnamese (`to happen`), nothing about `take`", text.includes("To happen") && text.includes("VI«to happen»") && text.indexOf("To happen") < text.indexOf("VI«to happen»") && !/VI«[^»]*(carry|remove|grasp)/.test(text), text);
  await page.locator('button[aria-label^="Vietnamese support"]:visible').first().click();
  await page.goto(`${origin}/my-words`);
  await page.waitForTimeout(500);
  await page.locator('button[aria-label^="Vietnamese support"]:visible').first().click();
  await page.waitForTimeout(300);
  const takeMyWords = await page.locator("main").innerText();
  check("H VI: My Words shows `take place` = To happen with ITS Vietnamese beneath the English", takeMyWords.includes("To happen") && takeMyWords.includes("VI«to happen»") && takeMyWords.indexOf("To happen") < takeMyWords.indexOf("VI«to happen»"), takeMyWords.slice(0, 400));
  await page.goto(`${origin}/reading/ai-and-learning`);
  await page.waitForSelector("[data-reading-word]");
  // J. Urban transport passage: weak evidence is an explicit offer, not a promotion; a unit with no usable sense is not offered.
  await page.goto(`${origin}/reading/urban-transport`);
  await page.waitForSelector("[data-reading-word]");
  await page.evaluate(() => localStorage.clear());
  await clickWord("quality", "reduces the quality of life");
  text = await panel("Also here:");
  check("J weak evidence (`quality of life`: mentioned in MW + a curated unit) is NOT promoted: the click stays `quality`, with `Also here`", (await heading()) === "quality" && text.includes("Also here:") && (await page.locator("aside button", { hasText: /^quality of life$/ }).count()) === 1, text);
  await closePanel();
  await clickWord("move", "move around cities");
  await page.waitForTimeout(900);
  text = await page.locator("aside").innerText();
  check("J move around: the entry exists but is not a usable sense here: nothing promoted or offered, idiomatic sense never shown", (await heading()) === "move" && !text.includes("Also here:") && !text.includes("relocate to new homes"), text);

  return results.join("\n");
}
