async (page) => {
  const base=new URL(page.url()).origin;
  await page.unrouteAll({behavior:'wait'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const assert=(ok,msg)=>{if(!ok)throw Error(msg);};
  const ids={a:'11111111-1111-4111-8111-111111111111',b:'22222222-2222-4222-8222-222222222222'};
  const user=id=>({id,aud:'authenticated',role:'authenticated',email:id===ids.a?'a@example.test':'b@example.test',email_confirmed_at:new Date().toISOString(),app_metadata:{provider:'email',providers:['email']},user_metadata:{},created_at:new Date().toISOString()});
  const token=id=>[Buffer.from(JSON.stringify({alg:'HS256',typ:'JWT'})).toString('base64url'),Buffer.from(JSON.stringify({sub:id,exp:Math.floor(Date.now()/1000)+3600,role:'authenticated',aud:'authenticated'})).toString('base64url'),'test'].join('.');
  const identity=req=>{try{return JSON.parse(Buffer.from(req.headers().authorization.split('.')[1],'base64url')).sub;}catch{return null;}};
  const cloud=new Map(Object.values(ids).map(id=>[id,{data:{words:[],passages:[]},revision:0}]));
  let failedLogin=true,signup=0,recovery=0,writes=0;
  await page.route('https://hstdviqfpvyhmvoyaahb.supabase.co/**',async route=>{
    const req=route.request(),url=new URL(req.url()),path=url.pathname;
    if(req.method()==='OPTIONS')return route.fulfill({status:204});
    if(path.endsWith('/signup')){signup++;return route.fulfill({json:{user:user(ids.a),session:null}});}
    if(path.endsWith('/recover')){recovery++;return route.fulfill({json:{}});}
    if(path.endsWith('/logout'))return route.fulfill({json:{}});
    if(path.endsWith('/token')){
      if(failedLogin){failedLogin=false;return route.fulfill({status:400,json:{error:'invalid_grant',error_description:'Invalid login credentials'}});}
      const body=req.postDataJSON(),id=body.email==='a@example.test'?ids.a:ids.b;
      return route.fulfill({json:{access_token:token(id),refresh_token:`refresh-${id}`,expires_in:3600,expires_at:Math.floor(Date.now()/1000)+3600,token_type:'bearer',user:user(id)}});
    }
    const id=identity(req);
    if(path.endsWith('/user'))return route.fulfill(id?{json:user(id)}:{status:401,json:{message:'Unauthorized'}});
    if(path.endsWith('/wordly_learning'))return route.fulfill({json:cloud.get(id).revision===0?[]:[cloud.get(id)]});
    if(path.endsWith('/wordly_save_learning')){
      const body=req.postDataJSON(),old=cloud.get(id);
      if(body.p_revision!==old.revision)return route.fulfill({status:409,json:{code:'40001',message:'CONFLICT'}});
      const revision=old.revision+1;cloud.set(id,{data:body.p_data,revision});writes++;
      return route.fulfill({json:revision});
    }
    return route.fulfill({status:404,json:{message:'Unmocked endpoint'}});
  });
  await page.goto(`${base}/account`);
  await page.evaluate(()=>localStorage.clear());await page.reload();
  const guest={id:'mw:bank:noun:1',word:'bank',partOfSpeech:'noun',definition:'Land beside a river.',dateAdded:'2026-01-01',senseOrigin:'learner-selected',sourceWord:'banks'};
  await page.evaluate(item=>localStorage.setItem('wordly_saved_words',JSON.stringify([item])),guest);
  await page.getByRole('button',{name:'Create an account',exact:true}).click();
  await page.getByLabel('Email',{exact:true}).fill('a@example.test');await page.getByLabel(/^Password/).fill('wordly-test-only-123');
  await page.getByRole('button',{name:'Create account',exact:true}).click();await page.getByText(/Check your inbox to confirm/).waitFor();
  assert(signup===1,'Signup uses hosted Auth');
  await page.getByRole('button',{name:'Forgot password?',exact:true}).click();await page.getByRole('button',{name:'Send reset link'}).click();await page.getByText(/If this email can receive/).waitFor();assert(recovery===1,'Password recovery endpoint');
  await page.getByRole('button',{name:'Sign in',exact:true}).click();
  const signin=async email=>{await page.getByLabel('Email',{exact:true}).fill(email);await page.getByLabel(/^Password/).fill('wordly-test-only-123');await page.getByRole('button',{name:'Sign in',exact:true}).click();};
  await signin('a@example.test');await page.getByRole('alert').filter({hasText:'Could not sign in'}).waitFor();
  await signin('a@example.test');await page.getByText('Synced with your account.',{exact:true}).waitFor();
  assert(cloud.get(ids.a).data.words.length===0,'Login does not silently import guest');
  await page.getByRole('button',{name:'Copy guest learning to my account'}).click();await page.getByText('Synced with your account.',{exact:true}).waitFor();
  assert(cloud.get(ids.a).data.words[0].senseOrigin==='learner-selected','Provenance preserved');
  await page.getByRole('button',{name:'Copy guest learning to my account'}).click();await page.getByText('Synced with your account.',{exact:true}).waitFor();assert(cloud.get(ids.a).data.words.length===1,'Idempotent import');
  await page.reload();await page.getByText('Synced with your account.',{exact:true}).waitFor();
  await page.goto(`${base}/my-words`);await page.getByRole('link',{name:/^bank$/i}).waitFor();
  await page.goto(`${base}/account`);await page.getByRole('button',{name:'Sign out',exact:true}).click();await page.getByRole('heading',{name:'Sign in',exact:true}).waitFor();
  await signin('b@example.test');await page.getByText('Synced with your account.',{exact:true}).waitFor();
  await page.goto(`${base}/my-words`);assert(await page.getByRole('link',{name:/^bank$/i}).count()===0,'B cannot see A data');
  await page.goto(`${base}/account`);await page.getByRole('button',{name:'Sign out',exact:true}).click();await page.getByRole('heading',{name:'Sign in',exact:true}).waitFor();
  assert(await page.evaluate(()=>JSON.parse(localStorage.getItem('wordly_saved_words')).length)===1,'Guest copy retained');
  await signin('a@example.test');await page.getByText('Synced with your account.',{exact:true}).waitFor();
  // Simulate another device changing cloud while this browser has unsynced work.
  cloud.set(ids.a,{data:{words:[],passages:[]},revision:cloud.get(ids.a).revision+1});
  await page.evaluate(id=>{const key=`wordly_account:${id}`,v=JSON.parse(localStorage.getItem(key));v.dirty=true;v.data.words[0].hasPracticed=true;localStorage.setItem(key,JSON.stringify(v));},ids.a);
  await page.getByRole('button',{name:'Sync now',exact:true}).click();await page.getByText('Two copies need your attention.',{exact:true}).waitFor();
  assert(await page.getByRole('button',{name:'Use cloud copy on this device'}).isDisabled(),'Conflict resolution requires backup action');
  const download=page.waitForEvent('download');await page.getByRole('button',{name:'Download local backup'}).click();await download;
  await page.getByRole('button',{name:'Use cloud copy on this device'}).click();await page.getByText('Synced with your account.',{exact:true}).waitFor();
  assert(await page.evaluate(id=>JSON.parse(localStorage.getItem(`wordly_account:${id}`)).data.words.length,ids.a)===0,'Explicit remote deletion adopted');
  await page.setViewportSize({width:390,height:844});
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Mobile has no horizontal overflow');
  await page.getByRole('button',{name:'Sign out',exact:true}).click();await page.getByRole('heading',{name:'Sign in',exact:true}).waitFor();
  assert(errors.length===0,errors.join('\n'));
  return {result:'PASS',signup,recovery,writes,verified:'signup, reset, invalid login/retry, reload, explicit guest import, two-account isolation, logout, cloud conflict/backup, mobile',errors};
}
