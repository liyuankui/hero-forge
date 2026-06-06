# Hero Forge — SPEC

> AI Rap Battle：Cloudflare Workers + Workers AI 课堂互动应用

## 功能清单

| ID | Feature | 状态 | 验收标准 | V1 能力验证 | V2 品格验证 | V3 意图验证 |
|----|---------|------|---------|------------|------------|------------|
| F1 | 多轮对战 | ✅ | 输入两个名字 → 生成 rap → 投票 → 下一轮升级 | E2E: 5 轮完整流程，0 JS 错误 | 每轮 ≤15s 响应时间 | 服务"渐进式惊喜"原则 |
| F2 | 最多 5 轮 | ✅ | 第 5 轮显示 FINAL，无 Next Round 按钮 | E2E: 第 5 轮后无 Next 按钮，尝试第 6 轮被阻止 | — | 防止无限循环，课堂时间有限 |
| F3 | 多语言歌词 | ✅ | 勾选语言 → 歌词包含对应语言 | 语言 checkbox 6 个，默认中+英 | 单小语种可能触发 fallback（可接受） | 服务"多语言"原则，国际化学校 |
| F4 | 渐进式歌词显示 | ✅ | 歌词 2 行 2 行交替显示（A→B→A→B） | E2E: line-hidden → line-reveal 渐进出现 | — | 服务"渐进式惊喜"，rap 节奏感 |
| F5 | 用户文字输入 | ✅ | 每轮有 textarea，用户输入感受 | E2E: textarea 存在，输入可提交 | — | 服务"Behind the Mic"——学生表达力 |
| F6 | 输入影响下轮 | ✅ | 用户输入 + 前轮歌词传给 AI API | API body 含 userInput + history | — | 展示 AI 对话/上下文能力 |
| F7 | AI 图片生成 | ✅ | 每轮并行生成 battle scene 图片 | E2E: 图片异步加载，不阻塞歌词 | ~43 Neurons/图片，免费额度内 | 视觉吸引力，Hackathon 体验 |
| F8 | 趋势建议列表 | ✅ | 11 个建议涵盖 2026 热门游戏/动漫/文化 | E2E: suggestions 11 个 | 内容需定期更新（手动） | 服务"60秒上手"——降低输入门槛 |
| F9 | 导出/分享 | ✅ | 点击 Share → 下载独立 HTML，图片 base64 内嵌 | E2E: 导出文件包含所有轮次+图片 | 无外部依赖（离线可看） | 学生带走成果，"我做了这个" |
| F10 | Loading 状态 | ✅ | Next Round 按钮点击后 disabled + 显示 loading | E2E: 按钮状态变化 | — | 防止重复点击，UX 基本功 |
| F11 | Arena 模式 | ✅ | 4 个模型同时生成，对比展示 | E2E: 4 个 arena-card 同时显示 | Promise.allSettled 容错 | 服务"Behind the Mic"——模型能力差异 |
| F12 | Cookie Auth | ✅ | 输入 access code → cookie → 访问主应用 | E2E: 无 cookie 重定向到登录页 | Code 硬编码（apex2026），适合教学场景 | 简单门控，防随意访问 |
| F13 | Behind the Mic | ✅ | 展开/收起，显示 prompt + raw response + 解释 | E2E: toggleBehind 切换 | 敏感信息不暴露（无密钥） | 核心教育功能——理解 AI 工作原理 |
| F14 | 评分系统 | ✅ | Vote A/B 累计，顶部计分板实时更新 | E2E: 投票后分数正确 | — | 对抗性游戏感 |

## 硬约束（不可商量）

- **技术栈**: Cloudflare Workers + Workers AI（单文件 `index.js`）
- **免费额度**: 10,000 Neurons/天，不能超出
- **无外部依赖**: 所有 AI 调用走 Workers AI，不调外部 API
- **Auth**: Cookie-based，access code 硬编码
- **单文件架构**: HTML/CSS/JS 内嵌在 Worker 中，不分包

## 软约束（可商量）

- 风格：暗色主题，渐变背景，glassmorphism 卡片
- 语言提示词：可根据课堂语言环境调整默认勾选
- 轮数上限：5 轮可改为其他数字（MAX_ROUNDS 常量）

## AI 盲区约束（Domain Priors）

### 线上已知坑（Landmines）

| 坑 | 后果 | Agent 行为约束 |
|----|------|---------------|
| Workers AI flux-1-schnell 返回 base64 字符串而非二进制 | 图片显示为乱码文本 | 必须检测 `typeof data === 'string'` 并用 `atob()` 解码 |
| Llama 3 8B 偶尔返回非 JSON（解释性文字） | parseBattle 失败 | 必须重试（2 次尝试）+ fallback 备用歌词 |
| `env.AI.run()` 超时（>30s） | Promise 挂起 | 必须设 timeout 或 catch 超时错误 |
| Wrangler OAuth token 过期 | `wrangler deploy` 失败 | 运行 `npx wrangler login` 重新认证 |

### 架构债（Tech Debt Boundaries）

| 债务 | 当前约束 | 不可触碰的原因 |
|------|---------|---------------|
| 单文件架构（~800 行） | 所有 HTML/CSS/JS 内嵌 | Hackathon demo，简洁优先 |
| Access code 硬编码 | apex2026 | 教学场景，无需动态管理 |

### 业务潜规则（Unwritten Rules）

| 规则 | 来源 | Agent 行为约束 |
|------|------|---------------|
| 课堂 8 人 4 组轮流操作 | Hackathon 形式 | UI 必须支持快速切换对手，不能有复杂登录流程 |
| 学生年龄 9-15 | 国际学校 | UI 文案简单直接，不能用专业术语 |

### 环境特殊性（Environment Quirks）

| 特殊性 | 影响 | 正确做法 |
|--------|------|---------|
| Workers AI 模型名可能有版本更新 | 旧模型名 404 | 部署前验证模型可用：`wrangler ai models` |
| Cloudflare 免费额度 10K Neurons/天 | 超额后 API 500 | 监控用量，单日 ~430 轮为上限 |
| 图片生成 ~43 Neurons/张 | 8 人 × 5 轮 = 40 张 ≈ 1720 Neurons | Hackathon 当天足够 |

## 技术架构

```
浏览器 → Cloudflare Worker (hero-forge)
           ├─ GET /         → APP_HTML（含前端）
           ├─ POST /api/battle  → Workers AI (llama-3-8b-instruct)
           ├─ POST /api/arena   → Workers AI × 4 (Promise.allSettled)
           └─ POST /api/image   → Workers AI (flux-1-schnell)
```

关键设计：
- 图片与歌词**并行获取**（non-blocking）
- 歌词**渐进式显示**（JS setTimeout 逐对 reveal）
- 用户输入**传入下轮** API（battleHistory + userInput）

## 里程碑

| Phase | 内容 | 状态 |
|-------|------|------|
| v1 | 多轮对战 + 图片 + Arena | ✅ |
| v2 | 多语言 + 渐进歌词 + 用户输入 + 导出 + 趋势建议 | ✅ |
| v3 | 课堂实战验证 | 🚧 待 Hackathon |
