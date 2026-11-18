async (page) => {
  const {createDemoStore}=await import('file:///C:/Users/phuch/.codex/worktrees/7b89/Wordly/src/lib/billing/demo.ts');
  const store=createDemoStore();
  const base=new URL(page.url()).origin;
  const id='11111111-1111-4111-8111-111111111111';
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const assert=(ok,msg)=>{if(!ok)throw Error(msg);};
  await page.unrouteAll({behavior:'wait'});
  const user={id,aud:'authenticated',role:'authenticated',email:'billing-demo@example.test',email_confirmed_at:new Date().toISOString(),app_metadata:{provider:'email'},user_metadata:{},created_at:new Date().toISOString()};
  const token=[Buffer.from('{"alg":"HS256","typ":"JWT"}').toString('base64url'),Buffer.from(JSON.stringify({sub:id,exp:Math.floor(Date.now()/1000)+3600,role:'authenticated',aud:'authenticated'})).toString('base64url'),'test'].join('.');
  await page.route('https://hstdviqfpvyhmvoyaahb.supabase.co/**',route=>{
    const path=new URL(route.request().url()).pathname;
    if(path.endsWith('/token'))return route.fulfill({json:{access_token:token,refresh_token:'test-refresh',expires_in:3600,token_type:'bearer',user}});
    if(path.endsWith('/user'))return route.fulfill({json:user});
    if(path.endsWith('/wordly_learning'))return route.fulfill({json:[]});
    if(path.endsWith('/logout'))return route.fulfill({json:{}});
    return route.fulfill({status:400,json:{error:'Unexpected mock request'}});
  });
  let available=false,failNext=false;
  await page.route('**/api/billing-demo',route=>{
    if(failNext){failNext=false;return route.fulfill({status:503,json:{error:'Demo network failure. Retry.'}});}
    if(!available)return route.fulfill({json:{enabled:false}});
    try {const body=route.request().method()==='POST'?route.request().postDataJSON():null;return route.fulfill({json:body?store.act(id,body.action,body.orderId):store.snapshot(id)});}
    catch(e){return route.fulfill({status:e.status??500,json:{error:e.message}});}
  });
  await page.goto(`${base}/account`);await page.evaluate(()=>localStorage.clear());await page.reload();
  const guest=[{id:'test:meaning',word:'keep',partOfSpeech:'verb',definition:'Continue to have something.',dateAdded:'2026-11-18'}];
  await page.evaluate(words=>localStorage.setItem('wordly_saved_words',JSON.stringify(words)),guest);
  await page.goto(`${base}/plans?paid=true`);
  await page.getByRole('link',{name:'Sign in to try the demo'}).waitFor();
  assert(await page.getByRole('button',{name:'Simulate successful payment'}).count()===0,'Guest cannot activate a plan');
  await page.getByRole('link',{name:'Sign in to try the demo'}).click();
  await page.getByLabel('Email',{exact:true}).fill('billing-demo@example.test');await page.getByLabel('Password',{exact:true}).fill('demo-password-123');
  await page.getByRole('button',{name:'Sign in',exact:true}).click();await page.getByRole('heading',{name:'Your account'}).waitFor();
  await page.getByRole('link',{name:'Plus',exact:true}).filter({visible:true}).click();
  await page.getByRole('region',{name:'How to try the demo'}).waitFor();
  await page.getByText('This checkout demo is disabled here. No payment can be taken.',{exact:true}).waitFor();
  available=true;await page.reload();await page.getByText('Demo plan: Free',{exact:true}).waitFor();
  for(let i=1;i<=3;i++){await page.getByRole('button',{name:'Try one demo explanation'}).click();await page.getByText(`Demo AI explanations: ${i} / 3 today`,{exact:true}).waitFor();}
  await page.getByRole('button',{name:'Try one demo explanation'}).click();await page.getByRole('alert').filter({hasText:'Demo AI allowance reached'}).waitFor();
  await page.getByText('Other test controls',{exact:true}).click();
  await page.getByRole('button',{name:'Simulate AI error'}).click();await page.getByRole('alert').filter({hasText:'No demo allowance was used'}).waitFor();
  assert(store.snapshot(id).aiUsed===3,'Simulated AI failure did not consume allowance');
  await page.getByRole('button',{name:'Try demo checkout',exact:true}).click();await page.getByText('Demo order: pending',{exact:true}).waitFor();
  await page.waitForFunction(()=>document.activeElement?.getAttribute('aria-label')==='Demo checkout');
  await page.getByRole('button',{name:'Cancel demo order'}).click();await page.getByText('Demo order: cancelled',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Try demo checkout',exact:true}).click();await page.getByText('Demo order: pending',{exact:true}).waitFor();
  await page.getByText('Test failure or timeout',{exact:true}).click();await page.getByRole('button',{name:'Simulate failed payment'}).click();await page.getByText('Demo order: failed',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Try demo checkout',exact:true}).click();await page.getByText('Demo order: pending',{exact:true}).waitFor();
  await page.getByText('Test failure or timeout',{exact:true}).click();await page.getByRole('button',{name:'Simulate checkout timeout'}).click();await page.getByText('Demo order: expired',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Try demo checkout',exact:true}).click();await page.getByText('Demo order: pending',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Simulate successful payment'}).click();await page.getByRole('button',{name:'Demo Plus active'}).waitFor();
  await page.waitForFunction(()=>document.activeElement?.getAttribute('aria-label')==='Demo allowances');
  const expiry=store.snapshot(id).plusUntil;
  await page.getByRole('button',{name:'Try one demo explanation'}).click();await page.getByText('Demo AI explanations: 4 / 30 today',{exact:true}).waitFor();
  for(let i=1;i<=4;i++){await page.getByRole('button',{name:'Add a demo reading',exact:true}).click();await page.getByText(`Demo personal readings: ${i} / 20`,{exact:true}).waitFor();}
  await page.reload();await page.getByRole('button',{name:'Demo Plus active'}).waitFor();assert(store.snapshot(id).plusUntil===expiry,'Reload does not extend demo access');
  await page.getByText('Other test controls',{exact:true}).click();await page.getByRole('button',{name:'Simulate Plus expiry'}).click();await page.getByText('Demo plan: Free',{exact:true}).waitFor();
  await page.getByText('Demo personal readings: 4 / 3',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Add a demo reading',exact:true}).click();await page.getByRole('alert').filter({hasText:'Existing readings are kept'}).waitFor();
  await page.getByRole('button',{name:'Try demo checkout',exact:true}).click();await page.getByRole('button',{name:'Simulate successful payment'}).click();await page.getByRole('button',{name:'Demo Plus active'}).waitFor();
  await page.getByRole('button',{name:'Simulate refund'}).click();await page.getByText('Demo order: refunded',{exact:true}).waitFor();await page.getByText('Demo plan: Free',{exact:true}).waitFor();
  failNext=true;await page.getByRole('button',{name:'Reset demo only'}).click();await page.getByRole('alert').filter({hasText:'Demo network failure'}).waitFor();
  await page.getByRole('button',{name:'Refresh demo'}).click();await page.getByText('Demo plan: Free',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Reset demo only'}).click();await page.getByText('Demo personal readings: 0 / 3',{exact:true}).waitFor();
  assert(await page.evaluate(expected=>localStorage.getItem('wordly_saved_words')===JSON.stringify(expected),guest),'Real guest learning untouched');
  for(const width of [320,390,640,768,1280]){
    await page.setViewportSize({width,height:844});
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`No horizontal overflow at ${width}`);
    assert(await page.getByRole('link',{name:'Plus',exact:true}).filter({visible:true}).count()===1,`One visible Plus entry at ${width}`);
  }
  await page.setViewportSize({width:390,height:844});await page.evaluate(()=>scrollTo(0,0));
  await page.screenshot({path:'.playwright-cli/billing-demo-mobile.png',fullPage:true});
  await page.setViewportSize({width:1280,height:900});await page.screenshot({path:'.playwright-cli/billing-demo-desktop.png',fullPage:true});
  assert(errors.length===0,errors.join('\n'));
  return {result:'PASS',verified:'guest/disabled, allowance, no charge on error, cancel/fail/timeout/success, reload, expiry/retained counts, renewal/refund, retry/reset, no real learning changes, mobile',errors};
}
