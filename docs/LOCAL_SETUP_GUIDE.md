# MergeEcho 本地试用与完整流程指南

本文档说明如何在本地运行 MergeEcho，并完成：

```text
GitHub 登录 → 创建项目 → 连接仓库 → 合并 PR → 自动生成候选 → 编辑 → 发布 Changelog
```

## 一、先判断你要测试哪种功能

### 只试用免费工具

不需要配置 GitHub OAuth App、GitHub App 或 Webhook。

启动项目后访问：

```text
http://localhost:3000/tools
```

手动粘贴 PR 标题、描述或 commits，然后点击 `Generate Release Notes`。

免费工具目前提供三种输入方式：

1. `Release Notes Generator`：适合混合粘贴 PR 标题、描述、变更列表或 commit 列表。
2. `PR to Release Notes`：粘贴单个 PR 的标题和描述，生成面向客户、开发者或内部团队的版本。
3. `Conventional Commits to Changelog`：粘贴 `feat:`、`fix:`、`perf:` 等 conventional commits；工具会按功能、修复、性能改进等分组。

还可以单独打开：

```text
http://localhost:3000/tools/github-changelog-generator
```

三个可直接分享的工具地址分别是：

```text
http://localhost:3000/tools/ai-release-notes-generator
http://localhost:3000/tools/pr-to-release-notes
http://localhost:3000/tools/conventional-commits-to-changelog
```

在此页粘贴公开 PR 地址，例如：

```text
https://github.com/owner/repository/pull/123
```

MergeEcho 仅通过 GitHub 的公开 API 读取该 PR 的标题、描述和标签。私有仓库不会被此免费工具读取；请改为手动粘贴 PR 内容，或完成 GitHub App 连接后使用完整自动化流程。

免费工具不要求登录，也不会把输入保存到 MergeEcho 数据库。生成结果包含 `Powered by MergeEcho` 标识；点击结果页的 `Connect GitHub to automate this` 可以进入完整的自动化产品。

### 测试完整自动化流程

需要配置：

- GitHub OAuth App：用于登录 MergeEcho
- GitHub App：用于访问仓库和监听 PR
- Webhook 公网地址：让 GitHub 能访问本地服务
- Inngest 本地服务：处理异步任务

本地完整流程不等于正式上线，所有页面仍然运行在 `localhost:3000`。

## 二、启动本地基础服务

### 数据库策略（重要）

| 环境 | 数据库 | 配置文件 |
|------|--------|----------|
| **本地开发** | 本机 PostgreSQL 或 `docker compose` | `.env` |
| **生产上线** | [Neon](https://console.neon.tech) 托管 Postgres | `.env.production` |

本地 **不要** 把 Neon 连接串写进 `.env`，避免开发误连生产库。生产配置见 `docs/PRODUCTION_SETUP.md` §4。

当前开发环境实际使用的是本机 PostgreSQL，而不是 Docker：

```text
数据库：PostgreSQL 14.23
地址：127.0.0.1:5432
数据库名：mergeecho
```

项目 `.env` 已经指向这个本机数据库。先检查数据库是否正在运行：

```bash
pg_isready -h 127.0.0.1 -p 5432
```

如果看到 `accepting connections`，就不需要启动 Docker PostgreSQL。

在项目根目录执行：

```bash
cd /home/michael/project/mergeecho
npm run db:push
npm run dev
```

打开：

```text
http://localhost:3000
```

当前 `.env` 使用的数据库连接目标是：

```text
postgresql://<本机用户名>:<密码>@127.0.0.1:5432/mergeecho
```

不要把上面的占位符直接复制进 `.env`，保留项目中已经配置好的 `DATABASE_URL` 即可。

如果你的机器没有本机 PostgreSQL，才使用 Docker 作为备用方案：

```bash
docker compose up -d
npm run db:push
```

Docker 方案使用 `docker-compose.yml` 中定义的 PostgreSQL 16 容器。不要同时启动 Docker PostgreSQL 和本机 PostgreSQL，否则可能发生 5432 端口冲突。

如果只测试免费工具，数据库启动后执行到 `npm run dev` 就可以使用。

## 三、配置 `.env`

项目根目录已有 `.env.example`。如果还没有 `.env`，执行：

```bash
cp .env.example .env
```

本地完整流程至少需要配置：

```env
# 保留当前 .env 中已经可用的数据库连接，不要直接复制下面的占位符
DATABASE_URL="postgresql://<本机用户名>:<密码>@127.0.0.1:5432/mergeecho?schema=public"
NEXT_PUBLIC_APP_URL=http://localhost:3000

AUTH_SECRET="这里填随机字符串"
AUTH_GITHUB_ID="这里填 GitHub OAuth App 的 Client ID"
AUTH_GITHUB_SECRET="这里填 GitHub OAuth App 的 Client Secret"

GITHUB_APP_ID="这里填 GitHub App ID"
GITHUB_APP_SLUG="你的 GitHub App slug"
GITHUB_APP_PRIVATE_KEY="这里填完整的 PEM 私钥"
GITHUB_WEBHOOK_SECRET="这里填 Webhook 密钥"

# 可选。推荐使用 DeepSeek（兼容 OpenAI 格式）
DEEPSEEK_API_KEY=""
# OPENAI_API_KEY=""  # 备选
DEFAULT_AI_MODEL="deepseek-chat"
DEFAULT_AI_MODEL="gpt-4o-mini"

# Stripe：测试模式使用 sk_test_ 和测试 Price ID；上线时使用 live 值。
STRIPE_SECRET_KEY=""
STRIPE_WEBHOOK_SECRET=""
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=""
STRIPE_STARTER_MONTHLY=""
STRIPE_STARTER_YEARLY=""
STRIPE_PRO_MONTHLY=""
STRIPE_PRO_YEARLY=""
STRIPE_TEAM_MONTHLY=""
STRIPE_TEAM_YEARLY=""

# Sentry (for full production error monitoring - get DSN from Sentry dashboard)
SENTRY_DSN=""
NEXT_PUBLIC_SENTRY_DSN=""
```

生成 `AUTH_SECRET`：

```bash
openssl rand -base64 32
```

修改 `.env` 后必须重启开发服务器：

```text
Ctrl + C
npm run dev
```

## 四、创建 GitHub OAuth App

GitHub OAuth App 只负责登录，不负责 Webhook。

1. 打开 [GitHub Developer Settings](https://github.com/settings/developers)。
2. 进入 `OAuth Apps`。
3. 点击 `New OAuth App`。
4. 填写：

```text
Application name:
MergeEcho Local

Homepage URL:
http://localhost:3000

Authorization callback URL:
http://localhost:3000/api/auth/callback/github
```

5. 创建应用。
6. 复制 `Client ID`，填入 `.env` 的 `AUTH_GITHUB_ID`。
7. 点击 `Generate a new client secret`，填入 `AUTH_GITHUB_SECRET`。

OAuth App 页面没有 Webhook URL，不需要填写。

## 五、创建 GitHub App

GitHub App 用于访问目标仓库、读取 PR 内容并接收合并事件。

1. 打开 [GitHub Apps 设置](https://github.com/settings/apps)。
2. 点击 `New GitHub App`。
3. 填写基础信息：

```text
GitHub App name:
MergeEcho

Homepage URL:
http://localhost:3000

Setup URL:
http://localhost:3000/api/github/callback
```

`Setup URL` 用于安装 GitHub App 后跳回 MergeEcho。它不是 OAuth callback URL。

### Repository permissions

设置为只读：

```text
Contents: Read-only
Issues: Read-only
Metadata: Read-only
Pull requests: Read-only
```

### Subscribe to events

勾选：

```text
Pull request
```

### 安装范围

个人测试时选择：

```text
Only on this account
```

如果后续要让其他组织使用，再考虑选择 `Any account`。

创建 GitHub App 后：

1. 复制 `App ID`，填入 `GITHUB_APP_ID`。
2. 从 App 地址中获取 slug。例如：

```text
https://github.com/apps/mergeecho
```

对应：

```env
GITHUB_APP_SLUG=mergeecho
```

3. 在页面底部点击 `Generate a private key`。
4. 下载 `.pem` 文件。
5. 将完整 PEM 内容填入 `GITHUB_APP_PRIVATE_KEY`，必须包含：

```text
-----BEGIN RSA PRIVATE KEY-----
...
-----END RSA PRIVATE KEY-----
```

当前项目建议直接使用完整 PEM 内容，不要只填文件路径，也不要只填 base64 字符串。

## 六、配置本地 Webhook

GitHub 的服务器无法直接访问 `localhost`，因此完整自动化测试需要一个公网隧道。

不一定必须使用 ngrok，可以使用：

- ngrok
- Cloudflare Tunnel
- LocalTunnel
- 其他能转发到本机 3000 端口的工具

### 方案 A：使用 ngrok

另开一个终端执行：

**重要**：如果你装了 Clash、V2Ray、Shadowsocks 等代理工具，系统会自动设置 `http_proxy` / `ALL_PROXY` 环境变量，导致 ngrok 启动失败（ERR_NGROK_9009 或直接无法启动）。

**必须用下面命令启动（清掉所有代理变量）：**

```bash
http_proxy= https_proxy= HTTP_PROXY= HTTPS_PROXY= ALL_PROXY= all_proxy= ngrok http 3000
```

或者更彻底的：

```bash
env -u http_proxy -u https_proxy -u HTTP_PROXY -u HTTPS_PROXY -u ALL_PROXY -u all_proxy ngrok http 3000
```

启动成功后你会看到类似：

```text
https://gabriele-semianatomical-gaugeably.ngrok-free.dev
```

把这个地址用于下面两个地方。

把 ngrok 给你的 https 地址填入 GitHub App 设置（**两个地址都要填**）：

**Webhook URL**：

```text
https://gabriele-xxx.ngrok-free.dev/api/webhook/github
```

**Setup URL**（往下翻找 "Setup URL" 或 Post installation 部分）：

```text
https://gabriele-xxx.ngrok-free.dev/api/github/callback
```

（注意：免费 ngrok 每次重启域名都会变，需要重新更新 GitHub App 设置里的这两个 URL）

### 方案 B：使用 Cloudflare Tunnel

另开一个终端执行：

```bash
cloudflared tunnel --url http://localhost:3000
```

假设它生成：

```text
https://abc123.trycloudflare.com
```

那么 Webhook URL 填：

```text
https://abc123.trycloudflare.com/api/webhook/github
```

### GitHub App Webhook 设置

回到 GitHub App 设置页：

```text
Active: 勾选
Content type: application/json
Webhook URL: 你的公网地址/api/webhook/github
```

生成一个 Webhook 密钥：

```bash
openssl rand -hex 32
```

将同一个密钥填入 GitHub 和项目 `.env`：

```env
GITHUB_WEBHOOK_SECRET=同一个密钥
```

隧道地址变化后，需要同步修改 GitHub App 的 Webhook URL。

## 七、启动 Inngest 本地服务

Webhook 收到合并事件后，MergeEcho 通过 Inngest 异步读取 PR、创建证据并生成候选。

另开一个终端执行：

```bash
cd /home/michael/project/mergeecho
npx inngest-cli@latest dev -u http://localhost:3000/api/inngest
```

本地测试时通常不需要填写 `INNGEST_EVENT_KEY` 和 `INNGEST_SIGNING_KEY`。

完整测试通常需要保持以下服务运行：

```text
终端 1：Docker PostgreSQL
终端 2：npm run dev
终端 3：Inngest dev
终端 4：ngrok 或 Cloudflare Tunnel
```

## 八、在 MergeEcho 中安装并连接仓库

1. 打开：

```text
http://localhost:3000/login
```

2. 点击 `Continue with GitHub`。
3. 登录 GitHub。
4. 在 Dashboard 创建 Workspace。
5. 打开自动创建的 Project。
6. 进入 `GitHub Repositories`。
7. 点击 `Install GitHub App & Connect Repo`。
8. 在 GitHub 安装页面选择刚创建的仓库。
9. 安装完成后回到 MergeEcho。
10. 在 `Add repositories` 中，从 GitHub App 可访问的仓库列表选择目标仓库。
11. 点击 `Connect selected repo`。

如果 GitHub 未返回仓库列表，可以展开 `Connect manually instead`，输入仓库全名：

```text
用户名/仓库名
```

例如：

```text
michael/mergeecho-demo
```

仓库连接后，点击每个仓库下的 `Configure filters and rules` 可以设置：

- 来源：已合并 PR 或直接提交到监控分支；
- 要监听的分支；
- 必须具备的 PR 标签；
- PR 标题或描述中包含时应忽略的关键词。

这些规则会在所选来源的变更进入 AI 生成流程前执行。选择“直接提交到分支”后，需要在 GitHub App 设置中订阅 `Push` 事件。

仓库名必须使用 `owner/repository` 格式，不能填写完整 URL。

## 九、测试自动生成

在已连接的 GitHub 仓库中：

按仓库来源模式测试：

1. 已合并 PR：新建分支、修改并提交、创建 Pull Request，然后合并。
2. 直接提交：向监控分支（例如 `main`）直接推送一次提交。

测试 PR 可以使用：

```text
标题：
feat: Add team export

描述：
Users can now export their project data as CSV.
```

合并后，流程是：

```text
GitHub Webhook（Pull request 或 Push）
→ /api/webhook/github
→ Inngest
→ 读取 PR、commits 和文件变更
→ 创建 Source Evidence
→ 生成 Change Candidate
→ 出现在 Pending Changes
```

回到项目 Overview 页面，在 `Pending Changes` 查看结果。

### 查看 Webhook 与自动化状态

项目 Overview 页的 `Automation health` 会显示最近的 GitHub Webhook 和补偿扫描事件：

- `Queued`：事件已保存，等待异步任务处理；
- `Processing`：正在读取 GitHub PR 和生成候选；
- `Completed`：候选已生成；
- `Ignored`：PR 不符合分支、标签或忽略关键词规则；
- `Failed`：处理失败，页面会显示失败原因。

对于 `Failed` 事件，Workspace Owner 或 Admin 可以点击 `Retry processing`。系统会清除该失败事件留下的候选和证据，然后使用同一个 PR 重新处理；已完成或被忽略的事件不能手动重跑。

## 十、编辑并发布 Changelog

在 `Pending Changes` 区域：

1. 修改标题和摘要，点击 `Save Edit`。
2. 如果两条候选实际属于同一个更新，勾选它们并点击 `Merge selected`；合并后的第一条保留，其余候选会隐藏。
3. 如果 AI 内容不准确，可以填写可选原因并点击 `Inaccurate`。该候选会隐藏、记录反馈，并且不能被加入发布批次；需要时可点击 `Restore` 恢复。
4. 在 `Release batch candidates` 中点击 `Add to release`，将候选插入 Markdown 并关联到当前草稿。
5. 填写 Release Title 和可选 Version，例如 `v1.4.0`。
6. 选择 Tone 和 Audience，点击 `Generate AI Copy`，或者直接手动编辑 Markdown。
7. 点击 `Save Draft`。保存时系统会记录当前草稿关联的候选列表。
8. 点击 `Publish Draft to Public Changelog`。

发布时，Quality Gate 只检查当前发布批次中关联的候选；其他尚未选择的待处理候选不会阻止本次发布。发布成功后，当前批次的候选会标记为已发布。

### 管理多个发布批次

在 `Release batches` 中可以点击 `New release batch` 创建多个并行草稿，例如一个用于本周补丁、一个用于下周的大版本。

- 点击批次标签可切换当前编辑的草稿。
- 同一条候选只能属于一个草稿批次；已被其他草稿占用的候选不会出现在当前草稿可选列表中。
- 每个草稿有独立的标题、版本、Markdown 内容和候选关联。

### 定时发布与撤回

选中一个草稿后：

1. 在 `Publish at` 选择未来时间。
2. 点击 `Schedule publish`。
3. Inngest 每 5 分钟检查到期草稿，并运行与立即发布相同的 Quality Gate。

如果定时发布失败，系统会取消该计划并在草稿上显示失败原因。修复后可以重新安排时间或立即发布。

已发布的版本可以在 `Published Releases` 中点击 `Archive / retract`，它会立即从公开 Changelog 和 RSS 中移除；需要恢复时，在 `Archived Releases` 中点击 `Restore to public changelog`。

### Stripe 订阅与 AI 额度

在 Stripe Dashboard 的测试模式或生产模式中，创建 Starter、Pro、Team 的月付和年付 Price，并将六个 Price ID 填入 `.env` 对应的 `STRIPE_*` 变量。未填写 Price ID 时，产品会明确提示 Checkout 尚未配置，而不会把用户带到无效支付页。

用户登录并创建 Workspace 后，可以在 `/pricing` 选择月付或年付并进入 Stripe Checkout。`/dashboard/billing` 提供：

- 当前套餐、订阅状态和剩余 AI 次数；
- 额度使用进度，以及使用超过 80% 或用尽时的提醒；
- Stripe Customer Portal 入口，用于管理付款方式、升级、降级或取消订阅。

AI 额度按 `billingCycleStart` 的月度周期自动滚动重置；失败的 AI 请求会返还已预留的次数。使用 Customer Portal 前，需要先在 Stripe Dashboard 启用 Customer Portal。

发布成功后，项目页面会显示公开链接，格式为：

```text
http://localhost:3000/changelog/你的项目slug
```

RSS 地址：

```text
http://localhost:3000/changelog/你的项目slug/rss.xml
```

## 十一、常见问题排查

### 登录时报 `MissingSecret`

检查 `.env` 是否有：

```env
AUTH_SECRET=...
```

修改后重启 `npm run dev`。

### GitHub App 安装失败

检查：

- `GITHUB_APP_ID` 是否正确。
- `GITHUB_APP_SLUG` 是否与 App URL 一致。
- `GITHUB_APP_PRIVATE_KEY` 是否包含完整 PEM 内容。
- `Setup URL` 是否为 `http://localhost:3000/api/github/callback`。
- 当前登录的 GitHub 账号是否有目标仓库权限。

### 仓库无法连接

检查：

- GitHub App 是否安装到了目标仓库。
- 仓库是否使用 `owner/repository` 格式。
- GitHub App 是否有 Contents、Metadata、Pull requests 读取权限。
- 是否输入了正确的仓库名称。

### 合并 PR 后没有候选内容

按顺序检查：

1. ngrok、Cloudflare Tunnel 或其他隧道是否仍在运行。
2. Webhook URL 是否为公网地址加 `/api/webhook/github`。
3. GitHub App 的 `Recent Deliveries` 是否收到事件。
4. `GITHUB_WEBHOOK_SECRET` 是否与 GitHub App 中一致。
5. Inngest 本地服务是否正在运行。
6. PR 是否真的合并，而不是只关闭。
7. GitHub App 是否已安装到该仓库。

如果状态显示 `Failed`，先根据 Automation health 中的错误信息修复配置（例如 GitHub App 私钥、OpenAI Key 或 Inngest），再点击 `Retry processing`。

### AI 内容质量较简单

如果没有配置 `DEEPSEEK_API_KEY` 或 `OPENAI_API_KEY`，项目会使用 Mock AI。配置真实 API Key 后重启开发服务器即可。

### GitHub Webhook 返回 500

检查 `.env` 是否有：

```env
GITHUB_WEBHOOK_SECRET=...
GITHUB_APP_ID=...
GITHUB_APP_PRIVATE_KEY=...
```

## 十二、停止本地服务

在各个终端按：

```text
Ctrl + C
```

停止开发服务器、Inngest 和公网隧道。

如果使用的是 Docker PostgreSQL，停止容器：

```bash
docker compose down
```

当前开发环境使用的是本机 PostgreSQL，不需要执行 `docker compose down`；停止开发服务器即可，数据库可以继续作为本机服务运行。

## 十三、安全提醒

- 不要把 `.env` 提交到 GitHub。
- 不要公开 GitHub App Private Key。
- 不要把 Webhook Secret 发给别人。
- 本地隧道地址只用于测试。
- 正式上线前需要使用生产环境域名、生产数据库、Stripe live mode 和数据库备份。
