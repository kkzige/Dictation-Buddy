import assert from 'node:assert/strict';
import {readRound,writeRound,clearRound,snapshotRound,MODEL_BATCH} from './ai-recovery.js';
import {createAIClient,phraseList,finalWritingGap} from './ai-voice.js';
import {buildSessionSteps,DEFAULT_SETTINGS} from './core.js';
import fs from 'node:fs';
const map=new Map(),store={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
const words=[{text:'苹果',lang:'zh-CN',marks:[]},{text:'崎岖',lang:'zh-CN',marks:[1]}];
const settings={...DEFAULT_SETTINGS,repetitions:3,wordGap:8};
const steps=finalWritingGap(buildSessionSteps(words,settings),settings);
const pref={engine:'ai',backend:'aishell3',voice:'10',speed:.85};
const s={words,steps,aiPref:pref,sourceName:'词库A',sourceChoice:{type:'bank',id:'a'},prepTotal:phraseList(steps).length,revealed:false};
assert.ok(writeRound(snapshotRound(s,'合成 3/5',2),store));const recovered=readRound(store);assert.deepEqual(recovered.words,words);assert.deepEqual(recovered.steps,steps);assert.deepEqual(recovered.pref,pref);assert.equal(recovered.index,2);assert.equal(recovered.stage,'合成 3/5');assert.equal(recovered.source.id,'a');
assert.ok(!writeRound(recovered,{setItem(){throw Error('quota')}}));clearRound(store);assert.equal(readRound(store),null);assert.equal(MODEL_BATCH,24);
const cacheMap=new Map();let cacheFail=false;
globalThis.location={href:'https://test.invalid/dictation/'};globalThis.caches={open:async()=>({match:async k=>cacheMap.get(k)?.clone(),put:async(k,v)=>{if(cacheFail)throw Error('quota');cacheMap.set(k,v.clone());},keys:async()=>[...cacheMap.keys()],delete:async k=>cacheMap.delete(k)})};
let loaded=0,generated=0,released=0;
class FakeWorker{postMessage(m){queueMicrotask(()=>{if(m.type==='load'){loaded++;this.onmessage({data:{id:m.id,result:{backend:m.backend,voices:[pref.voice]}}});}else{generated++;this.onmessage({data:{id:m.id,result:{pcm:new Float32Array([.02,-.03,.01]),sampleRate:24000}}});}});}terminate(){released++;}}
let c=createAIClient({workerFactory:()=>new FakeWorker()});
await c.generate('苹果',pref,{requireCache:true});await c.generate('崎岖',pref,{requireCache:true});c.release();assert.equal(loaded,1);assert.equal(generated,2);assert.equal(released,1);
// Simulate page termination: a fresh client still reads completed phrases without starting a model.
c=createAIClient({workerFactory:()=>new FakeWorker()});assert.equal((await c.generate('苹果',pref,{requireCache:true})).cached,true);assert.equal((await c.getCached('崎岖',pref)).cached,true);assert.equal(loaded,1);assert.equal(generated,2);
await c.generate('葡萄',pref,{requireCache:true});assert.equal(loaded,2);assert.equal(generated,3);c.release();
cacheFail=true;await assert.rejects(c.generate('无法保存',pref,{requireCache:true}),/缓存无法写入/);c.release();assert.equal(await c.getCached('无法保存',pref),null);
const app=fs.readFileSync('app.js','utf8');const prepare=app.slice(app.indexOf('async function prepareAISession'),app.indexOf('function recoveryPanel'));
assert.ok(prepare.indexOf('job.client.release();await new Promise')<prepare.indexOf('s.aiClips.set'));
assert.ok(prepare.includes('requireCache:true'));assert.ok(prepare.includes('fresh>=MODEL_BATCH'));assert.ok(app.includes("if(recovery)tab='practice'"));assert.ok(app.includes('case \'ai-resume-round\''));
console.log('PASS: exact round/order restoration, persistent cache reused by fresh worker client, cache-write failure, staged decode, retry wiring (mock PCM, no real inference).');
