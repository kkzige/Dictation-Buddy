export const CHECKPOINT_KEY='dictation-ai-round-v1';
export function readRound(store=globalThis.localStorage){try{const r=JSON.parse(store.getItem(CHECKPOINT_KEY)||'null');return r?.schema===1&&Array.isArray(r.words)&&r.words.length>0&&r.words.length<=100&&Array.isArray(r.steps)&&r.steps.length>0&&r.pref?.engine==='ai'?r:null;}catch{return null;}}
export function writeRound(r,store=globalThis.localStorage){try{store.setItem(CHECKPOINT_KEY,JSON.stringify({...r,schema:1,updated:new Date().toISOString()}));return true;}catch{return false;}}
export function clearRound(store=globalThis.localStorage){try{store.removeItem(CHECKPOINT_KEY);}catch{}}
export function snapshotRound(s,stage,index=0){return {schema:1,words:s.words,steps:s.steps,pref:s.aiPref,sourceName:s.sourceName,source:s.sourceChoice||null,revealed:s.revealed,stage,index,total:s.prepTotal};}
export const MODEL_BATCH=24;
