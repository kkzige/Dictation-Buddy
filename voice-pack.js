/** A voice pack is a set of exact recorded phrases, not a system voice or a generative model. */
export const PACK_FORMAT='dictation-buddy-voice-pack-v1';
export function packKey(text){return String(text).normalize('NFC').trim();}
export function validatePack(raw){
  if(raw?.format!==PACK_FORMAT || typeof raw.name!=='string' || !raw.name.trim() || !Array.isArray(raw.clips) || !raw.clips.length || raw.clips.length>3000)throw new Error('不是有效的听写语音包（最多3000段）');
  const clips=new Map();let size=0;
  for(const row of raw.clips){
    if(typeof row?.text!=='string'||!row.text.trim()||row.text.length>300||typeof row.audio!=='string'||!['audio/wav','audio/mpeg'].includes(row.mime)||!row.audio.length||row.audio.length>3000000||!/^[A-Za-z0-9+/]+={0,2}$/.test(row.audio))throw new Error('语音包包含无效音频或文本');
    const key=packKey(row.text);if(clips.has(key))throw new Error('语音包包含重复文本：'+key);
    const bytes=Uint8Array.from(atob(row.audio),c=>c.charCodeAt(0));size+=bytes.length;if(size>32*1024*1024)throw new Error('解码后的语音包超过32MB');
    if(row.mime==='audio/wav'&&(String.fromCharCode(...bytes.slice(0,4))!=='RIFF'||String.fromCharCode(...bytes.slice(8,12))!=='WAVE'))throw new Error('WAV 格式错误：'+key);
    clips.set(key,{blob:new Blob([bytes],{type:row.mime}),name:key,source:'pack'});
  }
  return {id:globalThis.crypto?.randomUUID?.()||String(Date.now())+Math.random(),name:raw.name.trim().slice(0,80),clips};
}
export function requiredPhrases(steps){return [...new Set(steps.filter(s=>s.type==='say'&&s.lang==='zh-CN').map(s=>packKey(s.text)))];}
