// No upstream calls: verify route failures, quotas and payload against a transport stub.
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
register(pathToFileURL(resolve('scripts/ts-loader.mjs')));
const { POST } = await import('../src/app/api/context-explanation/route.ts');
const originalFetch = globalThis.fetch;
const input = {target:'bank',sentence:'The bank beside the river is opposite the bank where I keep my money.',targetStart:41};
input.targetStart=input.sentence.lastIndexOf('bank');
const request = (body=input,headers={})=>new Request('http://localhost/api/context-explanation',{method:'POST',headers,body:typeof body==='string'?body:JSON.stringify(body)});
delete process.env.ANTHROPIC_API_KEY;
assert.equal((await POST(request())).status,503);
process.env.ANTHROPIC_API_KEY='unit-test-placeholder';
let seen;
const good = () => Response.json({content:[{type:'text',text:JSON.stringify({target:'bank',status:'explained',explanation:'A financial institution for keeping money'})}],stop_reason:'end_turn'});
globalThis.fetch=async(_,options)=>{seen=JSON.parse(options.body);return good();};
try {
  assert.equal((await POST(request(input,{origin:'https://elsewhere.example'}))).status,403);
  assert.equal((await POST(request('{bad'))).status,400);
  assert.equal((await POST(request({target:'art',sentence:'cart'}))).status,400);
  assert.equal((await POST(request('x'.repeat(16001)))).status,413);
  const ok=await POST(request()); assert.equal(ok.status,200); assert.equal(ok.headers.get('cache-control'),'no-store');
  assert.equal(JSON.parse(seen.messages[0].content).selectedOccurrence,2);
  assert.equal(seen.model,'claude-sonnet-5-5');
  assert.deepEqual(seen.thinking,{type:'between_tools'});
  globalThis.fetch=async()=>Response.json({content:[{type:'text',text:'{"target":"other"}'}]});
  assert.equal((await POST(request())).status,502);
  globalThis.fetch=async()=>Response.json({content:[{type:'text',text:'{}'}],stop_reason:'max_tokens'});
  assert.equal((await POST(request())).status,502);
  globalThis.fetch=async()=>{throw new Error('private upstream failure');};
  const failure=await POST(request());assert.equal(failure.status,502);assert.ok(!(await failure.text()).includes('private upstream'));
  const releases=[];globalThis.fetch=()=>new Promise(resolve=>releases.push(()=>resolve(good())));
  const pending=[POST(request()),POST(request()),POST(request())];
  for(let i=0;i<100&&releases.length<3;i++) await new Promise(resolve=>setImmediate(resolve));
  assert.equal(releases.length,3);assert.equal((await POST(request())).status,429);
  releases.forEach(resolve=>resolve());assert.ok((await Promise.all(pending)).every(r=>r.status===200));
  globalThis.fetch=async()=>good();let capped=false;
  for(let i=0;i<61;i++){const result=await POST(request());if(result.status===429){capped=true;break;}assert.equal(result.status,200);}
  assert.ok(capped,'Hourly process budget is enforced');
  const { requestClaudeText } = await import('../src/lib/ai/anthropic.ts');
  globalThis.fetch=async(_,options)=>{seen=JSON.parse(options.body);return good();};
  await requestClaudeText({model:'unchanged-enrichment-model',system:'test',user:'test',maxTokens:20});
  assert.deepEqual(seen.thinking,{type:'disabled'},'Existing enrichment callers retain their default');
  console.log('PASS: route input/identity, missing configuration, provider errors, truncated/malformed output, secret-safe errors, concurrency release and hourly budget (mock transport, zero paid calls).');
}finally{globalThis.fetch=originalFetch;delete process.env.ANTHROPIC_API_KEY;}
