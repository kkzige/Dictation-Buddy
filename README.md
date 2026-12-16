# 听写小助手 V0.4.0 — 独立中文 AI 语音验证版

## 本版定位

在原 V0.3.9 基础上新增 `voice-lab.html`，首页顶部可进入「AI 中文语音实验室」。原有听写播放器、手动录入、词库、组合、数据键、OCR 功能不改业务逻辑。旧程序仍使用其原有系统语音/录音包。实验页仅只读访问原有中文词库和组合，不写入词库数据。

这是技术验证候选，不是已经完成真实模型推理验收的正式版。六个音色是上游真实编号，不是系统音色别名，也不是已经人工筛选的最佳声音。

## 更新方式

1. 原工具设置页导出词库 JSON 备份。
2. 解压本 ZIP，将解压后的网页程序和 `assets` 目录覆盖上传到原 GitHub Pages 仓库根目录。务必包含 `voice-lab.html`、`voice-lab.js`、`voice-lab-core.js`、`voice-lab-worker.js`、`voice-lab.css`、`sw.js` 和 `version.json`。保留文件夹结构。`voice-tools` 是可选的电脑工具，`.mjs` 是测试文件；均不影响网页运行。
3. 等 Pages 部署完毕，从原网址的设置检查更新。确认首页 v0.4.0；点击顶部「AI 中文语音实验室」。也可在原网页目录的网址后加 `voice-lab.html` 直接进入。
4. 无须删除主屏幕 App，不要清除 Safari 网站数据。

## 推荐测试顺序（iPhone Safari）

- 建议连接 Wi-Fi、保持亮屏、前台。默认 WebGPU（若不可见自动选 WASM），首次需获取运行库、模型和音色资源，模型可能数百 MB；WASM 使用 FP32 模型，单模型约 339 MB。若 WebGPU 加载失败，释放模型后改用 WASM；若设备内存不足，停止实验，继续使用旧听写页。
- 点击「加载 AI 模型」，查看进度和错误。出现模型就绪后选择女声 zf_001，输入「崎岖」，点击「生成试听音频」，生成后点击「播放试听」。不要一次测试大量词语。
- 更换女声 zf_002、zf_003、zf_004 或男声 zm_009、zm_010，分别生成同一个词比较。语速初始 0.85，可从 0.65 调到 1.15。
- 试一组两个词（可读取原词库的拼音标记），每词 2 遍，重复间隔 1 秒，书写 5 秒。点击「准备本轮全部音频」，待全部语音及 OP/EP 已解码才会开放「开始听写」。开始后不再调用模型，不使用系统语音：OP 完整播放 → 开始语音 → 词语/拼音提示 → 留足最后书写时间 → EP 完整播放 → 结束语音。暂停、继续、停止可测；停止后可重新开始。
- 缓存按模型、运行方式、真实音色、语速及词语区分，重复词只生成一次。已生成 PCM 尝试存入独立 Cache Storage（最多100条）；同一设置和词语有望离线重用，浏览器可能回收缓存。首次下载及运行库/模型跨重启离线可用性尚未验收。不能保证离线新增词语。实验页只允许1–20个中文词，每词最多60字符。英语及混合组合继续用原听写页。
- 失败时复制诊断日志（不包含原词库内容），记录手机型号、iOS 版本、所选 WebGPU/WASM、显示的失败阶段。没有偷偷切回系统音色。可取消任务和释放模型，不会删词库。

## 资源与技术说明

运行库：@uzen/kokoro-js 1.2.4（Apache-2.0），从 esm.sh 动态导入；模型 onnx-community/Kokoro-82M-v1.1-zh-ONNX（Apache-2.0），从 Hugging Face 获取，voicePath 指向其 voices 目录。独立 Worker 中调用 `KokoroTTS.from_pretrained` 和 `generate`，生成 Float32 PCM。模型未打包，不需要账号、密钥或服务器；第三方资源下载需要网络可达。词语不作为网络 TTS 请求发送。CDN 与模型加载联调尚未验证；部署在公开仓库前请确认 OP/EP 音乐具备你所需的发布权利。

- https://github.com/uzen-zone/kokoro-js
- https://www.npmjs.com/package/@uzen/kokoro-js
- https://huggingface.co/onnx-community/Kokoro-82M-v1.1-zh-ONNX
- https://k2-fsa.github.io/sherpa/onnx/tts/all/Chinese-English/kokoro-multi-lang-v1_1.html

## 验证结果

通过：旧版业务和模拟播放事件测试；新页面 JavaScript 语法检查；新计划构建、六个真实音色编号、间隔和音乐次序、缺失音频拒绝、最终书写等待及缓存键隔离测试。实际浏览器自动化尝试被当前环境的浏览器访问策略阻断，真实模型下载也因当前环境网络不可用未完成；没有进行真实合成、音质评估或 iPhone 实机测试。正式整合的前提是实机成功加载、生成、试听、连续播报，且音色质量令人满意。

测试命令（可选，电脑 Node.js 22）：

```
node --experimental-default-type=module tests.mjs
node --experimental-default-type=module playback-tests.mjs
node --experimental-default-type=module voice-lab-tests.mjs
```

旧版详细操作参见 `README-V0.3.9.md`。
