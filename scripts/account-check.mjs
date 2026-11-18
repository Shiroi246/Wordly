import assert from 'node:assert/strict';
import {register} from 'node:module';
register(new URL('./ts-loader.mjs',import.meta.url));
const {parseLearningData,parseLocalAccount,mergeGuest,syncAccount,emptyData}=await import('../src/lib/account/data.ts');
const storage=await import('../src/lib/account/storage.ts');
const words=await import('../src/lib/guest-storage.ts');
globalThis.window=new EventTarget();
const disk=new Map();let failWrite=false;
globalThis.localStorage={getItem:k=>disk.get(k)??null,setItem:(k,v)=>{if(failWrite)throw Error('Quota');disk.set(k,v);}};
const a={id:'mw:bank:noun:1',word:'bank',partOfSpeech:'noun',definition:'Land beside a river.',dateAdded:'2026-01-01',senseOrigin:'learner-selected',sourceWord:'banks',reviewDueAt:'2026-11-22',reviewStep:1};
const b={...a,id:'mw:bank:noun:2',definition:'A financial institution.'};
assert.throws(()=>parseLearningData({words:[a,a],passages:[]}));
assert.throws(()=>parseLocalAccount('{broken'));
assert.throws(()=>parseLocalAccount(JSON.stringify({data:emptyData(),revision:-1,dirty:false})));
assert.equal(words.saveWord(a),true);
const guestRaw=disk.get(storage.WORDS_KEY);
storage.setStorageOwner('A');assert.deepEqual(JSON.parse(storage.readLearningStorage(storage.WORDS_KEY)),[]);
storage.importGuestData('A');storage.importGuestData('A');
assert.deepEqual(storage.readAccount('A').data.words,[a]);
assert.equal(words.saveWord(b),true);
storage.setStorageOwner('B');assert.deepEqual(JSON.parse(storage.readLearningStorage(storage.WORDS_KEY)),[]);
assert.equal(words.saveWord(b),true);assert.deepEqual(storage.readAccount('B').data.words,[b]);
assert.throws(()=>storage.importGuestData('A'));
storage.setStorageOwner(null);assert.equal(disk.get(storage.WORDS_KEY),guestRaw);
storage.setStorageOwner('A');assert.equal(storage.readAccount('A').data.words.length,2);
failWrite=true;assert.equal(words.saveWord({...a,id:'new'}),false);failWrite=false;
assert.equal(storage.readAccount('A').data.words.length,2);
disk.set(storage.accountKey('B'),'{broken');storage.setStorageOwner('B');assert.equal(words.saveWord(a),false);assert.equal(disk.get(storage.accountKey('B')),'{broken');
assert.deepEqual(mergeGuest({words:[a],passages:[]},{words:[{...a,definition:'Do not overwrite'},b],passages:[]}).words,[a,b]);
let local={data:{words:[a],passages:[]},revision:0,dirty:true},cloud={data:emptyData(),revision:0};
let active=true,writes=0;
const port={read:async()=>structuredClone(cloud),write:async(data,revision)=>{writes++;assert.equal(revision,cloud.revision);cloud={data:structuredClone(data),revision:revision+1};return cloud.revision;}};
const sync=()=>syncAccount(port,()=>local,v=>{local=v;},()=>active);
await sync();assert.equal(local.dirty,false);assert.equal(local.revision,1);
// Lost acknowledgement: identical remote state must be accepted without writing twice.
local={...local,revision:0,dirty:true};
cloud.data.words=cloud.data.words.map(w=>Object.fromEntries(Object.entries(w).reverse()));
await sync();assert.equal(writes,1);assert.equal(local.revision,1);
// Stale device deletion must not silently overwrite a newer cloud edit.
local={data:emptyData(),revision:0,dirty:true};await assert.rejects(sync(),/CONFLICT/);assert.equal(local.data.words.length,0);assert.equal(cloud.data.words.length,1);
// Edits during upload stay pending, rebased onto the acknowledged revision.
local={data:{words:[b],passages:[]},revision:1,dirty:true};
const delayed={...port,write:async(data,rev)=>{local={...local,data:{words:[a,b],passages:[]}};return port.write(data,rev);}};
await syncAccount(delayed,()=>local,v=>{local=v;},()=>active);assert.equal(local.dirty,true);assert.equal(local.data.words.length,2);assert.equal(local.revision,2);
await sync();assert.equal(local.dirty,false);assert.equal(cloud.data.words.length,2);
// Account change discards late read responses.
const before=JSON.stringify(local);active=false;await sync();assert.equal(JSON.stringify(local),before);
active=true;const broken={read:async()=>{throw Error('offline');},write:port.write};await assert.rejects(syncAccount(broken,()=>local,v=>{local=v;},()=>active),/offline/);assert.equal(JSON.stringify(local),before);
// Clean device pulls deletion from cloud rather than resurrecting local words.
cloud={data:emptyData(),revision:4};await sync();assert.deepEqual(local.data,emptyData());
console.log('PASS: validation, exact-sense import/idempotence, account isolation, quota/corrupt data, CAS conflict, lost acknowledgement, mid-flight edits, logout, offline retry and deletion propagation.');
