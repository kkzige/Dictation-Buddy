import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import {MODES,resourceList} from './voice-lab-core.js';
const workerSrc=fs.readFileSync('voice-lab-worker.js','utf8'), catalogSrc=fs.readFileSync('model-catalog.js','utf8');
function makeHarness(mode,{fail='',silent=false}={}){
 const messages=[],gets=[],mounted=new Map(),blobs=new Map(),revoked=[];let context,config,args,exec=0,serial=0;
 const sb={Float32Array,Uint8Array,Number,Array,String,Error,Promise,console,TextDecoder,Blob,URL:{createObjectURL(b){const u='blob:test-'+(++serial);blobs.set(u,b);return u;},revokeObjectURL(u){revoked.push(u);blobs.delete(u);}},
 fetch:async(url,opts)=>{gets.push(url);assert.equal(opts.mode,'cors');if(fail==='fetch')throw Error('mock network failure');if(fail==='html')return new Response('<!doctype html><html>error</html>',{headers:{'content-type':'text/html'}});if(fail==='model'&&url.endsWith('.onnx'))return new Response('not found',{status:404});const isScript=url.endsWith('.js');return new Response(isScript?'var mockRuntime = true;':new Uint8Array(url.endsWith('.onnx')?1000001:100).fill(5),{headers:{'content-type':isScript?'text/javascript':'application/octet-stream'}});},self:{postMessage(m){messages.push(m);}}};
 context=vm.createContext(sb);
 sb.importScripts=(url)=>{if(url.startsWith('./model-catalog.js')){vm.runInContext(catalogSrc,context);return;}assert.ok(blobs.has(url));if(fail==='exec')throw Error('mock exec');exec++;assert.equal(sb.Module.locateFile('sherpa-onnx-wasm-main-tts.data'),MODES[mode].base+'sherpa-onnx-wasm-main-tts.data');if(fail!=='fs')sb.Module.FS_createDataFile=(parent,name,bytes)=>{assert.equal(parent,'/');mounted.set('/'+name,bytes.length);};sb.createOfflineTts=(Module,c)=>{config=c;return {numSpeakers:1,sampleRate:22050,generate(a){args=a;return {samples:new Float32Array(silent?[0,0]:[.1,-.2,.1]),sampleRate:22050}}}};if(exec===2)sb.Module.onRuntimeInitialized();};
 vm.runInContext(workerSrc,context);
 return {messages,gets,mounted,revoked,get config(){return config},get args(){return args},async call(type,extra={}){await sb.self.onmessage({data:{id:messages.length+1,type,...extra}});return messages.at(-1);}};
}
for(const mode of ['matcha','piper']){
 const h=makeHarness(mode);const result=await h.call('load',{backend:mode});assert.equal(result.result.backend,mode);assert.deepEqual(Array.from(result.result.voices),['0']);assert.equal(h.config.offlineTtsModelConfig.numThreads,1);assert.equal(h.config.offlineTtsModelConfig.provider,'cpu');assert.equal(h.revoked.length,2);assert.equal(h.gets.length,2+MODES[mode].files.length);
 if(mode==='matcha'){assert.equal(h.config.offlineTtsModelConfig.offlineTtsMatchaModelConfig.acousticModel,'./model-steps-3.onnx');assert.equal(h.config.offlineTtsModelConfig.offlineTtsMatchaModelConfig.vocoder,'./vocos-22khz-univ.onnx');assert.equal(h.mounted.size,0);}else{assert.equal(h.config.offlineTtsModelConfig.offlineTtsVitsModelConfig.model,'/xiaoya-zh_CN-xiao_ya-medium.onnx');assert.equal(h.mounted.size,6);for(const f of MODES.piper.files)assert.ok(h.mounted.has(f.path));assert.equal(resourceList(mode).length,10);}
 assert.equal((await h.call('generate',{text:'崎岖',voice:'0',speed:.85})).result.sampleRate,22050);assert.equal(h.args.sid,0);assert.equal(h.args.text,'崎岖');assert.equal(h.args.speed,.85);
 assert.match((await h.call('generate',{text:'崎岖',voice:'1',speed:.85})).error,/无效/);assert.match((await h.call('load',{backend:mode==='matcha'?'piper':'matcha'})).error,/释放 Worker/);assert.match((await h.call('load',{backend:'aishell3'})).error,/无效模型/);
}
for(const [mode,fail,pattern] of [['matcha','fetch',/script-fetch.*GET 失败/],['matcha','html',/script-fetch.*HTML/],['matcha','exec',/script-exec.*本机脚本执行失败/],['piper','fs',/虚拟文件系统/],['piper','model',/model-files.*404/]]){const h=makeHarness(mode,{fail});assert.match((await h.call('load',{backend:mode})).error,pattern);}
const silent=makeHarness('matcha',{silent:true});await silent.call('load',{backend:'matcha'});assert.match((await silent.call('generate',{text:'崎岖',voice:'0',speed:.85})).error,/静音/);
console.log('PASS: two model config paths, Piper file mounting, runtime script ordering, one model per worker, failure phases, PCM output validation (simulated runtime only).');
