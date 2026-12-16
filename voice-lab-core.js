import {arrangeWords, buildSessionSteps} from './core.js?v=0.6.2';
export const MODEL='vits-icefall-zh-aishell3';
export const REVISION='78c1763a49e3833a2e85d92261973816105fd2a7';
export const HUB=`https://huggingface.co/datasets/jiangzhuo9357/sherpa-onnx-tts-models/resolve/${REVISION}/wasm-icefall-zh-aishell3/`;
export const RESOURCE_FILES=['sherpa-onnx-wasm-main-tts.js','sherpa-onnx-tts.js','sherpa-onnx-wasm-main-tts.wasm','sherpa-onnx-wasm-main-tts.data'];
export const VOICES=Array.from({length:174},(_,i)=>String(i));
export const MODES={aishell3:{device:'wasm',file:'model.onnx'}};
export const stageTimeout=(stage,type)=>type==='generate'?120000:['import','script-fetch'].includes(stage)?90000:300000;
export const audioKey=(text,voice,speed,backend)=>JSON.stringify(['aishell3-v061',REVISION,MODEL,backend,voice,Number(speed),text]);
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
