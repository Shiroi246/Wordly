import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {register} from 'node:module';register(new URL('./passage-data-loader.mjs',import.meta.url));
const {readingPassages}=await import('../src/data/reading-passages.ts');
const {flattenSenses}=await import('../src/lib/reading/context-sense.ts');
const {isPassageSenses,validatedPassageSense,passageFingerprint}=await import('../src/lib/reading/passage-senses.ts');
const {parseGroundedSense}=await import('../src/lib/reading/grounded-sense.ts');
for(const passage of readingPassages){
 const cache=passage.contextSuggestions;assert.ok(isPassageSenses(cache),passage.slug);assert.equal(cache.passage,passageFingerprint(passage.paragraphs));
 const source=JSON.parse(readFileSync('benchmarks/grounded-sense/'+(passage.slug==='urban-transport'?'urban':passage.slug)+'-source.json'));
 for(const record of cache.selections){const senses=flattenSenses(source[record.surface].entries);assert.ok(parseGroundedSense(JSON.stringify({...record,reason:'source reference'}),senses),passage.slug+':'+record.surface);assert.equal(validatedPassageSense(cache,passage.paragraphs,{sentence:record.sentence,wordIndex:record.wordIndex,span:[record.wordIndex,record.wordIndex]},senses)?.sense.id,record.senseId,passage.slug+':'+record.surface);}
 console.log(passage.slug+': '+cache.selections.length+' source-backed occurrence references passed');
}
