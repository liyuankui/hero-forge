# Hero Forge — OPS

> 部署 · 测试 · 运维 · 验证反馈

## 开发

```bash
# 源码位置
/tmp/hero-forge/src/index.js    # Worker 主文件
/tmp/hero-forge/wrangler.jsonc  # Worker 配置

# 归档位置
~/Work/k12-ai-academy/Boutique-Courses/L06-prototype-in-60/Demo/hero-forge/

# 本地开发
cd /tmp/hero-forge
npx wrangler dev

# 访问
open https://hero-forge.liyuankui.workers.dev
# Auth code: apex2026
```

## 测试

### E2E 测试（Puppeteer）

```bash
# 从 hero-forge 目录运行（需要 puppeteer-core）
cd /tmp/hero-forge
node test-all-features.cjs
```

### 手工验证清单

- [ ] 输入两个名字 → Start Battle → 首轮歌词出现
- [ ] 歌词 2 行 2 行交替显示（A→B→A→B）
- [ ] 投票 → 分数更新 → 输入感受 → Next Round
- [ ] 第 2 轮歌词引用了第 1 轮内容
- [ ] 重复至第 5 轮 → 显示 FINAL → 无 Next Round
- [ ] Share → 下载 HTML → 打开确认图片+歌词完整
- [ ] 切换日语 → 歌词含日语
- [ ] Arena 模式 → 4 个模型同时显示
- [ ] Behind the Mic 展开/收起正常

## 部署

```bash
cd /tmp/hero-forge

# 验证代码
npx wrangler deploy --dry-run

# 部署
npx wrangler deploy

# 验证部署
# 浏览器访问 https://hero-forge.liyuankui.workers.dev
```

### 认证问题

```bash
# 检查 auth
npx wrangler whoami

# 过期时重新认证
npx wrangler login
```

## 回滚

```bash
# 查看版本历史
npx wrangler versions list

# 回滚到上一版本
npx wrangler rollback

# 回滚到指定版本
npx wrangler rollback <VERSION_ID>
```

## 成本监控

| 资源 | 免费额度 | 单次消耗 | 日上限估算 |
|------|---------|---------|-----------|
| Workers AI 文本 | 10,000 Neurons/天 | ~23 Neurons/轮 | ~430 轮 |
| Workers AI 图片 | 同上 | ~43 Neurons/张 | ~230 张 |
| Workers 请求 | 100,000/天 | 3/轮（battle+image+page） | ~33,000 轮 |
| Worker CPU | 10ms/请求 | ~5ms | 足够 |

**Hackathon 当天（8 人 × 5 轮）预估**: ~1,000 Neurons，远低于额度。

## 验证反馈回路

| 验证发现 | 日期 | 验证层 | 反馈到 | 行动 | 状态 |
|----------|------|--------|--------|------|------|
| flux-1-schnell 返回 base64 非二进制 | 0530 | V1 | SPEC 盲区 | atob() 解码 + 类型检测 | ✅ |
| 单小语种 AI 生成失败率高 | 0530 | V2 | README | 建议用中英组合，单语种可能 fallback | ✅ |
| Wrangler OAuth token 过期 | 0530 | V2 | SPEC 盲区 | 记录 re-login 步骤 | ✅ |

### 验证信任仪表盘

| 验证层 | 当前状态 | 上次验证 | 趋势 |
|--------|---------|---------|------|
| V1 能力 | 🟢 | 0530 | ↑ |
| V2 品格 | 🟢 | 0530 | → |
| V3 意图 | 🟡 待课堂验证 | — | — |
