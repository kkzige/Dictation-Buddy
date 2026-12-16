/** System speech bridge: unlock on tap, detect start and end separately, no silent skipping. */
export function createSpeechEngine(synth, Utterance, {startMs=2600, retryMs=140, clock=globalThis}={}){
  let active=null, prime=null;
  function cancel(){
    if(active)active.stop();
    if(prime){prime.onend=prime.onerror=null;prime=null;}
    try{synth.cancel();}catch{}
  }
  function warm(lang='zh-CN'){
    if(active||prime)return;
    try{
      if(synth.paused)synth.resume();
      const u=new Utterance('准备');u.lang=lang;u.volume=0;prime=u;
      u.onend=u.onerror=()=>{if(prime===u)prime=null;};
      synth.speak(u); // directly inside the actual user click
    }catch{prime=null;}
  }
  function play(text, opts, onEnd, onError){
    if(active)active.stop();
    let stopped=false, attempt=0, timer=0, delay=0, utterance=null, started=false;
    function clear(){clock.clearTimeout(timer);clock.clearTimeout(delay);if(utterance)utterance.onstart=utterance.onend=utterance.onerror=null;}
    const handle={stop(){if(stopped)return;stopped=true;clear();if(active===handle)active=null;try{synth.cancel()}catch{}}};
    active=handle;
    function finish(ok,error){if(stopped)return;stopped=true;clear();if(active===handle)active=null;if(!ok){try{synth.cancel()}catch{}};ok?onEnd():onError(error);}
    function retryOrFail(error){
      if(stopped)return;
      if(!started && attempt<2){clear();try{synth.cancel()}catch{};delay=clock.setTimeout(run,retryMs);}
      else finish(false,error);
    }
    function run(){
      if(stopped)return;attempt++;started=false;
      try{
        // Do not leave a silent warm-up blocking the real phrase.
        if(prime){prime.onend=prime.onerror=null;prime=null;synth.cancel();}
        if(synth.paused)synth.resume();
        const u=new Utterance(text);utterance=u;Object.assign(u,opts);
        u.onstart=()=>{if(stopped||utterance!==u)return;started=true;clock.clearTimeout(timer);timer=clock.setTimeout(()=>finish(false,new Error('语音未返回结束信号，请继续重读本段')),Math.max(4500,Math.min(45000,2200+Array.from(text).length*850/Math.max(.55,opts.rate||1))));};
        u.onend=()=>{if(!stopped&&utterance===u)finish(true);};
        u.onerror=e=>{if(!stopped&&utterance===u)retryOrFail(new Error('系统语音：'+(e.error||'播放失败')));};
        timer=clock.setTimeout(()=>retryOrFail(new Error('系统语音未能启动')),startMs);
        synth.speak(u);
      }catch(e){retryOrFail(e);}
    }
    run();return handle;
  }
  return {warm,play,cancel};
}
