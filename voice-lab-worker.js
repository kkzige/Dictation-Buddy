// The worker never sends dictation text to a remote synthesis service.
import {MODEL,VOICES,CDN,HUB,MODES} from './voice-lab-core.js?v=0.4.1';
let tts=null, busy=false;
self.onmessage=async({data:m})=>{
 if(busy){self.postMessage({id:m.id,error:'引擎正在工作'});return;}
 busy=true;let stage='worker';
 const report=(s,message,percent)=>{stage=s;self.postMessage({id:m.id,stage:s,progress:message,percent});};
 try{
  if(m.type==='load'){
   const mode=MODES[m.backend];if(!mode)throw Error('无效运行方式');
   report('worker',`Worker 已启动；${mode.device} / ${mode.dtype} / ${mode.file}`);
   if(mode.device==='webgpu'){
    report('gpu','正在检测 WebGPU adapter');
    if(!self.navigator.gpu)throw Error('Worker 未开放 WebGPU');
    const adapter=await self.navigator.gpu.requestAdapter();if(!adapter)throw Error('WebGPU adapter 不可用，请尝试 WASM');
    report('gpu','WebGPU adapter 已取得（尚未验证推理）');
   }
   report('import','正在导入 esm.sh 运行库及依赖');
   const {KokoroTTS,env}=await import(CDN);
   if(!KokoroTTS?.from_pretrained)throw Error('运行库缺少 KokoroTTS 接口');
   if(env){env.allowLocalModels=false;if(env.backends?.onnx?.wasm)env.backends.onnx.wasm.numThreads=1;}
   report('model',`运行库导入成功；开始下载或读取缓存 ${mode.file}`);
   tts=await KokoroTTS.from_pretrained(MODEL,{device:mode.device,dtype:mode.dtype,voicePath:`${HUB}/voices`,progress_callback:p=>{
    const pct=Number.isFinite(p.progress)?p.progress:null;
    const bytes=Number.isFinite(p.loaded)?` · ${(p.loaded/1e6).toFixed(1)} MB${p.total?'/'+(p.total/1e6).toFixed(1)+' MB':''}`:'';
    report('model',`${p.status||'加载'} ${p.file||p.name||''}${pct===null?'':` ${pct.toFixed(0)}%`}${bytes}`,pct);
   }});
   report('model','模型初始化返回，检查音色列表');
   const voices=VOICES.filter(v=>Object.prototype.hasOwnProperty.call(tts.voices||{},v));
   self.postMessage({id:m.id,result:{backend:m.backend,voices}});
  }else if(m.type==='generate'){
   if(!tts)throw Error('请先加载模型');if(!VOICES.includes(m.voice))throw Error('无效音色');
   report('generate',`正在读取音色 ${m.voice} 并本机合成`);
   const raw=await tts.generate(m.text,{voice:m.voice,speed:m.speed});
   const pcm=new Float32Array(raw.audio),sampleRate=raw.sampling_rate;
   if(!pcm.length||!Number.isFinite(sampleRate)||sampleRate<8000||!pcm.some(v=>Number.isFinite(v)&&Math.abs(v)>0.00001)||pcm.some(v=>!Number.isFinite(v)))throw Error('模型输出无效或静音');
   self.postMessage({id:m.id,result:{pcm,sampleRate}},[pcm.buffer]);
  }else throw Error('未知命令');
 }catch(e){self.postMessage({id:m.id,error:`[${stage}] ${e?.message||String(e)}`});}finally{busy=false;}
};
