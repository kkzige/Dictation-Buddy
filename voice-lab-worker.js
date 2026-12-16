/* Classic Worker, one model per lifetime. Text is synthesized locally. */
importScripts('./model-catalog.js?v=0.6.3');
const {models:MODELS,runtimeFiles:RUNTIME_FILES}=globalThis.DictationModelCatalog;
var Module;
// Download real JavaScript bytes, rather than depending on cross-origin importScripts redirects.
async function fetchScript(base,file,report){
 report('script-fetch',`GET ${file} · 下载脚本正文`);
 let response;try{response=await fetch(base+file,{mode:'cors',credentials:'omit',cache:'default'});}catch(e){throw Error(`${file} GET 失败：${e?.message||e}`);}
 if(!response.ok)throw Error(`${file} HTTP ${response.status}`);
 const type=response.headers.get('content-type')||'';
 if(/text\/html/i.test(type))throw Error(`${file} 返回 HTML 而不是 JavaScript`);
 let bytes;try{bytes=await response.arrayBuffer();}catch(e){throw Error(`${file} 正文读取失败：${e?.message||e}`);}
 if(!bytes.byteLength||bytes.byteLength>5*1024*1024)throw Error(`${file} 脚本大小异常：${bytes.byteLength} 字节`);
 const prefix=new TextDecoder().decode(bytes.slice(0,512)).trimStart();
 if(/^<(?:!doctype|html|head|body|\?xml)/i.test(prefix)||/^version https:\/\/git-lfs.github.com/i.test(prefix))throw Error(`${file} 返回网页或 LFS 指针，不是 JavaScript`);
 report('script-fetch',`${file} 正文已下载 · ${bytes.byteLength} 字节 · ${type||'未提供 MIME'}`);
 return URL.createObjectURL(new Blob([bytes],{type:'text/javascript'}));
}
function executeScript(url,file,report){
 report('script-exec',`执行本机脚本 ${file}`);
 try{importScripts(url);}catch(e){throw Error(`${file} 本机脚本执行失败：${e?.message||e}`);}
 report('script-exec',`${file} 执行完成`);
}
let tts=null,busy=false,loadedBackend=null;
async function installPiperFiles(model,report){
 const fs=Module.FS||(typeof FS!=='undefined'?FS:null);
 const create=typeof Module.FS_createDataFile==='function'?Module.FS_createDataFile.bind(Module):typeof fs?.createDataFile==='function'?fs.createDataFile.bind(fs):null;
 if(!create&&typeof fs?.writeFile!=='function')throw Error('运行库未暴露虚拟文件系统写入接口，无法装载小雅模型');
 for(const item of model.files){
  report('model-files',`下载小雅模型资源 ${item.name}`);
  const r=await fetch(item.url,{mode:'cors',credentials:'omit',cache:'default'});
  if(!r.ok)throw Error(`${item.name} HTTP ${r.status}`);
  if(/text\/html/i.test(r.headers.get('content-type')||''))throw Error(`${item.name} 返回网页`);
  const bytes=new Uint8Array(await r.arrayBuffer());
  const prefix=new TextDecoder().decode(bytes.subarray(0,128)).trimStart();
  if(!bytes.length||bytes.length>40*1024*1024||/^<(?:!doctype|html|head|body)/i.test(prefix)||/^version https:\/\/git-lfs.github.com/i.test(prefix))throw Error(`${item.name} 内容异常`);
  if(item.name.endsWith('.onnx')&&bytes.length<1000000)throw Error('小雅模型文件过小');
  if(create)create('/',item.path.slice(1),bytes,true,false,true);else fs.writeFile(item.path,bytes);
  report('model-files',`${item.name} 已装载 · ${bytes.length} 字节`);
 }
}
async function init(backend,report){
 const model=MODELS[backend];
 let resolveRuntime,rejectRuntime;
 const runtime=new Promise((resolve,reject)=>{resolveRuntime=resolve;rejectRuntime=reject;});
 // Catch early abort even if importScripts throws before the promise is awaited.
 runtime.catch(()=>{});
 Module={locateFile:path=>model.base+path,
  setStatus:text=>{if(text){const m=String(text).match(/\((\d+)\/(\d+)\)/);report('model',String(text),m?100*Number(m[1])/Number(m[2]):null);}},
  onRuntimeInitialized:()=>resolveRuntime(),onAbort:reason=>rejectRuntime(Error('WASM 初始化中断：'+reason)),
  print:msg=>{if(/error|fail|warning/i.test(String(msg)))report('model',String(msg).slice(0,300));},
  printErr:msg=>report('model',String(msg).slice(0,300))};
 const names=RUNTIME_FILES.slice(0,2);
 const urls=[];
 try{
  // Both scripts are downloaded before the large runtime starts, preserving execution order.
  for(const file of names)urls.push(await fetchScript(model.base,file,report));
  for(let i=0;i<names.length;i++)executeScript(urls[i],names[i],report);
  report('model','等待运行库就绪 · '+model.download);
  await runtime;
 }finally{for(const url of urls)URL.revokeObjectURL(url);}
 if(typeof createOfflineTts!=='function')throw Error('缺少 Sherpa-ONNX TTS API');
 if(backend==='piper')await installPiperFiles(model,report);
 report('model','初始化 '+model.label+' · 单线程 CPU');
 const modelConfig=backend==='matcha'?{offlineTtsMatchaModelConfig:{acousticModel:'./model-steps-3.onnx',vocoder:'./vocos-22khz-univ.onnx',lexicon:'./lexicon.txt',tokens:'./tokens.txt',dataDir:'',noiseScale:.667,lengthScale:1}}:{offlineTtsVitsModelConfig:{model:'/xiaoya-zh_CN-xiao_ya-medium.onnx',lexicon:'/xiaoya-lexicon.txt',tokens:'/xiaoya-tokens.txt',dataDir:'',dictDir:'',noiseScale:.667,noiseScaleW:.8,lengthScale:1}};
 tts=createOfflineTts(Module,{offlineTtsModelConfig:{...modelConfig,numThreads:1,debug:0,provider:'cpu'},ruleFsts:backend==='matcha'?'./date.fst,./phone.fst':'/xiaoya-phone.fst,/xiaoya-date.fst,/xiaoya-number.fst',ruleFars:'',maxNumSentences:1});
 if(Number(tts?.numSpeakers)!==1||Number(tts?.sampleRate)!==model.sampleRate)throw Error('模型音色或采样率与预期不符：'+tts?.numSpeakers+' / '+tts?.sampleRate);
 loadedBackend=backend;
 report('model',`模型已初始化：${model.label} · ${tts.sampleRate} Hz`);
}
self.onmessage=async({data:m})=>{
 if(busy){self.postMessage({id:m.id,error:'引擎正在工作'});return;}
 busy=true;let stage='worker';const report=(s,progress,percent)=>{stage=s;self.postMessage({id:m.id,stage:s,progress,percent});};
 try{
  if(m.type==='load'){
   if(!Object.hasOwn(MODELS,m.backend))throw Error('无效模型');
   if(tts&&loadedBackend!==m.backend)throw Error('切换模型必须先释放 Worker');
   if(!tts)await init(m.backend,report);
   self.postMessage({id:m.id,result:{backend:loadedBackend,voices:MODELS[loadedBackend].voices}});
  }else if(m.type==='generate'){
   if(!tts)throw Error('请先加载模型');const sid=Number(m.voice),speed=Number(m.speed),text=String(m.text||'').trim();
   if(!Number.isInteger(sid)||sid!==0||!text||text.length>100||!Number.isFinite(speed)||speed<.65||speed>1.15)throw Error('无效的合成参数');
   report('generate',`本机合成 · ${MODELS[loadedBackend].label}`);
   const result=tts.generate({text,sid,speed});
   const pcm=new Float32Array(result.samples),sampleRate=Number(result.sampleRate);
   if(!pcm.length||!Number.isFinite(sampleRate)||sampleRate<8000||!pcm.some(v=>Number.isFinite(v)&&Math.abs(v)>1e-5)||pcm.some(v=>!Number.isFinite(v)))throw Error('模型输出无效或静音');
   self.postMessage({id:m.id,result:{pcm,sampleRate}},[pcm.buffer]);
  }else throw Error('未知命令');
 }catch(e){self.postMessage({id:m.id,error:`[${stage}] ${e?.message||String(e)}`});}finally{busy=false;}
};
