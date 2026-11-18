async (page) => {
  const fixtures = __FIXTURES__;
  const checks = [];
  const check = (name, ok) => { checks.push(`${ok ? 'PASS' : 'FAIL'} ${name}`); };
  const origin = new URL(page.url()).origin;
  let failure = null;
  await page.route('**/api/dictionary/**', async route => {
    const url = new URL(route.request().url());
    const word = decodeURIComponent(url.pathname.split('/').pop());
    if (url.searchParams.has('units')) return route.fulfill({json:{units:[]}});
    if (url.searchParams.has('family')) return route.fulfill({json:{family:[]}});
    if (word === 'long-term' && failure) {
      const mode = failure; failure = null;
      if (mode === 'network') return route.abort();
      return route.fulfill(mode === 'http' ? {status:503,json:{error:'Unavailable'}} : {json:{notFound:true, fallbackUnavailable:true}});
    }
    return route.fulfill({json:fixtures[word] || {notFound:true,word,suggestions:[]}});
  });
  await page.goto(`${origin}/my-words`);
  await page.evaluate(() => localStorage.clear()); await page.reload();
  const start = page.getByRole('link', {name:'Go to Reading',exact:true});
  check('empty My Words directs to Reading', await start.getAttribute('href') === '/reading');
  await start.click(); await page.waitForURL('**/reading');
  check('empty CTA navigates', new URL(page.url()).pathname === '/reading');
  await page.goto(`${origin}/reading/urban-transport`);
  const panel = page.locator('aside');
  const clickWord = async word => {
    const token=page.locator('[data-reading-word]').filter({hasText:new RegExp(`^${word}$`,'i')}).first();
    await token.click();
  };
  const close=async()=>panel.getByRole('button',{name:/Close/}).click();
  const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('wordly_saved_words')||'[]'));
  const expected = {'contributes':['contribute','mw:contribute:verb:2'],'allows':['allow','mw:allow:verb:4'],'affordable':['affordable','wikt:affordable:adj:b36fb967'],'long-term':['long-term','mw:long-term:adjective:1']};
  for (const [surface,[lemma,id]] of Object.entries(expected)) {
    await clickWord(surface);
    await panel.getByText('Meaning here',{exact:true}).waitFor();
    check(surface+' canonical heading', (await panel.locator('h2').innerText()).toLowerCase() === lemma);
    check(surface+' only one contextual meaning', await panel.getByRole('button',{name:'Add this meaning',exact:true}).count()===1 && await panel.locator('[data-dictionary-meanings]').count()===0);
    check(surface+' does not save on lookup', !(await saved()).some(w=>w.id===id));
    if(surface==='affordable') {
      check('credits hidden by default', !(await panel.getByText('Source:',{exact:false}).isVisible()));
      await panel.locator('summary').filter({hasText:'Credits'}).click();
      check('credits remain accessible', await panel.getByRole('link',{name:'Wiktionary',exact:true}).isVisible());
    }
    if(surface==='allows') await page.screenshot({path:'.playwright-cli/context-desktop.png'});
    await panel.getByRole('button',{name:'Add this meaning',exact:true}).click();
    await page.waitForTimeout(100);
    const item=(await saved()).find(w=>w.id===id);
    check(surface+' exact saved sense and encounter', item?.senseOrigin==='authored' && item?.sourceWord.toLowerCase()===surface);
    await close();
  }
  for (const mode of ['http','network','fallback']) {
    failure=mode;
    await clickWord('long-term');
    await panel.getByRole('button',{name:'Try again',exact:true}).waitFor();
    check(mode+' failure is not a missing entry', !(await panel.innerText()).includes('No dictionary entry'));
    await panel.getByRole('button',{name:'Try again',exact:true}).click();
    await panel.getByText('Meaning here',{exact:true}).waitFor();
    check(mode+' retry restores the exact meaning',(await panel.innerText()).includes('long period of time'));
    await close();
  }
  await page.setViewportSize({width:390,height:844});
  await clickWord('allows');
  await panel.getByText('Meaning here',{exact:true}).waitFor();
  await page.waitForTimeout(150);
  const box = await panel.boundingBox();
  const anchor = await page.locator('[data-reading-word]').filter({hasText:/^allows$/i}).boundingBox();
  const header = await page.locator('header').boundingBox();
  check('mobile tapped word stays above the sheet', anchor.y >= header.y + header.height && anchor.y + anchor.height <= box.y);
  check('mobile lookup visible without scrolling to the end', box.y >= 0 && box.y + box.height <= 845);
  check('mobile no horizontal overflow',await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.screenshot({path:'.playwright-cli/context-mobile.png'});
  await close();
  await clickWord('journeys');
  await panel.getByText('No dictionary entry found for this word.',{exact:true}).waitFor();
  check('actual missing entry differs from a service failure',await panel.getByRole('button',{name:'Try again'}).count()===0);
  return checks.join('\n');
}
