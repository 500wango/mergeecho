# MergeEcho PRD v1.3：可信 AI 发版沟通自动化 SaaS

> [FRAME] 产品名：MergeEcho  
> [FRAME] 主域名：MergeEcho.com  
> [FRAME] 文档版本：v1.3  
> [FRAME] 目标：验证并实现 5k MRR 级别的小而美 SaaS  
> [FRAME] 核心定位：可信 AI release notes from merged PRs  
> [FRAME] 标准标语：Turn every merge into a customer-ready update.  
> [FRAME] 推荐定价：$19 / $59 / $99  
> [FRAME] v1.3 修改重点：极致收缩 MVP、强化 Trust Layer、加入免费工具获客飞轮、重做套餐限制、明确 GitHub App + Webhook 技术原则。

---

## 1. 一句话结论

[INFERRED] MergeEcho 不应定位为普通 changelog 页面工具，而应定位为“可信 AI 发版沟通自动化工具”。

[FRAME] 核心闭环：GitHub merge → AI 识别候选变更 → 证据链 + 用户影响评分 + 置信度 → 人工确认 → 发布公开 changelog / RSS → 记录用户反馈数据。

[INFERRED] v1.3 的优先级不是功能完整，而是尽快形成可收费闭环。

[INFERRED] MergeEcho 的首发差异化不应是 widget、邮件、Slack 或页面美观度，而应是“AI 生成内容可验证、可追溯、可控制”。

[COMPUTED] 按 $59/月主力档计算，达到 5k MRR 约需要 85 个付费客户。

[COMPUTED] 按 $99/月高阶档计算，达到 5k MRR 约需要 51 个付费客户。

---

## 2. v1.3 核心决策

### 2.1 接纳的优化建议

[FRAME] v1.3 接纳以下方向：

| 方向 | 决策 | 理由 |
|---|---|---|
| MVP 范围 | [FRAME] 大幅收缩 | [INFERRED] 过早做 widget、邮件、Slack、Linear / Jira 会拖慢上市 |
| AI 信任体系 | [FRAME] 前置为核心模块 | [INFERRED] 用户敢不敢发布 AI 生成内容决定产品生死 |
| 免费工具 | [FRAME] 升级为获客引擎 | [INFERRED] 无登录生成工具更适合早期 SEO 和社区传播 |
| GitHub 集成 | [FRAME] GitHub App + Webhook 为主链路 | [INFERRED] “PR merge 后自动生成草稿”比手动同步更有产品感 |
| 数据模型 | [FRAME] 区分 ChangeCandidate 与 ChangelogPost | [INFERRED] 候选变更和已发布内容的生命周期不同 |
| 激活指标 | [FRAME] 7 天内发布第一篇公开 changelog | [INFERRED] 发布行为比注册、连接仓库更能代表真实价值 |

### 2.2 修正的优化建议

[FRAME] v1.3 对以下建议做修正：

| 原建议 | v1.3 修正 |
|---|---|
| [FRAME] Pro 无限项目 | [FRAME] Pro 限制 5 个项目，避免 AI 成本和支持成本失控 |
| [FRAME] PRD 绑定具体模型 | [FRAME] 改为 LLM Provider Abstraction，不在 PRD 固定供应商型号 |
| [FRAME] 4–5 周内可收费 | [FRAME] 改为“尽快形成可收费闭环”，不在 PRD 写死周期承诺 |
| [FRAME] 免费工具作为 Phase 0 主交付 | [FRAME] 免费工具与付费 MVP 并行，免费工具只做轻量一次性生成 |
| [FRAME] 公开 changelog + RSS 作为主要卖点 | [FRAME] 改为 Trust Layer 是核心卖点，公开页面 / RSS 是发布出口 |

---

## 3. 产品定位

### 3.1 对外定位

[FRAME] MergeEcho — AI release notes from merged PRs you can trust.

[FRAME] Turn every merge into a customer-ready update.

[FRAME] 中文定位：把合并后的 PR 自动变成用户看得懂、能追溯来源的产品更新。

[FRAME] 首页主标题：AI release notes from merged PRs you can trust.

[FRAME] 首页副标题：Automatically turn merged PRs into customer-ready updates with source evidence, impact scoring, and quality gates.

[FRAME] 中文主卖点：合并代码后，不再手写更新；MergeEcho 自动识别真正影响用户的变化，并生成可追溯来源的 release notes。

### 3.2 不应采用的定位

[INFERRED] 不应定位为“更好看的 changelog”。

[INFERRED] 不应定位为“AI commit summary”。

[INFERRED] 不应定位为“公告中心”。

[INFERRED] 不应在首页早期主推 widget、通知中心、邮件分发和 Slack 分发，否则容易与成熟竞品同质化。

### 3.3 核心差异化

[FRAME] MergeEcho 的差异化由四部分构成：

1. [FRAME] Source Evidence：每条候选 release note 都绑定来源 PR、commit、issue 或 diff 摘要。
2. [FRAME] User Impact Score：系统判断该变更是否值得告知用户。
3. [FRAME] AI Confidence：每条候选内容显示置信度和风险原因。
4. [FRAME] Release Quality Gate：发布前检查遗漏、敏感信息、breaking change、证据链缺失和表述风险。

[INFERRED] 这些能力比“自动生成一段 changelog 文案”更难被低价 AI wrapper 替代。

---

## 4. 目标与非目标

### 4.1 商业目标

[COMPUTED] 6 个月内达到 1k MRR，按 $59/月约需要 17 个付费客户。

[COMPUTED] 12 个月内达到 5k MRR，按 $59/月约需要 85 个付费客户。

[INFERRED] 早期商业目标应聚焦于小型 B2B SaaS、AI 工具、开发者工具和开源商业化项目。

[INFERRED] 早期不追求企业大客户，因为企业客户通常会带来安全审查、采购流程、SSO、审计和定制需求。

### 4.2 产品目标

[FRAME] P0 产品目标：用户可以连接 GitHub，自动生成可信 release note 草稿，编辑后发布到公开 changelog 页面和 RSS，并完成订阅付费。

[FRAME] 首次价值目标：用户在 10 分钟内连接仓库并看到第一批候选变更。

[FRAME] 激活目标：用户在 7 天内发布第一篇公开 changelog。

[FRAME] 信任目标：用户能看到每条 AI 生成内容的来源证据、置信度和质量检查结果。

### 4.3 首发非目标

[FRAME] Phase 1 不做以下能力：

- [FRAME] 嵌入式 widget。
- [FRAME] 邮件订阅系统。
- [FRAME] Slack 分发。
- [FRAME] 自定义域名。
- [FRAME] GitHub Release 自动同步。
- [FRAME] Linear / Jira 集成。
- [FRAME] 完整团队审批流。
- [FRAME] 完整 roadmap。
- [FRAME] 用户投票系统。
- [FRAME] 企业 SSO。
- [FRAME] 私有部署。

[INFERRED] 这些能力可以增强产品厚度，但不是首发可收费闭环的必要条件。

---

## 5. 目标用户

### 5.1 ICP 1：小型 B2B SaaS 团队

[FRAME] 公司规模：1–20 人。

[FRAME] 发版频率：每周 1–5 次。

[FRAME] 典型工具链：GitHub、Vercel、Render、Railway、AWS、Supabase。

[FRAME] 购买人：founder、技术合伙人、PM。

[INFERRED] 主要痛点是更新频繁但没有专人持续写产品更新。

[INFERRED] 付费意愿中高，因为产品活跃感会影响用户留存和信任。

### 5.2 ICP 2：AI 工具团队

[FRAME] 公司规模：1–15 人。

[FRAME] 发版频率：高。

[FRAME] 典型变化：模型升级、额度调整、新工作流、新集成、Bug 修复、性能优化。

[INFERRED] 主要痛点是产品变化快，但用户不知道哪些新能力值得使用。

[INFERRED] AI 工具团队更容易接受 AI 自动生成 release notes。

### 5.3 ICP 3：开发者工具 / API 产品

[FRAME] 公司规模：1–50 人。

[FRAME] 典型变化：SDK 更新、API 参数变化、CLI 更新、文档变更、Breaking Change。

[INFERRED] 主要痛点是技术变更需要同时写给开发者、PM、客户成功和用户。

[INFERRED] 该用户群对 GitHub、RSS、Markdown 导出、证据链和 breaking change 提示更敏感。

---

## 6. MVP 范围

### 6.1 Phase 0：免费工具获客入口

[FRAME] Phase 0 目标：建立无需登录的轻量生成工具，用于 SEO、社区传播和产品验证。

[FRAME] 免费工具页面至少包括：

1. [FRAME] GitHub Changelog Generator。
2. [FRAME] AI Release Notes Generator。
3. [FRAME] PR to Release Notes。
4. [FRAME] Conventional Commits to Changelog。

[FRAME] 免费工具输入方式：

- [FRAME] 粘贴 PR title / description。
- [FRAME] 粘贴 commit list。
- [FRAME] 粘贴 conventional commits。
- [FRAME] 可选粘贴 diff 摘要。

[FRAME] 免费工具输出方式：

- [FRAME] Markdown release notes。
- [FRAME] 简短 changelog item。
- [FRAME] 用户版 product update。
- [FRAME] 可复制结果。

[FRAME] 免费工具限制：

- [FRAME] 不提供自动 GitHub 同步。
- [FRAME] 不保存历史记录，除非用户注册。
- [FRAME] 不提供持续自动化。
- [FRAME] 不提供团队协作。
- [FRAME] 不提供证据链管理完整体验。

[FRAME] 免费工具 CTA：Connect GitHub to automate this every time you merge.

[FRAME] 免费工具 attribution：免费生成内容底部默认加入 Powered by MergeEcho，可复制时保留链接。

[INFERRED] 免费工具应作为获客入口，而不是替代付费产品。

### 6.2 Phase 1：可收费 MVP

[FRAME] Phase 1 只保留以下核心能力：

1. [FRAME] 账户、组织、项目管理。
2. [FRAME] GitHub App 安装与授权。
3. [FRAME] GitHub Webhook 接收 merged PR 事件。
4. [FRAME] 每日补偿扫描，修复 webhook 漏事件。
5. [FRAME] PR / commit 扫描与标签过滤。
6. [FRAME] AI 变更识别。
7. [FRAME] User Impact Score。
8. [FRAME] Source Evidence Links。
9. [FRAME] AI Confidence 分层。
10. [FRAME] 基础 Release Quality Gate。
11. [FRAME] AI 文案生成，支持语气与受众选择。
12. [FRAME] Markdown changelog 编辑器与预览。
13. [FRAME] 公开 changelog 页面。
14. [FRAME] RSS feed。
15. [FRAME] Stripe 订阅，支持 Starter / Pro。
16. [FRAME] 用户编辑、删除、恢复、发布行为记录。

[INFERRED] Phase 1 的可收费标准不是功能覆盖面，而是用户能完成“连接 GitHub → 生成可信草稿 → 编辑发布 → 订阅付费”的闭环。

### 6.3 Phase 2：增长版

[FRAME] Phase 2 增加以下能力：

- [FRAME] 嵌入式 changelog widget。
- [FRAME] 邮件订阅与产品更新邮件。
- [FRAME] Slack / Discord 分发。
- [FRAME] 自定义域名。
- [FRAME] GitHub Release 自动同步。
- [FRAME] Markdown 导出。
- [FRAME] 历史 release note 风格参考。
- [FRAME] 项目级忽略规则。
- [FRAME] 周报式草稿自动生成。

### 6.4 Phase 3：团队版

[FRAME] Phase 3 增加以下能力：

- [FRAME] 团队成员与角色权限。
- [FRAME] 审批流。
- [FRAME] Linear / Jira 集成。
- [FRAME] API。
- [FRAME] 自定义模板。
- [FRAME] 高级分析。
- [FRAME] 客户分组分发。
- [FRAME] 白标能力。

---

## 7. 核心功能需求

### 7.1 GitHub 集成

[FRAME] GitHub 集成应采用 GitHub App，而不是只使用个人 token。

[FRAME] GitHub App 权限应遵循最小权限原则。

[FRAME] 主触发方式为 webhook。

[FRAME] 补偿方式为每日全量扫描或增量扫描。

[FRAME] 系统应支持按 repository、branch、label、author、PR 状态配置规则。

[FRAME] 系统应支持忽略规则：dependency update、CI change、docs-only、refactor-only、test-only。

[INFERRED] GitHub App + Webhook 能形成“合并后自动出现草稿”的核心体验。

### 7.2 ChangeCandidate 候选变更

[FRAME] ChangeCandidate 是 AI 识别出的可发布候选项。

[FRAME] ChangeCandidate 不等于已发布 changelog。

[FRAME] 用户可以对 ChangeCandidate 执行以下操作：

- [FRAME] 编辑。
- [FRAME] 删除。
- [FRAME] 合并。
- [FRAME] 拆分。
- [FRAME] 隐藏。
- [FRAME] 恢复。
- [FRAME] 标记为不相关。
- [FRAME] 发布到 ChangelogPost。

[FRAME] 每个 ChangeCandidate 必须展示来源证据、影响评分和 AI 置信度。

### 7.3 User Impact Score 用户影响评分

[FRAME] User Impact Score 用于判断变更是否值得对外发布。

[FRAME] 初始评分维度包括：

| 维度 | 说明 |
|---|---|
| [FRAME] 用户可见性 | 是否会被最终用户直接感知 |
| [FRAME] 功能价值 | 是否新增或改善用户能力 |
| [FRAME] 风险程度 | 是否包含 breaking change 或迁移成本 |
| [FRAME] 触达必要性 | 是否需要通知用户才能发挥价值 |
| [FRAME] 证据完整度 | 是否有明确 PR / commit / issue 支撑 |

[FRAME] 评分结果：High / Medium / Low。

[FRAME] High 默认展示并建议发布。

[FRAME] Medium 默认展示但建议人工确认。

[FRAME] Low 默认折叠，用户可手动恢复。

### 7.4 Source Evidence Links 来源证据链

[FRAME] 每条候选变更必须展示来源证据。

[FRAME] 证据类型包括：

- [FRAME] PR 链接。
- [FRAME] Commit 链接。
- [FRAME] Issue 链接。
- [FRAME] Diff 摘要。
- [FRAME] Release tag。

[FRAME] 没有证据链的候选内容不得默认发布。

[FRAME] 系统应在 UI 中提示“缺少证据链”。

[INFERRED] 证据链是降低 AI 胡写风险的主要产品机制。

### 7.5 AI Confidence 置信度分层

[FRAME] 每条 AI 生成内容必须包含 ai_confidence。

[FRAME] 置信度分层：

| 层级 | 行为 |
|---|---|
| [FRAME] High | 默认勾选，提示可发布 |
| [FRAME] Medium | 默认勾选或半选，提示需检查 |
| [FRAME] Low | 默认折叠，不建议直接发布 |

[FRAME] 系统必须展示置信度原因。

[FRAME] 置信度原因示例：证据不足、PR 描述过短、diff 涉及敏感路径、存在 breaking change、变更语义不明确。

### 7.6 Release Quality Gate 发布质量门禁

[FRAME] 发布前必须执行质量检查。

[FRAME] 初始检查项包括：

1. [FRAME] 是否有来源证据。
2. [FRAME] 是否存在低置信度内容。
3. [FRAME] 是否疑似 breaking change。
4. [FRAME] breaking change 是否包含迁移说明。
5. [FRAME] 是否包含敏感信息。
6. [FRAME] 是否包含内部术语。
7. [FRAME] 是否语气过度营销化。
8. [FRAME] 是否遗漏高影响候选变更。

[FRAME] Breaking Change 必须二次确认。

[FRAME] 敏感信息预检应覆盖 API key、token、password、secret、private URL、internal IP、未公开客户名。

### 7.7 AI 文案生成

[FRAME] AI 文案生成应支持以下输出类型：

- [FRAME] Customer Update。
- [FRAME] Developer Note。
- [FRAME] Internal Brief。
- [FRAME] Support / Sales Brief。
- [FRAME] Short Changelog Item。

[FRAME] Phase 1 至少支持 Customer Update 和 Developer Note。

[FRAME] Phase 1 支持语气选择：plain、professional、friendly、technical。

[FRAME] Phase 2 支持上传 1–3 篇历史 release note 作为风格参考。

### 7.8 Changelog 编辑器

[FRAME] 编辑器必须支持 Markdown。

[FRAME] 编辑器必须支持预览。

[FRAME] 编辑器必须展示候选变更列表。

[FRAME] 编辑器必须支持一键插入候选变更。

[FRAME] 编辑器必须展示 Quality Gate 检查结果。

[FRAME] 编辑器必须支持保存草稿和发布。

### 7.9 公开 changelog 页面与 RSS

[FRAME] Phase 1 必须支持公开 changelog 页面。

[FRAME] Phase 1 必须支持 RSS feed。

[FRAME] 公开页面是发布出口，不是核心差异化。

[FRAME] 页面应支持：标题、日期、标签、内容、来源引用、RSS 链接。

[FRAME] 页面 URL 结构建议：`/changelog/{project-slug}` 或 `{workspace}.mergeecho.com/{project}`。

---

## 8. 定价与套餐

### 8.1 推荐价格

[FRAME] Free：$0/月。

[FRAME] Starter：$19/月。

[FRAME] Pro：$59/月。

[FRAME] Team：$99/月。

[FRAME] 年付折扣：20%（仅付费套餐）。

[INFERRED] Free 的作用是降低 GitHub App 安装门槛，让用户先体验"merge → AI 草稿 → 发布"的自动化闭环，超出额度后自然转付费。

[INFERRED] Starter 的作用是降低购买门槛。

[INFERRED] Pro 应是主力收入档。

[INFERRED] Team 应承载团队协作、审批流和高级集成。

### 8.2 套餐矩阵

| 能力 | Free $0 | Starter $19 | Pro $59 | Team $99 |
|---|---:|---:|---:|---:|
| 项目数 | [FRAME] 1 | [FRAME] 1 | [FRAME] 5 | [FRAME] 15 |
| 月 AI 生成次数 | [FRAME] 5 | [FRAME] 20 | [FRAME] 200 | [FRAME] 600 |
| GitHub App | [FRAME] 支持 | [FRAME] 支持 | [FRAME] 支持 | [FRAME] 支持 |
| 公开 changelog | [FRAME] 支持（带水印） | [FRAME] 支持 | [FRAME] 支持 | [FRAME] 支持 |
| RSS | [FRAME] 不支持 | [FRAME] 支持 | [FRAME] 支持 | [FRAME] 支持 |
| Source Evidence | [FRAME] 基础 | [FRAME] 基础 | [FRAME] 完整 | [FRAME] 完整 |
| User Impact Score | [FRAME] 基础 | [FRAME] 基础 | [FRAME] 完整 | [FRAME] 完整 |
| Quality Gate | [FRAME] 不支持 | [FRAME] 基础 | [FRAME] 完整 | [FRAME] 完整 |
| Powered by 水印 | [FRAME] 强制显示 | [FRAME] 默认显示，可隐藏 | [FRAME] 不显示 | [FRAME] 不显示 |
| 风格模板 | [FRAME] 不支持 | [FRAME] 不支持 | [FRAME] 支持 | [FRAME] 支持 |
| 团队席位 | [FRAME] 1 | [FRAME] 1 | [FRAME] 3 | [FRAME] 10 |
| 审批流 | [FRAME] 不支持 | [FRAME] 不支持 | [FRAME] 不支持 | [FRAME] 支持 |
| Linear / Jira | [FRAME] 不支持 | [FRAME] 不支持 | [FRAME] P2 可选 | [FRAME] 支持 |
| API | [FRAME] 不支持 | [FRAME] 不支持 | [FRAME] 不支持 | [FRAME] 支持 |
| 自定义域名 | [FRAME] 不支持 | [FRAME] 不支持 | [FRAME] P2 支持 | [FRAME] 支持 |

### 8.3 超额策略

[FRAME] Pro 和 Team 可提供超额 AI 生成包。

[FRAME] 超额计费应按 AI job 数或 token 成本折算。

[INFERRED] 不应在早期提供“无限项目”或“无限 AI 生成”，因为这会导致成本不可控。

### 8.4 Free Tier 限制

[FRAME] Free Tier 设计目标是降低 GitHub App 安装门槛，让用户体验自动化闭环，不是替代付费套餐。

[FRAME] Free Tier 限制：

- [FRAME] 1 个项目，5 次/月 AI 生成。
- [FRAME] 公开 changelog 页面强制显示 Powered by MergeEcho 水印，不可去除。
- [FRAME] 不支持 RSS。
- [FRAME] 不支持 Quality Gate。
- [FRAME] 不支持风格模板。
- [FRAME] 不支持团队协作。

[INFERRED] Free Tier 的升级驱动力是 AI 生成次数耗尽和 Quality Gate 能力缺失。

[INFERRED] Free Tier 用户已安装 GitHub App 并体验过自动化流程，付费转化摩擦远低于从零开始的新用户。

---

## 9. 核心工作流

### 9.1 首次使用流程

[FRAME] 用户注册。

[FRAME] 用户创建 workspace。

[FRAME] 用户安装 GitHub App。

[FRAME] 用户选择 repository。

[FRAME] 用户配置监听 branch、label、忽略规则。

[FRAME] 系统扫描最近 merged PR。

[FRAME] 系统生成 ChangeCandidate。

[FRAME] 用户查看证据链、影响评分、置信度和质量检查结果。

[FRAME] 用户编辑内容。

[FRAME] 用户发布第一篇 changelog。

### 9.2 日常使用流程

[FRAME] 开发者 merge PR。

[FRAME] GitHub webhook 触发 MergeEcho。

[FRAME] MergeEcho 读取 PR metadata、commit、diff 摘要和关联 issue。

[FRAME] AI 生成候选变更。

[FRAME] 系统计算影响评分和置信度。

[FRAME] 用户在 dashboard 中确认、编辑、发布。

[FRAME] 系统发布到公开 changelog 页面和 RSS。

[FRAME] 系统记录用户操作，用于反馈数据闭环。

### 9.3 免费工具流程

[FRAME] 访客进入免费工具页。

[FRAME] 访客粘贴 PR / commit / conventional commits。

[FRAME] 系统生成 release notes。

[FRAME] 访客复制结果。

[FRAME] 页面展示 CTA：Connect GitHub to automate this every time you merge.

[FRAME] 注册后可保存历史记录并连接 GitHub。

---

## 10. AI 设计

### 10.1 模型策略

[FRAME] MergeEcho 应采用 LLM Provider Abstraction。

[FRAME] PRD 不绑定具体模型供应商或型号。

[FRAME] 模型能力要求：

- [FRAME] 支持结构化 JSON 输出。
- [FRAME] 支持较长上下文或分块总结。
- [FRAME] 低幻觉率。
- [FRAME] 成本可控。
- [FRAME] 支持可观测的失败重试。

### 10.2 输入结构

[FRAME] AI 输入应包含：

- [FRAME] PR title。
- [FRAME] PR description。
- [FRAME] PR labels。
- [FRAME] Linked issues。
- [FRAME] Commit titles。
- [FRAME] Diff summary。
- [FRAME] Changed files summary。
- [FRAME] Project context。
- [FRAME] User audience。
- [FRAME] Previous release note examples，可选。

### 10.3 输出结构

[FRAME] AI 输出必须使用 JSON Schema 校验。

[FRAME] 示例字段：

```json
{
  "candidates": [
    {
      "title": "string",
      "summary": "string",
      "category": "feature | improvement | fix | breaking_change | internal | docs",
      "audience": "customer | developer | internal | support",
      "user_impact_score": "high | medium | low",
      "ai_confidence": "high | medium | low",
      "confidence_reasons": ["string"],
      "source_evidence_ids": ["string"],
      "risks": ["string"],
      "requires_human_review": true
    }
  ]
}
```

### 10.4 成本控制

[FRAME] 系统应对长 PR 先做 diff 摘要，而不是直接把完整 diff 送入 LLM。

[FRAME] 系统应缓存相同 PR 的生成结果。

[FRAME] 系统应支持快速模式和高质量模式。

[FRAME] 系统应记录每次 AI job 的 token 使用量、耗时、失败原因和重试次数。

### 10.5 反馈数据飞轮

[FRAME] 系统必须记录以下用户行为：

- [FRAME] 用户编辑了哪些 AI 文案。
- [FRAME] 用户删除了哪些候选变更。
- [FRAME] 用户恢复了哪些低置信度候选。
- [FRAME] 用户直接发布了哪些内容。
- [FRAME] 用户标记了哪些内容为不准确。

[INFERRED] 早期积累真实编辑样本可以用于 prompt 迭代、规则优化和未来模型评估。

---

## 11. 数据模型

### 11.1 核心实体

| 实体 | 说明 |
|---|---|
| [FRAME] User | 用户账户 |
| [FRAME] Workspace | 团队或组织 |
| [FRAME] Project | 一个产品或 repository 组 |
| [FRAME] RepositoryIntegration | GitHub App 安装与仓库配置 |
| [FRAME] SourceEvent | webhook 或扫描得到的原始事件 |
| [FRAME] SourceEvidence | PR、commit、issue、diff summary 等证据 |
| [FRAME] ChangeCandidate | AI 识别出的候选变更 |
| [FRAME] ChangelogPost | 已发布 changelog |
| [FRAME] AIJob | AI 任务记录 |
| [FRAME] UserActionLog | 用户反馈行为记录 |
| [FRAME] FreeToolLead | 免费工具产生的潜在用户线索 |
| [FRAME] Subscription | 订阅与额度 |

### 11.2 关键字段

#### ChangeCandidate

[FRAME] 建议字段：

- [FRAME] id。
- [FRAME] project_id。
- [FRAME] source_event_id。
- [FRAME] title。
- [FRAME] summary。
- [FRAME] category。
- [FRAME] audience。
- [FRAME] user_impact_score。
- [FRAME] ai_confidence。
- [FRAME] confidence_reasons。
- [FRAME] source_evidence_ids。
- [FRAME] status：draft / hidden / rejected / published。
- [FRAME] requires_human_review。
- [FRAME] created_by_ai_job_id。
- [FRAME] edited_by_user_id。
- [FRAME] created_at。
- [FRAME] updated_at。

#### ChangelogPost

[FRAME] 建议字段：

- [FRAME] id。
- [FRAME] project_id。
- [FRAME] title。
- [FRAME] slug。
- [FRAME] body_markdown。
- [FRAME] published_at。
- [FRAME] author_id。
- [FRAME] source_candidate_ids。
- [FRAME] version。
- [FRAME] status：draft / published / archived。

#### UserActionLog

[FRAME] 建议字段：

- [FRAME] id。
- [FRAME] user_id。
- [FRAME] project_id。
- [FRAME] target_type。
- [FRAME] target_id。
- [FRAME] action_type：edit / delete / restore / publish / reject / mark_inaccurate。
- [FRAME] before_text。
- [FRAME] after_text。
- [FRAME] created_at。

---

## 12. 技术方案原则

### 12.1 前端

[FRAME] Web App 可采用现代 React / Next.js 类框架。

[FRAME] 编辑器必须优先保证 Markdown 编辑和预览体验。

[FRAME] Dashboard 首屏应优先展示 pending candidates、quality warnings 和 publish action。

### 12.2 后端

[FRAME] 后端必须支持 webhook 接收、异步任务队列、AI job 执行、订阅额度扣减和发布页面渲染。

[FRAME] Webhook 事件必须幂等处理。

[FRAME] 每日补偿扫描必须能补齐漏掉的 merged PR。

### 12.3 安全与权限

[FRAME] GitHub App 权限应最小化。

[FRAME] 用户应能随时断开 GitHub 集成。

[FRAME] 系统不得默认存储完整敏感 diff 超过业务必要范围。

[FRAME] 系统应记录访问审计日志。

[FRAME] 私有仓库内容不应进入公开页面，除非用户主动发布。

### 12.4 可观测性

[FRAME] 系统应记录：

- [FRAME] Webhook 接收成功率。
- [FRAME] AI job 成功率。
- [FRAME] AI job 平均耗时。
- [FRAME] 每个 workspace 的 AI 成本。
- [FRAME] Quality Gate 拦截次数。
- [FRAME] 用户编辑率。
- [FRAME] 首次发布转化率。

### 12.5 技术选型决策

[FRAME] MergeEcho 技术选型遵循以下原则：低运维成本优先、Serverless 友好、适合小团队快速交付。

[FRAME] 推荐技术栈：

| 层 | 推荐方案 | 理由 |
|---|---|---|
| [FRAME] 前端框架 | Next.js (App Router) | SSR + API Routes 合一，减少部署复杂度 |
| [FRAME] 后端 API | Next.js API Routes + 独立 Worker | Webhook 接收走 API Route，AI 任务走异步 Worker |
| [FRAME] 数据库 | PostgreSQL (Supabase / Neon) | 关系模型匹配数据结构，JSON 字段支持灵活扩展 |
| [FRAME] 异步队列 | Inngest / Trigger.dev / BullMQ | AI Job 必须异步，Webhook 处理也应异步 |
| [FRAME] 认证 | NextAuth / Clerk | GitHub OAuth 开箱即用 |
| [FRAME] 支付 | Stripe | 已确认 |
| [FRAME] 部署 | Vercel (前端) + Railway / Fly.io (Worker) | 低运维成本，适合小团队 |
| [FRAME] AI | 统一 LLM 抽象层 | 不绑定具体供应商，已在 10.1 节确认 |

[FRAME] 技术选型约束：

- [FRAME] Webhook 接收后必须先持久化到数据库，再异步处理，避免处理超时导致 GitHub 重试。
- [FRAME] AI Job 必须通过异步队列执行，不得在 API 请求中同步调用 LLM。
- [FRAME] 数据库 schema 应支持多租户隔离（基于 workspace_id）。
- [FRAME] 所有第三方服务调用应有超时、重试和熔断策略。

---

## 13. 页面与信息架构

### 13.1 Marketing Website

[FRAME] 首页结构：

1. [FRAME] Hero：AI release notes from merged PRs you can trust.
2. [FRAME] 核心流程：Merge → Evidence → Draft → Review → Publish。
3. [FRAME] Trust Layer 展示：source evidence、impact score、confidence、quality gate。
4. [FRAME] 免费工具入口。
5. [FRAME] 定价。
6. [FRAME] FAQ。

[FRAME] 首页早期不应重点展示复杂 widget 或通知中心。

### 13.2 App Dashboard

[FRAME] Dashboard 核心页面：

- [FRAME] Pending Changes。
- [FRAME] Draft Changelog。
- [FRAME] Published Posts。
- [FRAME] Source Evidence。
- [FRAME] Quality Gate。
- [FRAME] Settings。
- [FRAME] Billing。

### 13.3 Public Surface

[FRAME] 公开侧包括：

- [FRAME] Public changelog page。
- [FRAME] RSS feed。
- [FRAME] Powered by MergeEcho 标识，Starter 默认显示。

---

## 14. SEO 与获客

### 14.1 非品牌 SEO 页面

[FRAME] MergeEcho 品牌名负责记忆，SEO 主要依靠非品牌关键词页面。

[FRAME] 优先页面：

- [FRAME] `/tools/github-changelog-generator`。
- [FRAME] `/tools/ai-release-notes-generator`。
- [FRAME] `/tools/pr-to-release-notes`。
- [FRAME] `/tools/conventional-commits-to-changelog`。
- [FRAME] `/github-changelog-generator`。
- [FRAME] `/ai-release-notes-generator`。
- [FRAME] `/linear-changelog-automation`，Phase 2 后。
- [FRAME] `/jira-release-notes-generator`，Phase 2 后。
- [FRAME] `/compare/shiplog-alternative`。
- [FRAME] `/compare/announcekit-alternative`。

### 14.2 免费工具获客机制

[FRAME] 免费工具必须无登录可用。

[FRAME] 生成后引导注册保存历史。

[FRAME] 生成内容默认带 Powered by MergeEcho。

[FRAME] 页面必须突出付费产品 CTA：Connect GitHub and automate every future release.

### 14.3 冷启动验证

[FRAME] 早期应手动服务 8–12 个目标用户。

[FRAME] 手动服务内容包括：接入他们的公开仓库或样本 PR，生成第一版 release notes，收集编辑反馈和付费反馈。

[FRAME] 私有 beta 钩子：Submit your repo, and we will generate your first trusted release notes manually.

[INFERRED] 先手动服务少量目标客户，比大规模冷邮件更能发现真实痛点。

---

## 15. 关键指标

### 15.1 北极星激活指标

[FRAME] 核心激活指标：用户在 7 天内发布第一篇公开 changelog。

[INFERRED] 这个指标比注册、连接 GitHub 或生成草稿更接近真实价值。

### 15.2 漏斗指标

| 阶段 | 指标 |
|---|---|
| [FRAME] 访问 | 免费工具访问量 |
| [FRAME] 试用 | 免费工具生成次数 |
| [FRAME] 注册 | 生成后注册率 |
| [FRAME] 激活 | 连接 GitHub 的比例 |
| [FRAME] 首次价值 | 生成第一批 ChangeCandidate 的比例 |
| [FRAME] 核心激活 | 7 天内发布第一篇 changelog 的比例 |
| [FRAME] 收费 | 订阅转化率 |
| [FRAME] 留存 | 30 天内第二次发布比例 |

### 15.3 质量指标

[FRAME] AI 质量指标包括：

- [FRAME] 用户直接发布率。
- [FRAME] 用户编辑率。
- [FRAME] 用户删除率。
- [FRAME] 低置信度恢复率。
- [FRAME] Quality Gate 拦截率。
- [FRAME] 用户标记不准确率。

---

## 16. 里程碑

### 16.1 Phase 0：验证与免费工具

[FRAME] 交付物：

- [FRAME] 免费生成工具页面。
- [FRAME] 基础 release note 生成 prompt。
- [FRAME] 生成后 CTA。
- [FRAME] 手动服务 8–12 个目标用户。
- [FRAME] 收集真实 PR / commit 样本和编辑反馈。

[FRAME] 通过标准：至少有目标用户愿意提交真实样本，并明确表达付费意愿或进入 private beta。

### 16.2 Phase 1：可收费 MVP

[FRAME] 交付物：

- [FRAME] GitHub App。
- [FRAME] Webhook + 补偿扫描。
- [FRAME] ChangeCandidate。
- [FRAME] Source Evidence。
- [FRAME] User Impact Score。
- [FRAME] AI Confidence。
- [FRAME] Release Quality Gate。
- [FRAME] Markdown 编辑器。
- [FRAME] Public changelog。
- [FRAME] RSS。
- [FRAME] Stripe Starter / Pro。

[FRAME] 通过标准：用户能完成连接 GitHub、生成可信草稿、编辑发布公开页面、完成订阅。

### 16.3 Phase 2：增长版

[FRAME] 交付物：widget、邮件、Slack / Discord、自定义域名、GitHub Release 同步、Markdown 导出、历史风格参考、项目级忽略规则。

[FRAME] 通过标准：付费用户 30 天内重复发布率明显高于一次性用户。

### 16.4 Phase 3：团队版

[FRAME] 交付物：团队席位、审批流、Linear / Jira、API、自定义模板、高级分析。

[FRAME] 通过标准：Team 档产生稳定付费转化。

---

## 17. MVP 验收标准

[FRAME] Phase 1 必须满足以下条件：

1. [FRAME] 用户可以安装 GitHub App。
2. [FRAME] 系统可以接收 merged PR webhook。
3. [FRAME] 系统可以生成 ChangeCandidate。
4. [FRAME] 每条 ChangeCandidate 有来源证据。
5. [FRAME] 每条 ChangeCandidate 有 User Impact Score。
6. [FRAME] 每条 ChangeCandidate 有 AI Confidence。
7. [FRAME] 发布前执行 Quality Gate。
8. [FRAME] 用户可以编辑 Markdown。
9. [FRAME] 用户可以发布公开 changelog。
10. [FRAME] 系统可以生成 RSS。
11. [FRAME] 用户可以订阅 Starter 或 Pro。
12. [FRAME] 系统记录用户编辑、删除、恢复和发布行为。

[INFERRED] 如果缺少证据链和置信度，产品会退化成普通 AI changelog generator。

---

## 18. 主要风险与对策

### 18.1 风险：AI 胡写导致用户不信任

[INFERRED] 这是最高优先级风险。

[FRAME] 对策：证据链、置信度、质量门禁、低置信度折叠、用户反馈记录。

### 18.2 风险：MVP 过大导致迟迟不能上线

[FRAME] 对策：Phase 1 只做 GitHub → AI + Trust Layer → public changelog / RSS → Stripe。

### 18.3 风险：被认为只是普通 changelog 工具

[FRAME] 对策：首页和产品内强调 trusted AI release notes、source evidence、impact scoring、quality gates。

### 18.4 风险：免费工具吸引大量低质量用户

[FRAME] 对策：免费工具只做一次性生成，持续自动化必须注册并连接 GitHub。

### 18.5 风险：AI 成本失控

[FRAME] 对策：项目数限制、AI 次数限制、diff 摘要、缓存、快速模式、高质量模式、超额计费。

### 18.6 风险：GitHub 权限引发顾虑

[FRAME] 对策：最小权限、清晰权限说明、可随时断开、私有仓库数据不默认公开。

---

## 19. 开发任务清单

### 19.1 P0 任务

[FRAME] P0 任务：

- [FRAME] 建立 marketing site 基础结构。
- [FRAME] 建立免费工具页面。
- [FRAME] 建立账户、workspace、project 数据模型。
- [FRAME] 实现 GitHub App 安装流程。
- [FRAME] 实现 GitHub webhook 接收。
- [FRAME] 实现补偿扫描。
- [FRAME] 实现 SourceEvent 和 SourceEvidence。
- [FRAME] 实现 ChangeCandidate。
- [FRAME] 实现 AI JSON Schema 输出。
- [FRAME] 实现 User Impact Score。
- [FRAME] 实现 AI Confidence。
- [FRAME] 实现 Release Quality Gate。
- [FRAME] 实现 Markdown 编辑器。
- [FRAME] 实现 public changelog。
- [FRAME] 实现 RSS。
- [FRAME] 实现 Stripe Starter / Pro。
- [FRAME] 实现 UserActionLog。

### 19.2 P1 任务

[FRAME] P1 任务：

- [FRAME] 历史 release note 风格参考。
- [FRAME] 项目级忽略规则。
- [FRAME] Markdown 导出。
- [FRAME] GitHub Release 同步。
- [FRAME] Widget。
- [FRAME] 邮件订阅。
- [FRAME] Slack / Discord。
- [FRAME] 自定义域名。

### 19.3 P2 任务

[FRAME] P2 任务：

- [FRAME] 团队席位。
- [FRAME] 审批流。
- [FRAME] Linear / Jira。
- [FRAME] API。
- [FRAME] 高级分析。
- [FRAME] 自定义模板。

---

## 20. 标准文案

### 20.1 首页 H1

[FRAME] AI release notes from merged PRs you can trust.

### 20.2 首页副标题

[FRAME] MergeEcho automatically turns merged PRs into customer-ready updates with source evidence, impact scoring, and quality gates.

### 20.3 CTA

[FRAME] Connect GitHub

[FRAME] Generate release notes for free

### 20.4 中文一句话

[FRAME] MergeEcho 把合并后的 PR 自动变成用户看得懂、能追溯来源的产品更新。

### 20.5 冷启动邮件短版

[FRAME] Subject: Your shipped changes could become customer-ready updates automatically

[FRAME] Hi {{name}},

[FRAME] I noticed your team ships regularly on GitHub. MergeEcho turns merged PRs into release notes with source evidence, impact scoring, and a quality gate before publishing.

[FRAME] If you send me 3–5 recent PRs, I can generate a sample release note for your product.

[FRAME] Best,
{{sender}}

---

## 21. v1.3 修改记录

[FRAME] v1.3 相比 v1.2 的主要修改：

1. [FRAME] 将产品核心定位从“AI 发版沟通自动化”进一步收窄为“可信 AI release notes from merged PRs”。
2. [FRAME] 将 P0 MVP 收缩为 GitHub、AI 识别、Trust Layer、公开页面、RSS 和 Stripe。
3. [FRAME] 将 widget、邮件、Slack、自定义域名、GitHub Release 同步、Linear / Jira 延后。
4. [FRAME] 新增 Trust Layer：Source Evidence、User Impact Score、AI Confidence、Release Quality Gate。
5. [FRAME] 新增 UserActionLog 反馈数据飞轮。
6. [FRAME] 新增无登录免费工具获客机制。
7. [FRAME] 修正定价限制，Pro 不再无限项目。
8. [FRAME] 移除具体模型绑定，改为 LLM Provider Abstraction。
9. [FRAME] 明确 GitHub App + Webhook 为主链路，每日扫描为补偿链路。
10. [FRAME] 明确 7 天内发布第一篇公开 changelog 为核心激活指标。
11. [FRAME] 新增 Free Tier（$0/月），1 个项目、5 次/月 AI 生成、强制水印，降低 GitHub App 安装门槛。
12. [FRAME] 新增技术选型决策章节（12.5），确定 Next.js + PostgreSQL + 异步队列 + Vercel/Railway 技术栈。

---

## 22. 最终建议

[INFERRED] MergeEcho v1.3 应把“可信”作为核心卖点。

[INFERRED] 如果只主打自动生成 changelog，MergeEcho 会进入同质化竞争。

[INFERRED] 如果主打 source evidence、impact scoring、confidence 和 quality gates，MergeEcho 才能和普通 AI changelog generator 拉开差异。

[FRAME] 推荐执行口径：

> MergeEcho is a trusted AI release notes tool that turns merged PRs into customer-ready product updates with source evidence, impact scoring, and quality gates.

[FRAME] 中文执行口径：

> MergeEcho 是一个可信 AI 发版说明工具，把合并后的 PR 自动转成用户看得懂、能追溯来源、发布前可检查的产品更新。
