/* Classic Worker for the browser-ready Sherpa-ONNX AISHELL3 package. No text is sent to a synthesis server. */
const BASE='https://huggingface.co/datasets/jiangzhuo9357/sherpa-onnx-tts-models/resolve/78c1763a49e3833a2e85d92261973816105fd2a7/wasm-icefall-zh-aishell3/';
var Module;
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
 report('import','正在加载固定版本 Sherpa-ONNX WASM 运行库');
 importScripts(BASE+'sherpa-onnx-wasm-main-tts.js',BASE+'sherpa-onnx-tts.js');
 report('model','等待 WASM 和模型数据就绪（包含词典及规则）');
 await runtime;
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
