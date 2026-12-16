import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import {HUB,VOICES} from './voice-lab-core.js';
const sent=[],imports=[],gets=[],blobs=new Map(),revoked=[];let config,generateArgs,silent=false,abort=false,failGet=false,badBody=false,failExec=false,blobSeq=0;
const scripts=['sherpa-onnx-wasm-main-tts.js','sherpa-onnx-tts.js'];
const sandbox={Float32Array,Number,Array,String,Error,Promise,console,TextDecoder,Blob,
 URL:{createObjectURL(b){const u='blob:test-'+(++blobSeq);blobs.set(u,b);return u;},revokeObjectURL(u){revoked.push(u);blobs.delete(u);}},
 fetch:async(url,opts)=>{gets.push(url);assert.equal(opts.mode,'cors');if(failGet)throw Error('mock network failure');return new Response(badBody?'<!doctype html><html>error</html>':'var mockRuntime = true;',{headers:{'content-type':'text/javascript'}});},self:{postMessage(m){sent.push(m);}}};
const context=vm.createContext(sandbox);
sandbox.importScripts=(...urls)=>{imports.push(...urls);assert.equal(urls.length,1);assert.ok(blobs.has(urls[0]));if(failExec)throw Error('mock script execution failure');assert.equal(typeof sandbox.Module.locateFile,'function');assert.equal(sandbox.Module.locateFile('sherpa-onnx-wasm-main-tts.data'),HUB+'sherpa-onnx-wasm-main-tts.data');sandbox.createOfflineTts=(Module,c)=>{config=c;return {numSpeakers:174,sampleRate:8000,generate(args){generateArgs=args;return {samples:new Float32Array(silent?[0,0]:[.1,-.2,.1]),sampleRate:8000}}}};if(imports.length%2===0){if(abort)sandbox.Module.onAbort('mock error');else sandbox.Module.onRuntimeInitialized();}};
vm.runInContext(fs.readFileSync('voice-lab-worker.js','utf8'),context);
await sandbox.self.onmessage({data:{id:1,type:'load',backend:'aishell3'}});
assert.deepEqual(Array.from(sent.at(-1).result.voices),VOICES);assert.equal(config.offlineTtsModelConfig.numThreads,1);assert.equal(config.offlineTtsModelConfig.offlineTtsVitsModelConfig.model,'./model.onnx');assert.equal(imports.length,2);assert.deepEqual(gets,scripts.map(f=>HUB+f));assert.equal(revoked.length,2);assert.ok(sent.some(m=>m.stage==='script-fetch'));assert.ok(sent.some(m=>m.stage==='script-exec'));
await sandbox.self.onmessage({data:{id:2,type:'generate',text:'崎岖',voice:'33',speed:.85}});assert.equal(generateArgs.sid,33);assert.equal(generateArgs.text,'崎岖');assert.equal(generateArgs.speed,.85);assert.equal(sent.at(-1).result.sampleRate,8000);
silent=true;await sandbox.self.onmessage({data:{id:3,type:'generate',text:'崎岖',voice:'33',speed:.85}});assert.match(sent.at(-1).error,/静音/);
await sandbox.self.onmessage({data:{id:4,type:'generate',text:'崎岖',voice:'174',speed:.85}});assert.match(sent.at(-1).error,/无效/);
await sandbox.self.onmessage({data:{id:5,type:'load',backend:'webgpu'}});assert.match(sent.at(-1).error,/无效模型/);
// New VM for failed network/script cases (no already-loaded TTS).
for(const [kind,pattern] of [['fetch',/script-fetch.*GET 失败/],['body',/script-fetch.*不是 JavaScript/],['exec',/script-exec.*本机脚本执行失败/]]){
 const messages=[];const sb={...sandbox,self:{postMessage(m){messages.push(m);}}};failGet=kind==='fetch';badBody=kind==='body';failExec=kind==='exec';const ctx=vm.createContext(sb);vm.runInContext(fs.readFileSync('voice-lab-worker.js','utf8'),ctx);await sb.self.onmessage({data:{id:10,type:'load',backend:'aishell3'}});assert.match(messages.at(-1).error,pattern);
}
console.log('PASS: mocked upstream worker API, asset paths, single CPU thread, real speaker ID mapping, PCM validation and old-model rejection. No real model was loaded.');
