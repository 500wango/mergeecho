# MergeEcho 开发计划

> 基于 PRD v1.3 | 技术栈：Next.js + PostgreSQL + Inngest + Stripe + Vercel
> 预估周期：12 周（6 个 Sprint × 2 周）
> 假设团队：1-2 名全栈开发者

---

## 总体架构

```mermaid
graph LR
    subgraph 用户侧
        A[Marketing Site] --> B[Free Tools]
        A --> C[App Dashboard]
        C --> D[Public Changelog]
    end

    subgraph 后端服务
        E[Next.js API Routes] --> F[PostgreSQL]
        G[GitHub Webhook] --> E
        E --> H[Inngest 异步队列]
        H --> I[AI Pipeline]
        I --> F
    end

    subgraph 第三方
        J[GitHub App]
        K[LLM Provider]
        L[Stripe]
    end

    G --> J
    I --> K
    C --> L
```

## Sprint 总览

```mermaid
gantt
    title MergeEcho 开发路线图
    dateFormat  YYYY-MM-DD
    axisFormat  %m/%d

    section Sprint 0
    项目脚手架 & 基础设施           :s0a, 2026-07-16, 7d
    认证 & 数据模型                 :s0b, after s0a, 7d

    section Sprint 1
    GitHub App & Webhook            :s1a, after s0b, 7d
    免费工具 & Marketing Site       :s1b, after s0b, 7d

    section Sprint 2
    AI Pipeline & ChangeCandidate   :s2a, after s1a, 14d

    section Sprint 3
    Trust Layer & 编辑器            :s3a, after s2a, 14d

    section Sprint 4
    发布系统 & Stripe 计费          :s4a, after s3a, 14d

    section Sprint 5
    打磨 & 发布准备                 :s5a, after s4a, 14d
```

---

## Sprint 0（Week 1-2）：基础设施 & 认证

> 🎯 目标：项目能跑起来，用户能注册登录，数据模型就位

### 任务清单

| # | 任务 | 优先级 | 预估 | 依赖 | 产出 |
|---|---|---|---|---|---|
| 0.1 | Next.js 项目初始化（App Router + TypeScript） | P0-α | 2h | — | 项目骨架 |
| 0.2 | PostgreSQL 数据库搭建（Supabase/Neon） | P0-α | 2h | — | 数据库实例 |
| 0.3 | ORM 集成（Prisma / Drizzle） | P0-α | 3h | 0.2 | Schema 管理工具 |
| 0.4 | 核心数据模型 Schema 定义 | P0-α | 6h | 0.3 | 全部表结构 |
| 0.5 | 认证集成（NextAuth / Clerk + GitHub OAuth） | P0-α | 6h | 0.1 | 登录/注册 |
| 0.6 | Workspace & Project CRUD API | P0-α | 6h | 0.4, 0.5 | 组织/项目管理 |
| 0.7 | 部署流水线搭建（Vercel + 环境变量管理） | P0-α | 3h | 0.1 | CI/CD |
| 0.8 | 基础 UI 框架（布局、导航、设计系统） | P0-α | 8h | 0.1 | App Shell |
| 0.9 | Inngest 集成 & 异步队列基础设施 | P0-α | 4h | 0.1, 0.7 | 任务队列 |

### 0.4 数据模型 Schema 详情

```
User
├── id, email, name, avatar_url
├── github_id
├── created_at, updated_at
│
Workspace
├── id, name, slug
├── owner_id → User
├── plan: free | starter | pro | team
├── created_at
│
WorkspaceMember
├── workspace_id → Workspace
├── user_id → User
├── role: owner | admin | member
│
Project
├── id, workspace_id → Workspace
├── name, slug, description
├── default_audience, default_tone
├── created_at
│
RepositoryIntegration
├── id, project_id → Project
├── github_installation_id
├── github_repo_id, repo_full_name
├── watched_branches, label_filters
├── ignore_rules (JSON)
├── is_active
│
SourceEvent
├── id, project_id → Project
├── event_type: webhook | scan
├── github_event_id
├── payload (JSON)
├── processed_at, created_at
│
SourceEvidence
├── id, source_event_id → SourceEvent
├── evidence_type: pr | commit | issue | diff_summary | release_tag
├── github_url, title, body_snippet
├── metadata (JSON)
│
ChangeCandidate
├── id, project_id → Project
├── source_event_id → SourceEvent
├── title, summary, category, audience
├── user_impact_score: high | medium | low
├── ai_confidence: high | medium | low
├── confidence_reasons (JSON)
├── source_evidence_ids (JSON)
├── risks (JSON)
├── requires_human_review
├── status: draft | hidden | rejected | published
├── created_by_ai_job_id → AIJob
├── edited_by_user_id → User
├── created_at, updated_at
│
ChangelogPost
├── id, project_id → Project
├── title, slug, body_markdown
├── published_at, author_id → User
├── source_candidate_ids (JSON)
├── version, status: draft | published | archived
├── created_at, updated_at
│
AIJob
├── id, project_id → Project
├── job_type: generate_candidates | generate_copy | quality_gate
├── status: pending | running | completed | failed
├── input_tokens, output_tokens, cost_usd
├── model_used, duration_ms
├── retry_count, error_message
├── created_at, completed_at
│
UserActionLog
├── id, user_id → User
├── project_id → Project
├── target_type, target_id
├── action_type: edit | delete | restore | publish | reject | mark_inaccurate
├── before_text, after_text
├── created_at
│
Subscription
├── id, workspace_id → Workspace
├── stripe_customer_id, stripe_subscription_id
├── plan: free | starter | pro | team
├── ai_generations_used, ai_generations_limit
├── billing_cycle_start
├── status: active | past_due | canceled
│
FreeToolLead
├── id, session_id
├── input_type, input_text_hash
├── output_preview
├── converted_to_user_id → User (nullable)
├── created_at
```

### 验收标准
- [x] `npm run dev` 能正常启动
- [x] 用户可通过 GitHub 登录
- [x] 登录后可创建 Workspace 和 Project
- [x] 数据库 Migration 可重复执行
- [x] Vercel Preview 部署正常

---

## Sprint 1（Week 3-4）：GitHub 集成 & 免费工具

> 🎯 目标：GitHub App 可安装，Webhook 能接收事件；免费工具上线获取早期流量

### 任务清单

| # | 任务 | 优先级 | 预估 | 依赖 | 产出 |
|---|---|---|---|---|---|
| 1.1 | 注册 GitHub App（权限配置、Webhook URL） | P0-α | 3h | 0.7 | GitHub App |
| 1.2 | GitHub App 安装回调处理 | P0-α | 6h | 1.1, 0.5 | 安装流程 |
| 1.3 | Repository 选择 & 配置 UI | P0-α | 6h | 1.2, 0.6 | 仓库绑定页 |
| 1.4 | Webhook 接收端点（持久化 SourceEvent） | P0-α | 6h | 1.1, 0.9 | Webhook handler |
| 1.5 | Webhook 签名验证 & 幂等处理 | P0-α | 3h | 1.4 | 安全校验 |
| 1.6 | PR 数据提取服务（title, desc, commits, diff） | P0-α | 8h | 1.4 | SourceEvidence |
| 1.7 | Branch / Label / 忽略规则过滤 | P0-β | 4h | 1.6 | 过滤逻辑 |
| 1.8 | 免费工具页面 — AI Release Notes Generator | P0-α | 8h | 0.1 | 免费工具 #1 |
| 1.9 | 免费工具页面 — PR to Release Notes | P0-α | 4h | 1.8 | 免费工具 #2 |
| 1.10 | 免费工具 CTA & attribution 组件 | P0-α | 2h | 1.8 | 转化入口 |
| 1.11 | Marketing Site 首页 | P0-α | 10h | 0.8 | 落地页 |
| 1.12 | Marketing Site 定价页 | P0-β | 4h | 1.11 | 定价页 |

### 技术要点

**GitHub App 权限（最小化）：**
```
Repository permissions:
  - Pull requests: Read
  - Contents: Read (for diff summary)
  - Issues: Read (for linked issues)
  - Metadata: Read

Subscribe to events:
  - Pull request (action: closed + merged)
```

**Webhook 处理流程：**
```mermaid
sequenceDiagram
    participant GH as GitHub
    participant API as API Route
    participant DB as PostgreSQL
    participant Q as Inngest Queue

    GH->>API: POST /api/webhook/github
    API->>API: 验证签名
    API->>DB: 写入 SourceEvent (raw payload)
    API-->>GH: 200 OK (< 3s)
    API->>Q: 触发 process-source-event
    Q->>DB: 提取 PR 数据 → 写入 SourceEvidence
    Q->>Q: 触发 generate-candidates
```

### 验收标准
- [x] 用户可在 Dashboard 中安装 GitHub App
- [x] 选择仓库后，merge PR 能触发 Webhook
- [x] SourceEvent 正确写入数据库
- [x] 免费工具可无登录使用，粘贴 PR 信息后生成 release notes
- [x] Marketing Site 首页上线

---

## Sprint 2（Week 5-6）：AI Pipeline & ChangeCandidate

> 🎯 目标：PR merge 后自动生成 ChangeCandidate，包含基础证据链和置信度

### 任务清单

| # | 任务 | 优先级 | 预估 | 依赖 | 产出 |
|---|---|---|---|---|---|
| 2.1 | LLM Provider 抽象层 | P0-α | 6h | — | AI 调用封装 |
| 2.2 | Diff 摘要服务（长 diff 预处理） | P0-α | 6h | 2.1 | diff summarizer |
| 2.3 | AI Prompt 设计 — ChangeCandidate 生成 | P0-α | 8h | 2.1 | 核心 Prompt |
| 2.4 | JSON Schema 输出校验 | P0-α | 4h | 2.3 | 输出验证 |
| 2.5 | ChangeCandidate 写入 & 关联 SourceEvidence | P0-α | 4h | 2.4, S1.6 | 数据关联 |
| 2.6 | AIJob 记录（token、耗时、成本、重试） | P0-α | 4h | 2.3 | 可观测性 |
| 2.7 | AI Confidence 基础评分逻辑 | P0-α | 6h | 2.3 | 置信度 |
| 2.8 | User Impact Score 基础评分逻辑 | P0-α | 6h | 2.3 | 影响评分 |
| 2.9 | Pending Changes Dashboard 页面 | P0-α | 10h | 2.5, 2.7, 2.8 | 候选列表 |
| 2.10 | ChangeCandidate 操作（编辑、删除、隐藏、恢复） | P0-α | 6h | 2.9 | CRUD 操作 |
| 2.11 | 失败重试 & 错误处理 | P0-α | 4h | 2.6 | 容错机制 |

### AI Prompt 核心结构

```
System: You are a release notes analyst. Analyze the following PR data
and extract user-facing changes.

Input:
- PR title, description, labels
- Linked issues
- Commit messages
- Diff summary (pre-processed)
- Project context & target audience

Output (JSON Schema enforced):
- candidates[]: title, summary, category, audience,
  user_impact_score, ai_confidence, confidence_reasons,
  source_evidence_ids, risks, requires_human_review
```

### 验收标准
- [x] PR merge 后 60s 内自动生成 ChangeCandidate
- [x] 每条 ChangeCandidate 有来源证据链接
- [x] 每条 ChangeCandidate 有置信度和影响评分
- [x] Dashboard 能展示 pending candidates 列表
- [x] 用户能编辑、删除、隐藏候选变更

---

## Sprint 3（Week 7-8）：Trust Layer & 编辑器

> 🎯 目标：Quality Gate 可用，Markdown 编辑器可用，用户能组装草稿

### 任务清单

| # | 任务 | 优先级 | 预估 | 依赖 | 产出 |
|---|---|---|---|---|---|
| 3.1 | Release Quality Gate 引擎 | P0-α | 8h | S2 | 质量检查 |
| 3.2 | 敏感信息预检（API key、token、secret 等） | P0-α | 4h | 3.1 | 安全扫描 |
| 3.3 | Breaking Change 检测 & 二次确认 | P0-α | 4h | 3.1 | BC 提示 |
| 3.4 | 证据链缺失 & 低置信度告警 | P0-α | 3h | 3.1 | 告警展示 |
| 3.5 | Quality Gate 结果展示 UI | P0-α | 4h | 3.1 | 检查面板 |
| 3.6 | Markdown 编辑器（编辑 + 实时预览） | P0-α | 12h | — | 编辑器组件 |
| 3.7 | 候选变更一键插入编辑器 | P0-α | 3h | 3.6, S2.9 | 插入交互 |
| 3.8 | ChangelogPost 草稿管理（保存、加载） | P0-α | 4h | 3.6 | 草稿系统 |
| 3.9 | AI 文案生成 — Customer Update & Developer Note | P0-α | 6h | S2.1 | 多风格生成 |
| 3.10 | 语气选择（plain / professional / friendly / technical） | P0-α | 3h | 3.9 | 语气切换 |
| 3.11 | ChangeCandidate 合并操作 | P0-β | 4h | S2.10 | 合并功能 |
| 3.12 | Source Evidence 详情展示页 | P0-β | 4h | S2.5 | 证据详情 |

### Quality Gate 检查项（Phase 1）

```mermaid
graph TD
    A[发布前自动检查] --> B{有来源证据？}
    B -->|否| C[⚠️ 阻断：缺少证据链]
    B -->|是| D{低置信度内容？}
    D -->|是| E[⚠️ 警告：需人工确认]
    D -->|否| F{疑似 Breaking Change？}
    F -->|是| G[🔴 需二次确认 + 迁移说明]
    F -->|否| H{含敏感信息？}
    H -->|是| I[🔴 阻断：检测到敏感内容]
    H -->|否| J{内部术语 / 过度营销？}
    J -->|是| K[⚠️ 警告：建议修改措辞]
    J -->|否| L[✅ 通过]
```

### 验收标准
- [x] 发布前自动执行 Quality Gate，展示检查结果
- [x] 包含敏感信息或缺少证据的内容被阻断
- [x] Markdown 编辑器支持编辑 + 实时预览
- [x] 用户能从候选列表一键插入内容到编辑器
- [x] 用户能选择不同语气和受众生成文案

---

## Sprint 4（Week 9-10）：发布系统 & Stripe

> 🎯 目标：用户能发布公开 changelog，完成订阅付费，闭环跑通

### 任务清单

| # | 任务 | 优先级 | 预估 | 依赖 | 产出 |
|---|---|---|---|---|---|
| 4.1 | 公开 changelog 页面渲染 | P0-α | 8h | S3.8 | 公开页 |
| 4.2 | Changelog 页面 SEO 优化 | P0-α | 3h | 4.1 | SEO |
| 4.3 | Powered by MergeEcho 水印逻辑 | P0-α | 2h | 4.1 | 水印 |
| 4.4 | RSS feed 生成 | P0-β | 4h | 4.1 | RSS |
| 4.5 | Stripe 集成 — 产品 & 价格配置 | P0-α | 4h | — | Stripe 设置 |
| 4.6 | Stripe Checkout 订阅流程 | P0-α | 8h | 4.5, 0.5 | 订阅购买 |
| 4.7 | Stripe Webhook — 订阅状态同步 | P0-α | 6h | 4.5, 0.9 | 状态同步 |
| 4.8 | 套餐限制执行（项目数、AI 次数） | P0-α | 6h | 4.7 | 额度控制 |
| 4.9 | Billing 管理页（当前套餐、用量、升级） | P0-α | 6h | 4.7 | 计费页 |
| 4.10 | UserActionLog 记录 | P0-β | 4h | S2, S3 | 行为记录 |
| 4.11 | 发布流程（草稿 → Quality Gate → 发布） | P0-α | 4h | S3.1, 4.1 | 发布闭环 |
| 4.12 | 免费工具 — Conventional Commits to Changelog | P0-β | 4h | S1.8 | 免费工具 #3 |

### Stripe 套餐配置

| Plan | Stripe Price ID 命名 | 月价 | 年价 | AI 次数/月 | 项目数 |
|---|---|---|---|---|---|
| Free | — | $0 | — | 5 | 1 |
| Starter | `price_starter_monthly` / `_yearly` | $19 | $182.40 | 20 | 1 |
| Pro | `price_pro_monthly` / `_yearly` | $59 | $566.40 | 200 | 5 |
| Team | `price_team_monthly` / `_yearly` | $99 | $950.40 | 600 | 15 |

### 验收标准
- [x] 公开 changelog 页面可访问，SEO 友好
- [x] Free 用户页面显示 Powered by MergeEcho
- [x] 用户可通过 Stripe 订阅 Starter / Pro
- [x] 套餐限制生效（超出项目数 / AI 次数有提示）
- [x] **核心闭环跑通**：GitHub merge → AI 草稿 → 编辑 → Quality Gate → 发布 → 公开页面

---

## Sprint 5（Week 11-12）：打磨 & 发布准备

> 🎯 目标：产品质量达到可发布水准，准备 launch

### 任务清单

| # | 任务 | 优先级 | 预估 | 依赖 | 产出 |
|---|---|---|---|---|---|
| 5.1 | 每日补偿扫描（修复 Webhook 漏事件） | P0-β | 6h | S1.6 | 补偿机制 |
| 5.2 | Settings 页面（项目配置、GitHub 集成管理） | P0-β | 6h | S1 | 设置页 |
| 5.3 | 断开 GitHub 集成功能 | P0-β | 2h | S1.2 | 安全操作 |
| 5.4 | 错误页面 & 空状态设计 | P0-β | 4h | — | UX 细节 |
| 5.5 | Loading 状态 & 骨架屏 | P0-β | 3h | — | UX 细节 |
| 5.6 | 响应式适配（移动端基础可用） | P0-β | 4h | — | 移动端 |
| 5.7 | SEO 工具页（/tools/github-changelog-generator 等） | P0-β | 4h | S1.8 | SEO 页面 |
| 5.8 | 竞品对比页（/compare/xxx-alternative） | P0-β | 3h | S1.11 | SEO 页面 |
| 5.9 | 端到端测试（核心闭环） | P0-α | 8h | 全部 | E2E 测试 |
| 5.10 | 安全审查（权限、数据泄露、注入） | P0-α | 4h | 全部 | 安全检查 |
| 5.11 | 性能优化（首屏加载、AI 响应时间） | P0-β | 4h | 全部 | 性能 |
| 5.12 | 监控 & 告警搭建 | P0-β | 3h | 0.7 | 可观测性 |
| 5.13 | Launch checklist 执行 | P0-α | 4h | 全部 | 发布准备 |

### Launch Checklist

```
□ 核心闭环 E2E 测试通过
□ Stripe 测试支付 → 真实支付切换
□ GitHub App 提交审核 / 公开
□ 域名 & SSL 配置
□ 数据库备份策略就绪
□ 错误监控（Sentry 或同类）就绪
□ Marketing Site 内容完整
□ 免费工具可用
□ 隐私政策 & ToS 页面
□ Product Hunt 草稿准备
□ Hacker News Show HN 帖子草稿
□ Twitter/X 发布推文准备
```

---

## 依赖关系全景图

```mermaid
graph TD
    S0[Sprint 0: 基础设施 & 认证] --> S1A[Sprint 1: GitHub 集成]
    S0 --> S1B[Sprint 1: 免费工具 & Marketing]
    S1A --> S2[Sprint 2: AI Pipeline]
    S2 --> S3[Sprint 3: Trust Layer & 编辑器]
    S3 --> S4A[Sprint 4: 发布系统]
    S0 --> S4B[Sprint 4: Stripe 计费]
    S4A --> S5[Sprint 5: 打磨 & 发布]
    S4B --> S5
    S1B --> S5
```

> [!IMPORTANT]
> **关键路径**：项目初始化 → GitHub App → AI Pipeline → Trust Layer → 发布系统 → Launch
> 
> Stripe 计费和免费工具/Marketing Site 可与关键路径并行开发。

---

## 工时汇总

| Sprint | P0-α | P0-β | 合计 |
|---|---|---|---|
| Sprint 0：基础设施 & 认证 | 40h | — | 40h |
| Sprint 1：GitHub 集成 & 免费工具 | 55h | 8h | 63h |
| Sprint 2：AI Pipeline | 64h | — | 64h |
| Sprint 3：Trust Layer & 编辑器 | 47h | 8h | 55h |
| Sprint 4：发布系统 & Stripe | 47h | 12h | 59h |
| Sprint 5：打磨 & 发布 | 16h | 39h | 55h |
| **总计** | **269h** | **67h** | **336h** |

> [!TIP]
> - 1 人全职（40h/周）：约 8-9 周完成 P0-α，12 周完成全部
> - 2 人全职：约 6-7 周可完成全部
> - 建议预留 15-20% buffer 应对意外情况

---

## 风险缓解

| 风险 | 影响 | 缓解措施 |
|---|---|---|
| AI 生成质量不稳定 | Prompt 需大量迭代 | Sprint 2 预留 Prompt 调优时间，用真实 PR 样本测试 |
| GitHub App 审核延迟 | 影响公开发布 | 早期用 development mode 测试，Sprint 1 就提交审核 |
| Stripe 集成复杂度 | Webhook 状态同步容易出 bug | 使用 Stripe Test Mode 充分测试所有 edge case |
| 编辑器体验不佳 | 影响用户发布意愿 | 考虑使用成熟库（如 MDXEditor / Milkdown） |
| 首批用户获取困难 | 无法验证产品 | Phase 0 免费工具先上，同步手动服务 8-12 个种子用户 |

---

## 下一步行动

1. **确认技术选型**中的具体方案（如 Prisma vs Drizzle、NextAuth vs Clerk、Inngest vs Trigger.dev）
2. **准备开发环境**：注册 GitHub App、Supabase/Neon、Stripe 测试账号、Vercel 项目
3. **从 Sprint 0 Task 0.1 开始**：初始化 Next.js 项目
