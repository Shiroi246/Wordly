async (page) => {
  const base = new URL(page.url()).origin;
  const assert = (ok, why) => { if (!ok) throw new Error(why); };
  const mark = page.locator('[data-coach-mark]');
  const row = page.locator('[data-guide-reading]');
  async function fresh() {
    await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
    await page.goto(base);
    await page.getByRole('note', { name: 'Start here', exact: true }).waitFor();
  }
  async function geometry(target) {
    await mark.waitFor({ state: 'visible' });
    const c = await mark.boundingBox(), t = await target.boundingBox(), p = await mark.locator('[data-coach-pointer]').boundingBox();
    assert(c && t && p, 'Real target and pointer exist');
    assert(c.y + c.height <= t.y || c.y >= t.y + t.height, 'Coach must not cover target');
    assert(p.x + p.width / 2 >= t.x && p.x + p.width / 2 <= t.x + t.width, 'Pointer aims inside target');
    assert(Math.min(Math.abs(p.y + p.height - t.y), Math.abs(p.y - t.y - t.height)) < 15, 'Pointer connects to target edge');
    assert(await target.evaluate(el => {
      const r = el.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return el === hit || el.contains(hit);
    }), 'Target remains clickable');
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'No horizontal overflow');
  }
  for (const width of [1280, 390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    await fresh();
    await geometry(row);
    await page.screenshot({ path: `.playwright-cli/coach-home-${width}.png`, fullPage: false });
    const before = await row.boundingBox();
    await mark.getByRole('button', { name: 'Skip', exact: true }).click();
    await mark.waitFor({ state: 'detached' });
    const after = await row.boundingBox();
    assert(JSON.stringify(before) === JSON.stringify(after), 'Skip adds/removes zero document layout space');
    await page.reload();
    await row.waitFor();
    assert(await mark.count() === 0, 'Skip persists on refresh');
    await page.screenshot({ path: `.playwright-cli/coach-returning-${width}.png`, fullPage: false });
  }
  for (const width of [1280, 390, 320]) {
  await page.setViewportSize({ width, height: 844 });
  await fresh();
  const href = await row.getAttribute('href');
  assert(await mark.getByRole('link', { name: 'Start reading →', exact: true }).getAttribute('href') === href, 'Uses real Reading destination');
  await mark.getByRole('link', { name: 'Start reading →', exact: true }).click();
  await page.waitForURL(base + href);
  await page.getByRole('note', { name: 'Check a word', exact: true }).waitFor();
  assert(await page.locator('[data-guide-add]').count() === 0, 'No fabricated meaning/Add');
  await geometry(page.locator('[data-reading-word]').first());
  await page.screenshot({ path: `.playwright-cli/coach-reading-${width}.png`, fullPage: false });
  await page.locator('[data-reading-word]').filter({ hasText: /^congestion$/i }).first().click();
  const add = page.locator('[data-guide-add]:not(:disabled)').first();
  await add.waitFor();
  await add.scrollIntoViewIfNeeded();
  await page.getByRole('note', { name: 'Add saves this meaning', exact: true }).waitFor();
  await geometry(add);
  await page.screenshot({ path: `.playwright-cli/coach-add-${width}.png`, fullPage: false });
  await add.click();
  await mark.waitFor({ state: 'detached' });
  assert(await page.evaluate(() => localStorage.getItem('wordly_getting_started:v1:guest')) === 'completed', 'Only successful real save completes');
  await page.goto(base);
  await row.waitFor();
  assert(await mark.count() === 0, 'Completed user has clean Home');
  }
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem('wordly_saved_words', '[]'); });
  await page.reload();
  await row.waitFor();
  assert(await mark.count() === 0, 'Empty legacy vocabulary does not imply new');
  return 'PASS: 1280/390/320 floating geometry, pointer alignment, clickable targets, no overflow/layout shift, Skip/refresh, real reading, actual lookup/Add/save, completed and returning suppression.';
}
