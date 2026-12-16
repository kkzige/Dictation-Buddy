import {MODES,VOICES,DEFAULT_MODEL,audioKey,stageTimeout} from './voice-lab-core.js?v=0.6.3';
export const PREF_KEY='dictation-ai-preferences-v1', JOB_KEY='dictation-ai-job-v1';
const CACHE='dictation-multi-pcm-v063';
export function readPreferences(store=globalThis.localStorage){
 let p={};try{p=JSON.parse(store.getItem(PREF_KEY)||'{}')||{};}catch{}
 return {engine:p.engine==='system'?'system':'ai',backend:Object.hasOwn(MODES,p.backend)?p.backend:DEFAULT_MODEL,voice:VOICES.includes(p.voice)?p.voice:'0',speed:Number.isFinite(p.speed)?Math.max(.65,Math.min(1.15,p.speed)):.85};
}
export function writePreferences(p,store=globalThis.localStorage){try{store.setItem(PREF_KEY,JSON.stringify(p));return true;}catch{return false;}}
export function readInterrupted(store=globalThis.localStorage){try{return JSON.parse(store.getItem(JOB_KEY)||'null');}catch{return null;}}
export function markJob(p,stage,store=globalThis.localStorage){try{store.setItem(JOB_KEY,JSON.stringify({backend:p.backend,voice:p.voice,stage,at:new Date().toISOString()}));}catch{}}
export function clearJob(store=globalThis.localStorage){try{store.removeItem(JOB_KEY);}catch{}}
export function validPcm(x){return x?.pcm instanceof Float32Array&&x.pcm.length>0&&Number.isFinite(x.sampleRate)&&x.sampleRate>=8000&&x.sampleRate<=96000&&x.pcm.some(v=>Math.abs(v)>1e-5)&&!x.pcm.some(v=>!Number.isFinite(v));}
export function phraseList(steps){return [...new Set(steps.filter(s=>s.type==='say'&&s.lang==='zh-CN').map(s=>s.text))];}
export function finalWritingGap(steps,settings){const i=steps.findIndex(s=>s.phase==='outro'&&s.type==='wait');if(i>=0)steps[i]={...steps[i],duration:Math.round(settings.wordGap*1000)};return steps;}
async function cacheAddress(key){const d=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key));return new URL('./voice-lab-cache/'+Array.from(new Uint8Array(d),b=>b.toString(16).padStart(2,'0')).join(''),location.href).href;}
export function createAIClient({onProgress=()=>{},workerFactory=()=>new Worker('./voice-lab-worker.js?v=0.6.3',{type:'classic'})}={}){
 let worker=null,pending=null,sequence=0,ready=null,epoch=0;
 function release(reason='已释放模型'){epoch++;const p=pending;pending=null;if(p){clearTimeout(p.timer);clearTimeout(p.hard);p.reject(Error(reason));}worker?.terminate();worker=null;ready=null;}
 function request(type,payload){if(pending)throw Error('已有任务运行');if(!worker){worker=workerFactory();worker.onmessage=({data:m})=>{const p=pending;if(!p||p.id!==m.id)return;if(m.progress){p.arm(m.stage,m.progress);onProgress(m.progress,m.percent,m.stage);return;}pending=null;clearTimeout(p.timer);clearTimeout(p.hard);m.error?p.reject(Error(m.error)):p.resolve(m.result);};worker.onerror=e=>release('Worker 异常：'+(e.message||'运行中断'));worker.onmessageerror=()=>release('Worker 返回数据异常');}
 return new Promise((resolve,reject)=>{const p={id:++sequence,resolve,reject,stage:'worker',last:'等待 Worker',arm(stage,msg){this.stage=stage||this.stage;this.last=msg||this.last;clearTimeout(this.timer);const ms=stageTimeout(this.stage,type);this.timer=setTimeout(()=>release('超时：'+this.last),ms);}};pending=p;p.arm();p.hard=setTimeout(()=>release('超过总时限：'+p.last),type==='load'?900000:180000);try{worker.postMessage({id:p.id,type,...payload});}catch(e){release(e.message);}});}
 async function load(p){if(ready===p.backend&&worker)return;if(worker)release();const r=await request('load',{backend:p.backend});if(!r.voices?.includes(p.voice)||r.backend!==p.backend){release();throw Error('模型或音色与所选配置不一致');}ready=r.backend;}
 async function getCached(text,p){
  try{const c=await caches.open(CACHE),url=await cacheAddress(audioKey(text,p.voice,p.speed,p.backend)),r=await c.match(url);if(!r)return null;const x={pcm:new Float32Array(await r.arrayBuffer()),sampleRate:Number(r.headers.get('x-sample-rate'))};return validPcm(x)?{...x,cached:true}:null;}catch{return null;}
 }
 async function generate(text,p,{requireCache=false}={}){
  if(worker&&ready!==p.backend)release();const startEpoch=epoch;const assertActive=()=>{if(startEpoch!==epoch)throw Error('任务已取消');};
  const hit=await getCached(text,p);assertActive();if(hit)return hit;
  await load(p);assertActive();const x=await request('generate',{text,voice:p.voice,speed:p.speed});assertActive();if(!validPcm(x))throw Error('模型输出无效或静音');
  try{const c=await caches.open(CACHE),url=await cacheAddress(audioKey(text,p.voice,p.speed,p.backend));await c.put(url,new Response(x.pcm.buffer,{headers:{'x-sample-rate':String(x.sampleRate),'content-type':'application/octet-stream'}}));if(requireCache&&!(await c.match(url)))throw Error('缓存写入未确认');
   // Do not evict current-round phrases while preparing a resumable job.
   if(!requireCache){const keys=await c.keys();for(const k of keys.slice(0,Math.max(0,keys.length-400)))await c.delete(k);}
  }catch(e){if(requireCache)throw Error('本机语音缓存无法写入：'+e.message+'。未开始听写，请检查网站存储空间或改用系统语音。');}
  assertActive();return {...x,cached:false};
 }

 return {generate,getCached,release};
}
