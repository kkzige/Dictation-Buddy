# 可选的本地语音包生成器（实验版）

它不需要百度、Cloudflare 或任何 TTS 服务账号。仅首次安装 Python 依赖及下载 Kokoro 模型需要联网。实际词语合成在 Windows CPU 本地执行。模型及依赖不随 ZIP 附带；当前开发环境无法联网下载模型，未执行真实合成，因此本工具属于待验证的实验功能，不是现成的高质量语音包。

1. 在手机听写页选择需要的词库/组合，点击「导出当前听写文本」。将 JSON 传到电脑（不要上传公开仓库）。
2. 如电脑没有 Python 3.12 64 位，先从 https://www.python.org/downloads/ 安装。双击 `Start-Voice-Pack.cmd`，首次会安装 sherpa-onnx/numpy。选择导出的 JSON、音色编号、输出文件夹。首次下载模型可能较大。如果下载失败，可手动在 https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/kokoro-multi-lang-v1_1.tar.bz2 下载，放入本文件夹重试。
3. 建议在官方样音页面先试听 3、4、5（女声）、58、59、60（男声），挑两三种。https://k2-fsa.github.io/sherpa/onnx/tts/all/Chinese-English/kokoro-multi-lang-v1_1.html 。音色编号不是质量评级。
4. 生成的 `voice-pack-kokoro-*.json` 传回 iPhone「文件」App，从听写页的「导入语音包」选择文件、试听。当前选定范围缺词时，需补齐录音包或切回系统语音。英语仍由系统语音处理。语音包是预先生成的完整词语录音，改变词库需重新生成对应录音；不会自动合成任意新词。
5. 语音包播放速度改变时音高也可能变化，建议先用自然速度测试。系统语音音高调节不适用于录音包。多音字和声调务必人工试听。

不要将 `voice-tools`、模型、私有词库或生成的个人录音包上传 GitHub Pages。公开发布前确认模型许可及音频内容的使用权限。本工具默认用于家庭个人使用。
