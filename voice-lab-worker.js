// Inference happens in this worker, not in a cloud synthesis API.
import {MODEL,VOICES} from './voice-lab-core.js';
const CDN='https://esm.sh/@uzen/kokoro-js@1.2.4?target=es2022';
let tts=null, backend=null, busy=false;
self.onmessage=async({data:m})=>{
  if(busy){self.postMessage({id:m.id,error:'引擎正在工作'});return;}
  busy=true;
  const progress=(message,p)=>self.postMessage({id:m.id,progress:message,percent:p});
  try{
    if(m.type==='load'){
      if(!['webgpu','wasm'].includes(m.backend))throw Error('无效运行模式');
      if(m.backend==='webgpu'&&!self.navigator.gpu)throw Error('当前浏览器没有开放 WebGPU，请切换 WASM');
      progress('正在连接语音运行库（esm.sh）');
      const {KokoroTTS,env}=await import(CDN);
      if(env)env.allowLocalModels=false;
      progress('正在下载并初始化 Kokoro 中文模型');
      tts=await KokoroTTS.from_pretrained(MODEL,{device:m.backend,dtype:m.backend==='webgpu'?'fp16':'fp32',voicePath:`https://huggingface.co/${MODEL}/resolve/main/voices`,progress_callback:p=>{
        const pct=Number.isFinite(p.progress)?p.progress:null;
        progress(`${p.status||'加载'} ${p.file||p.name||''}${pct===null?'':` ${pct.toFixed(0)}%`}`,pct);
      }});
      backend=m.backend;
      self.postMessage({id:m.id,result:{backend,voices:VOICES.filter(v=>Object.prototype.hasOwnProperty.call(tts.voices,v))}});
    }else if(m.type==='generate'){
      if(!tts)throw Error('请先加载模型');
      if(!VOICES.includes(m.voice))throw Error('无效音色');
      progress('正在本机合成语音');
      const raw=await tts.generate(m.text,{voice:m.voice,speed:m.speed});
      const pcm=new Float32Array(raw.audio),sampleRate=raw.sampling_rate;
      if(!pcm.length||!Number.isFinite(sampleRate)||sampleRate<8000||!pcm.some(v=>Number.isFinite(v)&&Math.abs(v)>0.00001)||pcm.some(v=>!Number.isFinite(v)))throw Error('模型输出无效或静音');
      self.postMessage({id:m.id,result:{pcm,sampleRate}},[pcm.buffer]);
    }else throw Error('未知命令');
  }catch(e){self.postMessage({id:m.id,error:e?.message||String(e)});}finally{busy=false;}
};
