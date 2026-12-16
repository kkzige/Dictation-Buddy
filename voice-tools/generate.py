"""Optional local Windows tool. No cloud account. Requires Python 3.12+ and a downloaded Kokoro model."""
from pathlib import Path
import base64, io, json, wave, sys, tarfile, urllib.request, unicodedata
from tkinter import Tk, filedialog, simpledialog, messagebox
MODEL_URL='https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/kokoro-multi-lang-v1_1.tar.bz2'
ROOT=Path(__file__).resolve().parent
MODEL=ROOT/'kokoro-multi-lang-v1_1'
SPEAKERS={3:'zf_001',4:'zf_002',5:'zf_003',58:'zm_009',59:'zm_010',60:'zm_011'}

def get_model():
    if (MODEL/'model.onnx').is_file(): return MODEL
    archive=ROOT/'kokoro-multi-lang-v1_1.tar.bz2'
    if not archive.exists():
        if not messagebox.askyesno('首次下载','需要从官方 GitHub 下载 Kokoro 模型（数百 MB）。只下载模型，不上传词语。是否继续？'): raise RuntimeError('已取消下载')
        tmp=archive.with_suffix('.part')
        print('正在下载模型，请保持窗口打开：',MODEL_URL,flush=True)
        try:
            urllib.request.urlretrieve(MODEL_URL,tmp)
            tmp.replace(archive)
        except Exception:
            tmp.unlink(missing_ok=True)
            raise RuntimeError('下载失败。可在浏览器打开官方模型地址，保存压缩包到 voice-tools 文件夹后重试。\n'+MODEL_URL)
    with tarfile.open(archive,'r:bz2') as f:
        f.extractall(ROOT,filter='data')
    return MODEL

def wav_bytes(audio):
    import numpy as np
    data=np.asarray(audio.samples,dtype=np.float32)
    if not data.size or not np.isfinite(data).all(): raise ValueError('空音频或非法音频')
    samples=(np.clip(data,-1,1)*32767).astype('<i2')
    buf=io.BytesIO()
    with wave.open(buf,'wb') as out:
        out.setnchannels(1);out.setsampwidth(2);out.setframerate(audio.sample_rate);out.writeframes(samples.tobytes())
    return buf.getvalue()

def load_phrases(path):
    raw=json.loads(Path(path).read_text(encoding='utf-8-sig'))
    if raw.get('format')!='dictation-buddy-voice-text-v1' or not isinstance(raw.get('phrases'),list): raise ValueError('请选择听写工具导出的听写文本 JSON，不是词库备份。')
    phrases=list(dict.fromkeys(unicodedata.normalize('NFC',x).strip() for x in raw['phrases'] if isinstance(x,str) and x.strip()))
    if not phrases or len(phrases)>3000 or any(len(x)>150 for x in phrases):raise ValueError('文本范围不符合要求，请拆分导出。')
    return phrases

def main():
    root=Tk();root.withdraw()
    src=filedialog.askopenfilename(title='选择 dictation-voice-text.json',filetypes=[('JSON','*.json')]);
    if not src:return
    phrases=load_phrases(src)
    ids=simpledialog.askstring('选择发音人','输入音色编号（逗号分隔，建议先选2—3个试听）\n普通话女声：3、4、5；男声：58、59、60\n也可使用官方样音页上的其他中文编号 3—102。',initialvalue='3,4,58');
    if not ids:return
    sids=list(dict.fromkeys(int(i.strip()) for i in ids.replace('，',',').split(',')))
    if not sids or len(sids)>8 or any(not 3<=i<=102 for i in sids):raise ValueError('请选择3—102之间的中文音色，最多8种。')
    dest=filedialog.askdirectory(title='选择生成的语音包保存位置');
    if not dest:return
    import sherpa_onnx
    m=get_model(); model=sherpa_onnx.OfflineTtsKokoroModelConfig(model=str(m/'model.onnx'),voices=str(m/'voices.bin'),tokens=str(m/'tokens.txt'),data_dir=str(m/'espeak-ng-data'),lexicon=str(m/'lexicon-us-en.txt')+','+str(m/'lexicon-zh.txt'))
    config=sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(kokoro=model,num_threads=2,provider='cpu'))
    if not config.validate():raise RuntimeError('模型文件不完整或版本不兼容')
    tts=sherpa_onnx.OfflineTts(config)
    for sid in sids:
        clips=[]; total=0
        for idx,text in enumerate(phrases):
            print(f'音色 {sid} · {idx+1}/{len(phrases)}',flush=True)
            audio=tts.generate(text=text,sid=sid,speed=1.0)
            wav=wav_bytes(audio);total+=len(wav)
            if total>32*1024*1024:raise ValueError('单包超过32MB，请选择更小的听写范围。')
            clips.append({'text':text,'mime':'audio/wav','audio':base64.b64encode(wav).decode('ascii')})
        name=f'Kokoro 普通话 {SPEAKERS.get(sid,str(sid))}'
        target=Path(dest)/f'voice-pack-kokoro-{sid}.json'
        target.write_text(json.dumps({'format':'dictation-buddy-voice-pack-v1','name':name,'clips':clips},ensure_ascii=False),encoding='utf-8')
        print('已生成',target,flush=True)
    messagebox.showinfo('完成','已生成语音包。先试听检查读音，再通过听写小助手导入。')

if __name__=='__main__':
    try:main()
    except Exception as e:
        print(str(e),file=sys.stderr)
        try:messagebox.showerror('未完成',str(e))
        except Exception:pass
        sys.exit(1)
