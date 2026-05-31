# Hero Forge — AI Rap Battle

> L06 "60 分钟造原型" Hackathon Demo App

**Live**: https://hero-forge.liyuankui.workers.dev
**Auth Code**: `apex2026`

## 技术栈

- **Runtime**: Cloudflare Workers (Edge)
- **AI**: Workers AI (`@cf/meta/llama-3-8b-instruct` 文本, `@cf/black-forest-labs/flux-1-schnell` 图片)
- **前端**: 单文件 HTML + CSS + JS（内嵌在 Worker 中）
- **部署**: `npx wrangler deploy`

## 功能清单

| Feature | 说明 |
|---------|------|
| 多轮对战 | 最多 5 轮，歌词逐轮升级（fun → savage → FINAL BOSS） |
| 多语言歌词 | 中/英/日/法/西/韩 勾选，默认中英双语 |
| 渐进式歌词 | 每轮 8 行交替显示（A→B→A→B），rap 节奏感 |
| 用户互动 | 每轮可输入感受/点评，影响下一轮歌词+图片 |
| AI 图片 | 每轮并行生成 battle scene，升级视觉效果 |
| 评分系统 | Vote A/B 累计计分 |
| Arena 模式 | 4 个模型同时生成，对比能力差异 |
| 导出分享 | 一键导出独立 HTML（图片 base64 内嵌） |
| Behind the Mic | 查看 AI prompt + 原始回复，学习 AI 工作原理 |

## 文件结构

```
hero-forge/
├── index.js        # Worker 完整源码（含前端 HTML/CSS/JS）
├── wrangler.jsonc  # Cloudflare Worker 配置
└── README.md       # 本文件
```

## 本地开发

```bash
# 安装依赖
npm install -D wrangler

# 本地运行
npx wrangler dev

# 部署
npx wrangler deploy
```

## 成本

- **免费额度**: 10,000 Neurons/天
- **每轮 Battle**: ~23 Neurons（文本）+ ~43 Neurons（图片）
- **估算**: 免费额度支持 ~430 轮/天，足够 Hackathon 使用

## Tell Your Agent

- 这是 L06 Hackathon 的 AI Rap Battle Demo，单文件 Cloudflare Worker
- 源码 `index.js` 含完整前端（HTML/CSS/JS 内嵌）
- Harness 文档在 `~/Notebooks/workspace/hero-forge/`（VISION/SPEC/OPS）
- 部署前先看 SPEC.md 的 AI 盲区约束

## 文档索引

| 文档 | 回答什么 | 什么时候读 |
|------|---------|----------|
| [VISION.md](../../../../../../Notebooks/workspace/hero-forge/VISION.md) | 为什么做？方向对不对？ | 加新 feature 前 |
| [SPEC.md](../../../../../../Notebooks/workspace/hero-forge/SPEC.md) | 做什么？范围？盲区？ | 写代码时 |
| [OPS.md](../../../../../../Notebooks/workspace/hero-forge/OPS.md) | 怎么部署？怎么测？ | 改完代码后 |

## 教学目标

通过 Hackathon 让学生体验：
1. **AI 对话能力**: 输入名字 → AI 生成创意内容
2. **多模型对比**: Arena 模式展示不同模型能力差异
3. **Prompt 工程**: Behind the Mic 暴露 prompt 结构
4. **原型思维**: 60 分钟从 idea 到可交互产品
