import assert from 'node:assert/strict';
import {readPreferences,writePreferences,markJob,readInterrupted,clearJob,createAIClient,validPcm,phraseList,finalWritingGap} from './ai-voice.js';
import {buildSessionSteps,normalizeDb} from './core.js';
import fs from 'node:fs';
const map=new Map();const store={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
assert.equal(readPreferences(store).backend,'webgpu');
const pref={engine:'ai',backend:'wasm-full',voice:'zf_003',speed:.9};assert.ok(writePreferences(pref,store));assert.deepEqual(readPreferences(store),pref);
markJob(pref,'generate',store);assert.equal(readInterrupted(store).backend,'wasm-full');assert.equal(readInterrupted(store).stage,'generate');clearJob(store);assert.equal(readInterrupted(store),null);
const db=normalizeDb({banks:[{id:'b',title:'test',items:[{id:'w',text:'崎岖',marks:[0]}]}],groups:[{id:'g',refs:[{bankId:'b',itemId:'w'}]}],settings:{wordGap:8}});
const steps=finalWritingGap(buildSessionSteps([{text:'崎岖',lang:'zh-CN',marks:[0]},{text:'apple',lang:'en-US',marks:[]}],db.settings),db.settings);
assert.deepEqual(phraseList(steps),['准备好了吗？现在开始听写。','崎岖','请写出第1个字的拼音。','本次听写已完成。辛苦了！']);
assert.equal(steps.find(x=>x.type==='wait'&&x.phase==='outro').duration,8000);
const pcm=new Float32Array([.02,.03,-.05]);assert.ok(validPcm({pcm,sampleRate:24000}));assert.ok(!validPcm({pcm:new Float32Array([0,0]),sampleRate:24000}));
let sent=[],stopped=0,fail=false;class FakeWorker{postMessage(m){sent.push(m);queueMicrotask(()=>{if(m.type==='load')this.onmessage({data:{id:m.id,result:{backend:m.backend,voices:['zf_003']}}});else if(fail)this.onmessage({data:{id:m.id,error:'模型输出无效或静音'}});else this.onmessage({data:{id:m.id,result:{pcm,sampleRate:24000}}});});}terminate(){stopped++;}}
const c=createAIClient({workerFactory:()=>new FakeWorker()});await c.generate('崎岖',pref);await c.generate('苹果',pref);assert.equal(sent.filter(x=>x.type==='load').length,1);assert.equal(sent[0].backend,'wasm-full');assert.equal(sent[1].voice,'zf_003');fail=true;await assert.rejects(c.generate('静音',pref),/静音/);assert.equal(sent.filter(x=>x.type==='load').length,1);c.release();assert.equal(stopped,1);
let slowWorker;const c2=createAIClient({workerFactory:()=>slowWorker={postMessage(){},terminate(){stopped++;}}});const pending=c2.generate('取消',pref);await new Promise(r=>setTimeout(r,0));c2.release('用户取消');await assert.rejects(pending,/取消/);
const app=fs.readFileSync('app.js','utf8');assert.ok(app.includes('function prepareAISession'));assert.ok(app.includes('s.aiMusic.set(step.kind'));assert.ok(app.includes('s.aiClips.set(phrases[i]'));assert.ok(app.includes('if(s.aiPref&&step.lang===\'zh-CN\')'));assert.ok(app.includes('data-action="ai-start-ready"'));assert.ok(app.includes('job.client.release();'));assert.ok(app.includes('未切换模型、未跳过任何词语'));
const lab=fs.readFileSync('voice-lab.js','utf8');assert.ok(!lab.includes("$('backend').value='wasm'"));assert.ok(lab.includes("$('backend').value=pref.backend"));
console.log('PASS: saved FP32 selection, interruption marker, mixed phrase plan, final writing gap, PCM validation, one model per job, explicit errors, cancellation, AI integration wiring (mock only).');
