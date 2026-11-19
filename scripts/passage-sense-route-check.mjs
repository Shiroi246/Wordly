import assert from 'node:assert/strict';import {register} from 'node:module';register(new URL('./ts-loader.mjs',import.meta.url));
const {POST,GET}=await import('../src/app/api/passage-sense/route.ts');
const input={surface:'city',sentence:'The city grows.',wordIndex:1,paragraph:'The city grows.',sentenceOffset:0};
const req=(v=input,host='localhost',origin='http://localhost')=>new Request('http://'+host+'/api/passage-sense',{method:'POST',headers:{origin},body:typeof v==='string'?v:JSON.stringify(v)});
delete process.env.WORDLY_PASSAGE_SENSES;assert.equal((await POST(req())).status,503);
process.env.WORDLY_PASSAGE_SENSES='1';process.env.ANTHROPIC_API_KEY='test';process.env.MERRIAM_WEBSTER_API_KEY='test';process.env.WORDLY_PUBLIC_BETA='0';delete process.env.VERCEL;
assert.equal((await GET()).status,200);
assert.equal((await POST(req(input,'localhost','https://evil.test'))).status,403);
assert.equal((await POST(req('{bad'))).status,400);
assert.equal((await POST(req('x'.repeat(18001)))).status,413);
assert.equal((await POST(req({...input,wordIndex:0}))).status,400);
assert.equal((await POST(req({...input,paragraph:'Another sentence.'}))).status,400);
assert.equal((await POST(req(input,'public.test','http://public.test'))).status,401);
const original=globalThis.fetch;let calls=0;
globalThis.fetch=async(url,init)=>{
 if(String(url).includes('dictionaryapi.com'))return Response.json([{meta:{id:'city',stems:['city','cities']},hwi:{hw:'city'},fl:'noun',def:[{sseq:[[['sense',{dt:[['text','{bc}a large town']]}]]]}]}]);
 if(String(url).includes('anthropic.com')){calls++;const c=JSON.parse(JSON.parse(init.body).messages[0].content).candidates[0];return Response.json({stop_reason:'end_turn',content:[{type:'text',text:JSON.stringify({senseId:c.id,definition:c.definition,reason:'urban settlement'})}]});}
 return Response.json([]);
};
try{const r=await POST(req());assert.equal(r.status,200);assert.equal((await r.json()).selection.senseId,'mw:city:noun:1');await POST(req());assert.equal(calls,2,'two orders once, repeat cached');}finally{globalThis.fetch=original;}
console.log('PASS route: explicit enable, origin, size, occurrence, paragraph, remote auth, two model orders and repeat cache.');
process.env.NEXT_PUBLIC_SUPABASE_URL='https://quota-test.supabase.co';process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY='fixture';
process.env.NODE_ENV='production';
assert.equal((await POST(req())).status,401,'production localhost cannot bypass authentication');
let allowed=false,identity='user-a',reservations=0,modelCalls=0;
globalThis.fetch=async(url,init)=>{
 if(String(url).includes('/auth/v1/user'))return Response.json({id:identity,aud:'authenticated',role:'authenticated'});
 if(String(url).includes('/rpc/wordly_reserve_sense_check')){reservations++;return Response.json(allowed);}
 if(String(url).includes('dictionaryapi.com'))return Response.json([{meta:{id:'city',stems:['city','cities']},hwi:{hw:'city'},fl:'noun',def:[{sseq:[[['sense',{dt:[['text','{bc}a large town']]}]]]}]}]);
 if(String(url).includes('anthropic.com')){modelCalls++;const c=JSON.parse(JSON.parse(init.body).messages[0].content).candidates[0];return Response.json({content:[{type:'text',text:JSON.stringify({senseId:c.id,definition:c.definition,reason:'urban settlement'})}]});}
 throw Error('Unexpected request '+url);
};
const remote=()=>new Request('https://app.test/api/passage-sense',{method:'POST',headers:{origin:'https://app.test',authorization:'Bearer fixture'},body:JSON.stringify(input)});
try{assert.equal((await POST(remote())).status,429);assert.equal(modelCalls,0);allowed=true;assert.equal((await POST(remote())).status,200);assert.equal(modelCalls,2);const before=reservations;await POST(remote());assert.equal(reservations,before);identity='user-b';assert.equal((await POST(remote())).status,200);assert.equal(modelCalls,4,'different accounts do not share private result caches');}finally{globalThis.fetch=original;}
console.log('PASS public route: production auth, shared quota denial before model calls, cached quota reuse and account isolation (mocked services).');
