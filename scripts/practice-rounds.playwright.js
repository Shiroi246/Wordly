async (page) => {
  const base = new URL(page.url()).origin;
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const assert = (ok, label) => { if (!ok) throw new Error(label); };
  // Isolated browser-profile fixtures, never the user's saved vocabulary.
  const items = Array.from({ length: 6 }, (_, i) => ({
    id: `qa:bank:${i}`, word: 'bank', partOfSpeech: 'noun',
    definition: `Practice fixture meaning ${i}`, dateAdded: '2026-11-17T00:00:00.000Z',
  }));
  await page.evaluate(items => localStorage.setItem('wordly_saved_words', JSON.stringify(items)), items);
  await page.goto(`${base}/my-words`);
  await page.getByRole('link', { name: 'Practice 5 meanings', exact: true }).click();
  const encountered = [];
  for (let i = 0; i < 5; i++) {
    await page.getByLabel('Type the word', { exact: true }).waitFor();
    encountered.push(await page.getByText(/^Practice fixture meaning/).innerText());
    await page.getByLabel('Type the word', { exact: true }).fill('bank');
    await page.getByRole('button', { name: 'Check', exact: true }).click();
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
  }
  await page.getByRole('heading', { name: 'Round complete' }).waitFor();
  assert(new Set(encountered).size === 5, 'First round must contain five different senses');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: '.playwright-cli/practice-next-round-mobile.png', fullPage: true });
  await page.getByRole('button', { name: 'Practice next 1 meaning', exact: true }).click();
  await page.getByLabel('Type the word', { exact: true }).waitFor();
  const last = await page.getByText(/^Practice fixture meaning/).innerText();
  assert(!encountered.includes(last), 'Next round must not repeat a completed sense');
  for (let miss = 0; miss < 3; miss++) {
    await page.getByRole('button', { name: 'Show answer', exact: true }).click();
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
    await page.getByRole('heading', { name: 'Quick Review', exact: true }).waitFor();
    await page.getByRole('button', { name: 'Continue practice', exact: true }).click();
  }
  await page.getByRole('heading', { name: 'Round complete' }).waitFor();
  assert(await page.getByText('1 meaning to revisit', { exact: true }).isVisible(), 'Miss stays visible at completion');
  assert(await page.getByRole('button', { name: 'Extra practice', exact: true }).isVisible(), 'All meanings encountered');
  const persisted = await page.evaluate(() => JSON.parse(localStorage.getItem('wordly_saved_words')));
  assert(persisted.filter(x => x.hasPracticed).length === 5, 'Correct attempts persisted');
  assert(persisted.filter(x => x.needsAnotherLook).length === 1, 'Miss persisted without a success claim');
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `No completion overflow ${width}`);
    await page.screenshot({ path: `.playwright-cli/practice-round-complete-${width}.png`, fullPage: true });
  }
  await page.getByRole('button', { name: 'Extra practice', exact: true }).click();
  await page.getByRole('button', { name: 'Exit practice', exact: true }).click();
  await page.getByRole('dialog').waitFor();
  assert(await page.getByText('Your completed answers are saved. You can start a new round when you return.').isVisible(), 'Exit accurately explains persistence');
  await page.getByRole('dialog').getByRole('button', { name: 'Leave practice', exact: true }).click();
  await page.getByRole('heading', { name: 'Practice', exact: true }).waitFor();
  assert(JSON.stringify(await page.evaluate(() => JSON.parse(localStorage.getItem('wordly_saved_words')))) === JSON.stringify(persisted), 'Exit must not record an unanswered prompt');
  await page.evaluate(() => localStorage.setItem('wordly_saved_words', '[]'));
  await page.reload();
  await page.getByRole('link', { name: 'Go to Reading', exact: true }).waitFor();
  assert(errors.length === 0, errors.join('\n'));
  return { result: 'PASS', rounds: '5 then 1, no repeat', misses: 'bounded at 3, persisted', exit: 'no false learning result', mobile: '390px', errors };
}
