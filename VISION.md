# Hero Forge — VISION

> AI Rap Battle：学生输入两个对手，AI 生成说唱歌词，多轮对战逐步升级

## 一句话

Cloudflare Workers + Workers AI 驱动的课堂互动 Rap Battle 应用，L06 "60分钟造原型" Hackathon Demo。

## Anti-Goals（不做什么）

- ❌ 不做用户账号系统——Hackathon 场景用 cookie auth 足够
- ❌ 不做数据持久化——对战数据不需要保存到数据库
- ❌ 不做音乐/音频生成——Cloudflare Workers AI 不支持，增加复杂度
- ❌ 不做移动端 App——Web 应用足够，响应式布局覆盖平板
- ❌ 不做支付/商业化——教学演示用，无商业需求
- ❌ 不做多玩家实时对战——单人/团队轮替操作即可

## 成功长什么样

### 阶段一：Hackathon Demo（已完成 ✅）
- 8 名学生（4 组）能在 60 分钟内体验完整的 AI Rap Battle
- 每组至少完成 3 轮对战
- 学生能通过 Behind the Mic 理解 AI 如何生成内容
- Export 功能让学生带走成果

### 阶段二：课程迭代（待定义）
- 根据课堂反馈调整 UI/UX
- 可能增加更多 AI 模型对比
- 可能增加教师控制面板

## 存活信号（Life Signs）

**项目类型**: 工具型 🔧

- **使用信号**: Hackathon 课堂中每组是否完成至少 3 轮对战
- **效率信号**: 学生是否在 60 分钟内从 idea 走到可交互原型
- **反馈信号**: 学生/教师是否主动要求"再来一次"或"加个功能"

## 设计原则

1. **60 秒上手**：输入两个名字 → 立刻看到 AI 生成内容，零学习曲线
2. **渐进式惊喜**：每轮升级（fun → savage → FINAL BOSS），越打越上瘾
3. **Behind the Mic**：每次对战都是一次 AI 教育机会，暴露 prompt 和 response
4. **Hackathon 友好**：免费额度足够 8 人全天使用，无需付费
5. **多语言**：支持中英日法西韩，国际化学校环境
