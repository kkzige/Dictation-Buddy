import {arrangeWords, buildSessionSteps} from './core.js?v=0.6.3';
import './model-catalog.js?v=0.6.3';
export const {models:MODES,runtimeFiles:RESOURCE_FILES,defaultModel:DEFAULT_MODEL}=globalThis.DictationModelCatalog;
export const VOICES=['0'];
export const stageTimeout=(stage,type)=>type==='generate'?120000:['import','script-fetch'].includes(stage)?90000:300000;
export const audioKey=(text,voice,speed,backend)=>JSON.stringify(['dictation-multi-v063',MODES[backend]?.revision,backend,voice,Number(speed),text]);
export const resourceList=backend=>[...RESOURCE_FILES.map(name=>({name,url:MODES[backend].base+name})),...MODES[backend].files];
export function makePlan(words, settings){
  if(!words.length || words.length>20) throw Error('实验版每次请选择1—20个中文词语');
  if(words.some(w=>w.lang!=='zh-CN'||!w.text.trim()||w.text.length>60)) throw Error('实验版仅支持中文词库，每词最多60字符');
  const list=arrangeWords(words,settings);
  const steps=buildSessionSteps(list,settings);
  // Give the last word a full writing interval too, instead of the old 600 ms outro pause.
  const i=steps.findIndex(s=>s.phase==='outro'&&s.type==='wait');
  if(i>=0)steps[i]={...steps[i],duration:Math.round(settings.wordGap*1000)};
  return steps;
}
export function timeline(steps, durations){
  let time=0;
  return steps.map(s=>{const duration=s.type==='wait'?s.duration/1000:durations(s);if(!Number.isFinite(duration)||duration<0||(s.type!=='wait'&&duration===0))throw Error('音频尚未准备好');const row={...s,offset:time,seconds:duration};time+=duration;return row;});
}
