# MergeEcho 生产就绪审查报告

> 审查日期：2026-07-26
> 审查方式：代码级审查（安全、功能完整性、部署运维三个维度）
> 结论：**核心功能闭环完整，可小规模 beta 上线；不建议在修复"上线阻塞项"之前正式收费上线。**

> 实施状态（2026-07-26）：§3.1-3.5 已完成代码加固；§4.1 的邮件订阅、嵌入式 widget、Markdown 导出与项目忽略规则已实现；§4.2 的 AI 失败可见性、手动重试、历史风格参考和 Webhook 投递日志已接入。仍需完成 GitHub App 审核、正式域名、生产数据库与备份等外部上线事项。

---

## 1. 总体结论

核心产品闭环（GitHub merge → AI 候选生成 → 质量门禁 → 人工编辑 → 发布 → 公开页 + RSS）**已全部实现，且实现质量高于一般早期项目水准**。差距主要在工程加固层：限流、环境校验、AI 降级策略、测试与 CI。

---

## 2. 做得好的部分

| 项目 | 位置 | 说明 |
|---|---|---|
| GitHub Webhook 签名校验 | `app/api/webhook/github/route.ts:22` | 校验 `x-hub-signature-256`，缺 secret 时拒绝处理 |
| Stripe Webhook 验签 | `app/api/stripe/webhook/route.ts:15` | 使用 `stripe.webhooks.constructEvent` |
| 统一权限模型 | `lib/access.ts` | `requireProjectAccess` / `requireWorkspaceAccess`，含角色（OWNER/ADMIN）写权限区分；抽查 server actions（`app/dashboard/projects/[id]/actions.ts`、`candidate-actions.ts`）均带 session + workspace 成员 + 角色校验，未发现 IDOR |
| XSS 防护 | `app/changelog/[slug]/page.tsx:162`、`components/MarkdownEditor.tsx:25` | 公开页与编辑器预览均经 `sanitize-html`；首页 `dangerouslySetInnerHTML` 仅渲染硬编码静态文案，无风险 |
| 后台任务健壮性 | `app/api/inngest/route.ts:43` | Inngest `retries: 3`、分步 `step.run`，重试幂等有专门处理（避免重复调模型/重复计费，见 `lib/ai.ts:346`） |
| 路由保护 | `proxy.ts` | 乐观重定向 + 每个页面/Action 服务端二次校验（注释明确了这一约定） |
| Docker 部署 | `Dockerfile`、`docker-compose.prod.yml` | 多阶段构建、非 root（`USER nextjs`）、独立 migrate 阶段执行 `prisma migrate deploy`，compose 中 app 依赖 migrate |
| 安全 Headers | `next.config.ts:10` | X-Frame-Options 等 |
| 商业化逻辑 | `lib/entitlements.ts`、`lib/quality-gate.ts`、`lib/publishing.ts` | 套餐限额、敏感信息检测（`redactSensitiveContent`）、发布就绪检查均已接入发布流程 |
| 管理后台隔离 | `lib/admin.ts` | 系统管理员与 workspace 成员体系分离，走 `MERGEECHO_ADMIN_EMAILS` 白名单 |

---

## 3. 上线前必须解决的问题（按严重度排序）

### 3.1 🔴 限流为进程内存实现，多实例/Serverless 下失效
- 位置：`lib/rate-limit.ts:1-6`（代码注释自认 "for demo / small scale"）
- 影响：部署到 Vercel serverless 或多副本 Docker 后限流完全失效，免费 AI 接口可被刷爆账单
- 附带问题：`getClientIP` 直接信任 `x-forwarded-for` 首段（`lib/rate-limit.ts:31`），可伪造绕过
- 修复：改用 Upstash Redis / Vercel KV / 数据库计数；IP 取值改为信任反代注入的最后一跳

### 3.2 🔴 环境变量校验不阻断启动
- 位置：`lib/env.ts:30-32`（校验失败仅 `console.warn`；几乎所有关键变量为 `optional`）
- 影响：生产漏配 `AUTH_SECRET`、`STRIPE_WEBHOOK_SECRET` 等会静默启动、运行时才暴露
- 修复：`NODE_ENV=production` 时缺关键变量直接 `throw`，fail fast

### 3.3 🔴 AI 静默降级为 mock / 静默吞错
- 位置：`lib/ai.ts:90, 262`（无 API key 回退到启发式 mock）；`lib/ai.ts:145-146`（JSON 解析失败静默返回 `{ candidates: [] }`）
- 影响：生产配置出错时付费用户会收到假的 AI 结果或凭空少候选，且无人察觉
- 修复：生产环境禁用 mock fallback；解析失败记录 Sentry 告警而非吞掉
- 附带：`lib/stripe.ts:4` 的 `"sk_test_placeholder"` fallback 同理，生产应 fail fast

### 3.4 🟠 测试覆盖近乎为零
- 现状：全部测试仅 163 行（`tests/e2e/core-loop.spec.ts` 109 行 + `tests/core-loop.test.ts` 54 行）
- 缺口：billing、entitlements、quality-gate 等直接关系收钱的逻辑无测试

### 3.5 🟠 无 CI/CD
- 现状：`.github/workflows` 不存在，无自动 lint/build/test 门禁

### 3.6 🟠 仓库卫生
- 现状：`prisma/migrations/` 处于 untracked 状态，另有 10 个文件已修改未提交
- 影响：migration 不进版本控制，Docker 的 `migrate deploy` 无法可靠工作

### 3.7 🟡 可观测性半成品
- Sentry `tracesSampleRate: 1`（`sentry.server.config.ts`）— 生产流量下费用高，建议降至 ~0.1
- DSN 未配置时静默不上报；除 Sentry 外无结构化日志；Inngest 任务失败对最终用户不可见

### 3.8 🟡 LAUNCH_CHECKLIST 自列未完成项
- `docs/LAUNCH_CHECKLIST.md`：GitHub App 公开审核、域名/SSL、Neon 生产库 + 备份

---

## 4. 功能完善建议

### 4.1 短期（提升付费转化，对应 PRD Phase 2 中性价比最高项）
1. **邮件订阅 + 更新推送** — changelog 产品的核心价值在分发，仅 RSS 太弱
2. **嵌入式 widget** — 客户把 changelog 嵌入自己产品，是此类 SaaS 最强留存钩子
3. **Markdown / GitHub Release 导出与同步** — 实现成本低，消除用户迁入锁定顾虑
4. **项目级忽略规则**（按标签/路径/作者过滤 PR）— 减少噪音候选，强化"可信 AI"核心卖点

### 4.2 产品体验补强（审查中发现的缺口）
1. **AI 失败的用户可见性** — PR 处理失败/AI 返回空时，dashboard 应显示失败状态与重试按钮，而非候选列表悄悄缺失
2. **风格学习（数据飞轮最简版）** — `editedByUserId` 等编辑数据已在记录（PRD §10.5），可先把用户历史发布的 note 作为 few-shot 示例注入 prompt
3. **Webhook 投递日志页** — 展示"收到哪些 PR 事件、为何被忽略"，可大幅减少"为什么没生成候选"类支持工单

### 4.3 中期（PRD Phase 3）
团队审批流、公开 API、Slack 分发 — 建议等有付费用户反馈后再投入。

---

## 5. 建议的上线路径

1. 修复 §3.1–3.3（限流、env 强校验、mock 降级）——约 1–2 天工作量
2. 提交 `prisma/migrations/` 及未提交变更；补最小 CI（lint + build + 现有测试）
3. 以 waitlist/beta 形式上线（`app/admin/waitlist` 已就绪）
4. 为 billing 与 quality-gate 补单测后再开放正式收费
