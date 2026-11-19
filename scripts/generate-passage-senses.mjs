// Explicit authoring-time command. Never imported by the app or run during builds.
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs';
import {register} from 'node:module';
register(new URL('./passage-data-loader.mjs',import.meta.url));
const {flattenSenses,resolveContextSenseOutcome,sentenceWords,splitSentences}=await import('../src/lib/reading/context-sense.ts');
const {groundedPayload,GROUNDED_SENSE_PROMPT,parseGroundedSense}=await import('../src/lib/reading/grounded-sense.ts');
const {passageFingerprint,inventoryFingerprint}=await import('../src/lib/reading/passage-senses.ts');
const slug=process.argv.includes('--passage')?process.argv[process.argv.indexOf('--passage')+1]:'urban-transport';
const {getReadingPassage}=await import('../src/data/reading-passages.ts');
const passage=getReadingPassage(slug);if(!passage)throw Error('Unknown passage');
const paragraphs=passage.paragraphs,urbanWords=passage.curatedWords??[];
const encounters=paragraphs.flatMap(paragraph=>splitSentences(paragraph).flatMap(sentence=>sentenceWords(sentence).map((surface,wordIndex)=>({surface:surface.toLowerCase(),sentence,wordIndex,paragraph}))));
if(!process.argv.includes('--generate')){console.log(JSON.stringify({passage:slug,encounters:encounters.length,uniqueForms:new Set(encounters.map(x=>x.surface)).size,action:'Dry run. --generate makes bounded paid AI requests.'}));process.exit(0);}
process.loadEnvFile('.env.local');
const key=process.env.ANTHROPIC_API_KEY;if(!key)throw Error('Missing authoring credentials');
const model='claude-sonnet-5-5';
const dir='benchmarks/grounded-sense';mkdirSync(dir,{recursive:true});
const prefix=slug==='urban-transport'?'urban':slug;
const sourcePath=dir+'/'+prefix+'-source.json',auditPath=dir+'/'+prefix+'-audit.json';
const inventory=existsSync(sourcePath)?JSON.parse(readFileSync(sourcePath)):{};
// Source capture does not spend AI enrichment credit or alter source definitions.
delete process.env.ANTHROPIC_API_KEY;
const {lookupDictionaryForm}=await import('../src/lib/dictionary/mw.ts');
const forms=[...new Set(encounters.map(e=>e.surface))];
let next=0;
await Promise.all(Array.from({length:3},async()=>{while(next<forms.length){const word=forms[next++];if(inventory[word])continue;try{inventory[word]=await lookupDictionaryForm(word);}catch{console.log('Source unavailable:',word);}writeFileSync(sourcePath,JSON.stringify(inventory,null,2));}}));
process.env.ANTHROPIC_API_KEY=key;
// Authoring can wait longer than an interactive learner request. No runtime timeout is changed.
async function requestClaudeText({model,system,user,maxTokens,thinking}) {
 const response=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',headers:{'content-type':'application/json','x-api-key':key,'anthropic-version':'2023-06-01'},body:JSON.stringify({model,max_tokens:maxTokens,thinking:{type:thinking},system,messages:[{role:'user',content:user}]}),signal:AbortSignal.timeout(60000)});
 if(!response.ok)throw Error(`Authoring provider status ${response.status}`);
 const data=await response.json();if(data.stop_reason==='max_tokens')throw Error('Truncated authoring response');
 return (data.content??[]).filter(b=>b.type==='text').map(b=>b.text).join('');
}
const stamp=passageFingerprint(paragraphs);
const old=existsSync(auditPath)?JSON.parse(readFileSync(auditPath)):null;
const previous=old?.passage===stamp?old.results:[];
const retry=process.argv.includes('--retry-errors');
const results=retry?previous.filter(r=>r.status!=='error'):previous;
const previousErrors=[...(old?.previousErrors??[]),...(retry?previous.filter(r=>r.status==='error'):[])];
const done=new Set(results.map(r=>r.sentence+'|'+r.wordIndex));
let calls=0; const maxCalls=Math.min(1200,encounters.length*2);
const save=()=>{
 writeFileSync(auditPath,JSON.stringify({passage:stamp,model,results,previousErrors},null,2)+'\n');
 const selections=results.filter(r=>r.status==='agreed').map(({sentence,wordIndex,surface,senseId,definition,inventory})=>({sentence,wordIndex,surface,senseId,definition,inventory}));
 writeFileSync('src/data/'+slug+'-senses.json',JSON.stringify({passage:stamp,model,selections},null,2)+'\n');
};
next=0;
await Promise.all(Array.from({length:3},async()=>{while(next<encounters.length){const e=encounters[next++];const identity=e.sentence+'|'+e.wordIndex;if(done.has(identity))continue;const entries=inventory[e.surface]?.entries??[];const senses=flattenSenses(entries);const base={sentence:e.sentence,wordIndex:e.wordIndex,surface:e.surface};
 if(urbanWords.some(w=>w.word===e.surface||w.word+'s'===e.surface)){results.push({...base,status:'curated'});save();continue;}
 const outcome=entries.length?resolveContextSenseOutcome({...e,entries}):null;
 if(outcome?.status==='resolved'){results.push({...base,status:'resolver',senseId:outcome.primary.id});save();continue;}
 if(outcome?.idiom){results.push({...base,status:'uncertain',reason:'Existing idiom boundary requires the normal target flow'});save();continue;}
 if(!senses.length||senses.length>100){results.push({...base,status:'unavailable'});save();continue;}
 const runs=[];
 try{for(const reversed of [false,true]){if(calls>=maxCalls)throw Error('Authoring call budget reached');calls++;const candidates=reversed?[...senses].reverse():senses;const raw=await requestClaudeText({model,thinking:'between_tools',system:GROUNDED_SENSE_PROMPT,user:JSON.stringify({...groundedPayload(e,candidates),paragraph:e.paragraph}),maxTokens:400});const selected=parseGroundedSense(raw,candidates);runs.push({reversed,raw,selected:selected?.id??null});if(!selected)break;}
 const agreed=runs.length===2&&runs[0].selected&&runs[0].selected===runs[1].selected;const sense=agreed?senses.find(s=>s.id===runs[0].selected):null;
 results.push({...base,status:sense?'agreed':'uncertain',...(sense?{senseId:sense.id,definition:sense.definition,inventory:inventoryFingerprint(senses)}:{}),runs});
 console.log(`${results.length}/${encounters.length}`,e.surface,sense?'AGREED':'UNCERTAIN');
 }catch(error){results.push({...base,status:'error',error:error.message,runs});console.log(e.surface,'ERROR');}
 save();}}));
console.log(JSON.stringify({encounters:encounters.length,calls,counts:results.reduce((a,r)=>(a[r.status]=(a[r.status]??0)+1,a),{})}));
