# 听写小助手 V0.6.3 · 双模型中文 AI 语音验证版

## 继承与更新

基于 iPhone 已成功加载并生成试听的 V0.6.2 源码。不再使用 AISHELL-3；其短词发音质量不适合听写。新增两种单音色模型，仍在同一个 PWA 内完成操作，不需要快捷指令、电脑语音服务器或云端合成账号。

| 模型 | 首次联网资源估算 | 实现 |
| --- | --- | --- |
| Matcha-TTS Baker | 约158 MB | 已发布的完整 WASM 包，声学模型 + Vocos 声码器 |
| Piper 小雅 INT8 | 约78 MB | 复用已发布的约57 MB 通用 Sherpa-ONNX 运行包（内含未启用的英文模型资源），另装载约21 MB 小雅模型、词典及规则 |

上述为远程仓库文件大小估算，不是内存峰值或每次下载量。Piper 使用 INT8 版本，可能与之前试听的 FP32 音频略有区别。两者均预期输出 22050 Hz，发音人编号 0；不虚构其他音色。

## 更新和使用

1. 先在旧版设置中导出词库备份；解压本 ZIP，将根目录所有文件覆盖上传到原 GitHub Pages 仓库，保持原地址。检查显示 v0.6.3；若尚未更新，使用原有更新检测并刷新。不要清除 Safari 网站数据。
2. 进入首页的「AI 双模型语音诊断（可选）」，先选 Piper 小雅或 Matcha Baker（默认 Matcha）；首次建议先验证资源较少的小雅。可先运行资源连接检测，再加载模型。模型下载需要网络；建议 Wi-Fi 和亮屏。
3. 以 1.00× 试听单独的「崎岖」「勉强」「模样」，以及「震耳欲聋」。不要只测试一整句；逐个词语生成，以验证真实听写发音。生成后点击播放试听。模型切换会释放旧 Worker。
4. 两个模型分别测试，确认其中一个发音合适后返回正式听写页面，检查已保存的模型和音色；选择2—3个词、每词2遍、重复间隔1秒、书写时间5秒。先准备全部音频，再点击开始。验收 OP → 开始语音 → 词语 → EP → 完成语音。
5. 如果某个模型失败，不会静默切换到另一个模型。可使用另一个模型，或继续使用原系统语音。诊断页复制完整日志即可定位。

## 实现边界

- 沿用 V0.6.2 的下载 JS 正文、本机 Blob 执行的 Worker 加载机制；两个模型分别使用固定提交版本的运行包。
- 小雅没有找到可核实的专用 WASM 整包，使用同版本 Sherpa-ONNX 通用包的虚拟文件系统安装6个中文资源；这是新增接入路径，真实浏览器的虚拟文件系统及 INT8 模型兼容性尚未验证。
- 每次只运行一个所选模型；切换后终止旧 Worker；正式听写在完成语音缓存写入后释放模型，再解码音乐、语音。保留断点恢复与缓存；不同模型/版本、音色、语速、文本不共享音频缓存键。
- 旧 AISHELL-3 的选择迁移至 Matcha；旧模型未完成的听写恢复任务会取消，但原词库、组合、拼音标记、原有设置不变。旧语音缓存不会被新模型复用；旧网站数据不主动清除。
- 保留顺序/随机、重复1—5遍、重复间隔、书写时间、OP/EP、播放控制；纯英文仍走原系统语音。AI 验证阶段每轮最多20词、单词最多60字符。
- 不保证模型资源永久驻留缓存，Safari 可回收；离线合成、真实音质、耗时、峰值内存均待 iPhone 验证。模型不含在更新 ZIP 内，需首次联网加载。

## 诊断

`script-fetch`：JS 正文下载；`script-exec`：执行运行库；`model`：运行库、数据或模型初始化；`model-files`：小雅额外文件装载；`generate`：本机合成。HEAD 检测只能证明响应头可达。小雅如果报虚拟文件系统错误，说明通用包无法装载额外文件，需要专用构建，而不是重复下载模型。

## 来源与使用限制

- Matcha 官方配置：https://huggingface.co/spaces/jiangzhuo9357/sherpa-onnx-tts-demos/blob/main/matcha.html
- Matcha 运行包：https://huggingface.co/datasets/jiangzhuo9357/sherpa-onnx-tts-models/tree/main/wasm-matcha-zh-baker
- 通用运行包：https://huggingface.co/datasets/jiangzhuo9357/sherpa-onnx-tts-models/tree/main/wasm-icefall-en-ljspeech-low
- 小雅 INT8：https://huggingface.co/csukuangfj2/vits-piper-zh_CN-xiao_ya-medium-int8/tree/d1c02fea998804844ae8e7d9ecc43cbfbd9a0b83
- 小雅模型配置：https://k2-fsa.github.io/sherpa/onnx/tts/all/Chinese/vits-piper-zh_CN-xiao_ya-medium.html
- 本版仅面向家庭个人非商业学习；Matcha 数据集有非商业限制，正式商业发布前必须核对模型及训练数据许可。未重新分发模型权重。

## 测试结果

运行以下测试均通过（Node.js，模拟模型返回）：tests.mjs、playback-tests.mjs、voice-lab-tests.mjs、ai-tests.mjs、recovery-tests.mjs、native-tests.mjs、model-worker-tests.mjs；全部 JS 语法检查通过。未完成真实模型推理、音频试听及 iPhone 端到端测试。本次不能宣称两个模型已在 iPhone 实际可用。
