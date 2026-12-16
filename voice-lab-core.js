import {arrangeWords, buildSessionSteps} from './core.js?v=0.4.1';
export const MODEL='onnx-community/Kokoro-82M-v1.1-zh-ONNX';
export const VOICES=['zf_001','zf_002','zf_003','zf_004','zm_009','zm_010'];
export const CDN='https://esm.sh/@uzen/kokoro-js@1.2.4?target=es2022';
export const HUB=`https://huggingface.co/${MODEL}/resolve/main`;
export const MODES={wasm:{device:'wasm',dtype:'q8',file:'model_quantized.onnx'},webgpu:{device:'webgpu',dtype:'fp32',file:'model.onnx'},'wasm-full':{device:'wasm',dtype:'fp32',file:'model.onnx'}};
export const stageTimeout=(stage,type)=>type==='generate'?120000:stage==='import'||stage==='gpu'?60000:300000;
export const audioKey=(text,voice,speed,backend)=>JSON.stringify(['kokoro-1.2.4-v041',MODEL,backend,voice,Number(speed),text]);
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
