import assert from 'node:assert/strict';
import {buildNativeTask,shortcutUrl} from './native-task.js';
import {DEFAULT_SETTINGS} from './core.js';
const words=[{text:'崎岖',lang:'zh-CN',marks:[1]},{text:'look after',lang:'en-US',marks:[]},{text:'震耳欲聋',lang:'zh-CN',marks:[]}];
const s={...DEFAULT_SETTINGS,order:'sequential',repetitions:4,repeatGap:3,wordGap:5};
const t=buildNativeTask(words,s);assert.equal(t.wordCount,3);assert.equal(t.steps.filter(x=>x.text==='崎岖').length,4);assert.deepEqual(t.steps.filter(x=>x.text==='崎岖').map(x=>x.wait),[3,3,3,.55]);assert.equal(t.steps.find(x=>x.text.includes('拼音')).wait,5);assert.deepEqual(t.steps.filter(x=>x.text==='look after').map(x=>x.wait),[3,3,3,5]);assert.equal(t.steps.at(-2).wait,5);assert.equal(t.steps.at(-1).wait,0);assert.equal(t.steps.find(x=>x.text==='look after').lang,'en-US');
const r=buildNativeTask(words,{...s,order:'random',introCue:false,outroCue:false,repetitions:1},()=>0);assert.deepEqual(r.steps.filter(x=>!x.text.includes('拼音')).map(x=>x.text),['look after','震耳欲聋','崎岖']);assert.equal(r.steps.at(-1).wait,5);assert.equal(new URL(shortcutUrl()).searchParams.get('name'),'听写小助手播报');assert.throws(()=>buildNativeTask([],s));console.log('PASS: native task ordering, repetition, delays, final writing time, pinyin, English, URL');
