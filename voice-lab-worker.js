/* Classic Worker for the browser-ready Sherpa-ONNX AISHELL3 package. No text is sent to a synthesis server. */
const BASE='https://huggingface.co/datasets/jiangzhuo9357/sherpa-onnx-tts-models/resolve/78c1763a49e3833a2e85d92261973816105fd2a7/wasm-icefall-zh-aishell3/';
var Module;
// Download real JavaScript bytes, rather than depending on cross-origin importScripts redirects.
async function fetchScript(file,report){
 report('script-fetch',`GET ${file} · 下载脚本正文`);
 let response;try{response=await fetch(BASE+file,{mode:'cors',credentials:'omit',cache:'default'});}catch(e){throw Error(`${file} GET 失败：${e?.message||e}`);}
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
let tts=null,busy=false;
async function init(report){
 let resolveRuntime,rejectRuntime;
 const runtime=new Promise((resolve,reject)=>{resolveRuntime=resolve;rejectRuntime=reject;});
 // Catch early abort even if importScripts throws before the promise is awaited.
 runtime.catch(()=>{});
 Module={locateFile:path=>BASE+path,
  setStatus:text=>{if(text){const m=String(text).match(/\((\d+)\/(\d+)\)/);report('model',String(text),m?100*Number(m[1])/Number(m[2]):null);}},
  onRuntimeInitialized:()=>resolveRuntime(),onAbort:reason=>rejectRuntime(Error('WASM 初始化中断：'+reason)),
  print:msg=>{if(/error|fail|warning/i.test(String(msg)))report('model',String(msg).slice(0,300));},
  printErr:msg=>report('model',String(msg).slice(0,300))};
 const names=['sherpa-onnx-wasm-main-tts.js','sherpa-onnx-tts.js'];
 const urls=[];
 try{
  // Both scripts are downloaded before the large runtime starts, preserving execution order.
  for(const file of names)urls.push(await fetchScript(file,report));
  for(let i=0;i<names.length;i++)executeScript(urls[i],names[i],report);
  report('model','等待 WASM（约11.9MB）和模型数据（约213.5MB）就绪');
  await runtime;
 }finally{for(const url of urls)URL.revokeObjectURL(url);}
 if(typeof createOfflineTts!=='function')throw Error('缺少 Sherpa-ONNX TTS API');
 report('model','开始初始化 AISHELL-3 单线程 CPU 模型');
 tts=createOfflineTts(Module,{offlineTtsModelConfig:{offlineTtsVitsModelConfig:{model:'./model.onnx',lexicon:'./lexicon.txt',tokens:'./tokens.txt',dataDir:'',dictDir:'',noiseScale:0.667,noiseScaleW:0.8,lengthScale:1},numThreads:1,debug:0,provider:'cpu'},ruleFsts:'./date.fst,./number.fst,./phone.fst,./new_heteronym.fst',ruleFars:'./rule.far',maxNumSentences:1});
 if(Number(tts?.numSpeakers)!==174||Number(tts?.sampleRate)<8000)throw Error('模型音色或采样率与预期不符');
 report('model',`模型已初始化：${tts.numSpeakers} 个音色 · ${tts.sampleRate} Hz`);
}
self.onmessage=async({data:m})=>{
 if(busy){self.postMessage({id:m.id,error:'引擎正在工作'});return;}
 busy=true;let stage='worker';const report=(s,progress,percent)=>{stage=s;self.postMessage({id:m.id,stage:s,progress,percent});};
 try{
  if(m.type==='load'){
   if(m.backend!=='aishell3')throw Error('无效模型，当前仅支持 AISHELL-3');
   if(!tts)await init(report);
   self.postMessage({id:m.id,result:{backend:'aishell3',voices:Array.from({length:174},(_,i)=>String(i))}});
  }else if(m.type==='generate'){
   if(!tts)throw Error('请先加载模型');const sid=Number(m.voice),speed=Number(m.speed),text=String(m.text||'').trim();
   if(!Number.isInteger(sid)||sid<0||sid>=174||!text||text.length>100||!Number.isFinite(speed)||speed<.65||speed>1.15)throw Error('无效的合成参数');
   report('generate',`本机合成 · 音色 ${sid}`);
   const result=tts.generate({text,sid,speed});
   const pcm=new Float32Array(result.samples),sampleRate=Number(result.sampleRate);
   if(!pcm.length||!Number.isFinite(sampleRate)||sampleRate<8000||!pcm.some(v=>Number.isFinite(v)&&Math.abs(v)>1e-5)||pcm.some(v=>!Number.isFinite(v)))throw Error('模型输出无效或静音');
   self.postMessage({id:m.id,result:{pcm,sampleRate}},[pcm.buffer]);
  }else throw Error('未知命令');
 }catch(e){self.postMessage({id:m.id,error:`[${stage}] ${e?.message||String(e)}`});}finally{busy=false;}
};
