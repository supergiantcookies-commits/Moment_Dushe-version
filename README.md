# 毒舌朋友圈

> **接手开发的 AI 助手请先读 [HANDOFF.md](HANDOFF.md)**。不要处理任何密钥。

上传一张朋友圈截图，AI 用犀利毒舌的口吻拆穿潜台词，给一个“XX指数”，可以换角度、点爱心、改文字、自动打码、存成四种风格的卡片。中文 / English / 日本語 三语。

- 网页版：https://supergiantcookies-commits.github.io/Moment_Dushe-version/
- 微信小程序：`roast-mp/`（uni-app，Vue 3），说明见 [roast-mp/README.md](roast-mp/README.md)
- 人格和提示词：[docs/roast-persona.md](docs/roast-persona.md)
- 视觉规范：[DESIGN.md](DESIGN.md)
- 后端：和原版 Moment 共用同一个阿里云函数中转（[proxy/aliyun-fc-index.mjs](proxy/aliyun-fc-index.mjs)），密钥只在阿里云环境变量里。

本仓库于 2026-12-19 从 [moment-prototype](https://github.com/supergiantcookies-commits/moment-prototype)（原版“只陪你看”）拆出来，保留了毒舌版的提交历史。推送到 `main` 后 GitHub Actions 自动发布网页。
