async (page) => {
  const base = new URL(page.url()).origin;
  const assert = (ok, message) => { if (!ok) throw Error(message); };
  await page.unrouteAll({behavior:'wait'});
  await page.goto(base);
  await page.evaluate(() => localStorage.clear());
  for (const path of ['/', '/account', '/reading', '/my-words', '/help']) {
    await page.goto(base + path);
    assert(await page.locator('a[href="/plans"]').count() === 0, `No billing entry on ${path}`);
    await page.getByRole('link', {name:'Help & privacy', exact:true}).waitFor();
  }
  for (const width of [320,390,1280]) {
    await page.setViewportSize({width,height:900});
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `Help fits ${width}px`);
  }
  await page.screenshot({path:'.playwright-cli/public-beta-help.png',fullPage:true});
  await page.goto(base + '/plans');
  await page.waitForURL(base + '/reading');
  assert(await page.getByRole('button', {name:'Try demo checkout'}).count() === 0, 'No checkout UI');
  await page.goto(base + '/reading/import');
  await page.getByLabel('Title', {exact:true}).fill('Beta reading check');
  await page.getByLabel('Passage', {exact:true}).fill('People move around cities efficiently. Traffic contributes to air pollution.');
  await page.getByRole('button', {name:'Save and read',exact:true}).click();
  await page.getByRole('heading', {name:'Beta reading check',exact:true}).waitFor();
  await page.reload();
  await page.getByRole('heading', {name:'Beta reading check',exact:true}).waitFor();
  await page.route('**/api/dictionary/**', route => route.fulfill({json:{notFound:true,units:[],family:[]}}));
  await page.locator('[data-reading-word]').filter({hasText:/^around$/i}).click();
  assert(await page.getByRole('button', {name:'Explain in context',exact:true}).count() === 0, 'No unavailable AI action');
  const api = await page.evaluate(async () => {
    const status = await fetch('/api/billing-demo').then(r=>r.json());
    const payment = await fetch('/api/billing-demo',{method:'POST'});
    const ai = await fetch('/api/context-explanation',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({target:'around',sentence:'People move around cities.'})});
    return {status,payment:payment.status,ai:ai.status};
  });
  assert(api.status.enabled === false && api.payment === 404 && api.ai === 503, 'Public API gates');
  await page.unrouteAll({behavior:'wait'});
  return {result:'PASS',verified:'hidden billing links, old plans URL returns to Reading, payment blocked, AI blocked/hidden, personal reading persistence, support page responsive'};
}
