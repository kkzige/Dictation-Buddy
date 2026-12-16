/* Shared catalog: classic worker and page modules use the same pinned asset URLs. */
(()=>{
 const rev='78c1763a49e3833a2e85d92261973816105fd2a7';
 const base=`https://huggingface.co/datasets/jiangzhuo9357/sherpa-onnx-tts-models/resolve/${rev}/`;
 const piperRev='d1c02fea998804844ae8e7d9ecc43cbfbd9a0b83';
 const piperBase=`https://huggingface.co/csukuangfj2/vits-piper-zh_CN-xiao_ya-medium-int8/resolve/${piperRev}/`;
 const runtimeFiles=['sherpa-onnx-wasm-main-tts.js','sherpa-onnx-tts.js','sherpa-onnx-wasm-main-tts.wasm','sherpa-onnx-wasm-main-tts.data'];
 const piperFiles=['zh_CN-xiao_ya-medium.onnx','lexicon.txt','tokens.txt','phone.fst','date.fst','number.fst'];
 const models={
  matcha:{label:'Matcha-TTS Baker · 女声',voiceLabel:'Baker 女声',device:'wasm',revision:rev,base:base+'wasm-matcha-zh-baker/',download:'约158 MB（完整运行包）',sampleRate:22050,voices:['0'],files:[]},
  piper:{label:'Piper 小雅 · INT8',voiceLabel:'小雅（单音色）',device:'wasm',revision:rev+'+'+piperRev,base:base+'wasm-icefall-en-ljspeech-low/',download:'约78 MB（通用运行包约57 MB + 小雅资源约21 MB）',sampleRate:22050,voices:['0'],files:piperFiles.map(name=>({name,url:piperBase+name,path:'/xiaoya-'+name}))}
 };
 globalThis.DictationModelCatalog={models,runtimeFiles,defaultModel:'matcha'};
})();
