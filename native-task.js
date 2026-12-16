import {arrangeWords,buildSteps,clamp} from './core.js';
export const NATIVE_SHORTCUT_NAME='听写小助手播报';
export function buildNativeTask(words,settings,random=Math.random){
  const ordered=arrangeWords(words,settings,random);
  if(!ordered.length)throw Error('没有可播报的词语');
  const steps=[];
  const add=(text,lang='zh-CN')=>steps.push({text,lang,wait:0});
  const wait=seconds=>{if(steps.length)steps.at(-1).wait=Math.round((steps.at(-1).wait+seconds)*100)/100;};
  if(settings.introCue!==false){add('准备好了吗？现在开始听写。');wait(1);}
  for(const step of buildSteps(ordered,settings)){
    if(step.type==='say')add(step.text,step.lang);
    else if(step.type==='wait')wait(step.duration/1000);
  }
  wait(clamp(settings.wordGap,1,30));
  if(settings.outroCue!==false)add('本次听写已完成。辛苦了！');
  return {format:'dictation-buddy-native-v1',wordCount:ordered.length,steps};
}
export function shortcutUrl(){return 'shortcuts://run-shortcut?name='+encodeURIComponent(NATIVE_SHORTCUT_NAME);}
