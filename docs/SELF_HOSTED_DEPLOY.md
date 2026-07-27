# 自托管 Runner 自动部署（同机 VPS）

推送到 **`main`** 且 **CI 通过** 后，由装在同一台 VPS 上的 GitHub Actions Runner 执行：

```text
git fetch → 切到通过 CI 的 commit → docker compose up --build -d
```

相关文件：

- CI：`.github/workflows/ci.yml`（GitHub 云端 runner）
- 部署：`.github/workflows/deploy.yml`（本机 self-hosted runner）

## 架构

```text
开发机 push main
    → GitHub CI（ubuntu-latest）：lint / typecheck / test / build
    → 成功后触发 Deploy
    → VPS 上的 runner 在 /opt/mergeecho 拉代码并重建容器
```

数据库仍是 **Neon（外部）**；VPS 只跑 app + migrate 容器。

## 一次性准备（在 VPS 上）

### 1. 系统依赖

```bash
# Docker + Compose 插件
sudo apt-get update
sudo apt-get install -y git curl ca-certificates

# 若尚未安装 Docker，按官方文档安装：
# https://docs.docker.com/engine/install/
docker --version
docker compose version
```

建议内存 **≥ 4GB**（Next.js 镜像构建较吃资源）。

### 2. 生产代码目录

```bash
sudo mkdir -p /opt/mergeecho
sudo chown "$USER:$USER" /opt/mergeecho

# 公开仓库可用 HTTPS；私有仓库请用 SSH deploy key，或先在本机 clone 再 chown
git clone https://github.com/<YOUR_ORG>/mergeecho.git /opt/mergeecho
# 私有仓库示例：
# git clone git@github.com:<YOUR_ORG>/mergeecho.git /opt/mergeecho

# 说明：自动 Deploy 时会用 Actions 的 GITHUB_TOKEN 做 git fetch，
# 不要求 VPS 上长期保存 HTTPS 密码。首次 clone 仍需你有一次可读仓库的权限。

cd /opt/mergeecho
cp .env.production.example .env.production
# 编辑 .env.production，填入 Neon、Auth、Stripe 等全部生产密钥
nano .env.production
chmod 600 .env.production
```

先手动部署一次，确认能跑通：

```bash
cd /opt/mergeecho
docker compose -f docker-compose.prod.yml --env-file .env.production up --build -d
docker compose -f docker-compose.prod.yml ps -a
```

### 3. 安装 GitHub self-hosted runner

1. 打开仓库 → **Settings → Actions → Runners → New self-hosted runner**
2. 选 **Linux x64**，按页面命令下载并配置（**不要**用 root 跑 runner，除非你清楚风险）
3. 配置时标签（labels）请包含：

   ```text
   self-hosted, linux, mergeecho-prod
   ```

   安装向导里可追加 label：`mergeecho-prod`（`self-hosted` / `linux` 通常会自动带上）。

4. 用 **服务方式** 常驻（推荐）：

   ```bash
   cd ~/actions-runner   # 或你安装 runner 的目录
   sudo ./svc.sh install
   sudo ./svc.sh start
   sudo ./svc.sh status
   ```

5. 让 runner 用户能用 Docker（把用户换成实际跑 runner 的账号）：

   ```bash
   sudo usermod -aG docker <runner-user>
   # 重新登录或重启 runner 服务后生效
   sudo ./svc.sh stop && sudo ./svc.sh start
   ```

6. 确保 runner 用户对 `/opt/mergeecho` 有读写权限：

   ```bash
   sudo chown -R <runner-user>:<runner-user> /opt/mergeecho
   ```

在 GitHub **Runners** 列表里应看到 runner 为 **Idle**。

### 4. 可选：自定义部署目录

默认目录是 `/opt/mergeecho`。

若 clone 在别处，到仓库 **Settings → Secrets and variables → Actions → Variables** 新增：

| Name | Value 示例 |
|------|------------|
| `MERGECHO_APP_DIR` | `/home/deploy/mergeecho` |

### 5. 仓库权限

- 自托管 runner 建议 **只绑定本仓库**（安装时选 “Only this repository”）。
- 不要在同一 runner 上挂不信任的公开仓库 fork 任务。

## 日常使用

合并或推送到 `main` 后：

1. 打开 **Actions**，先看 **CI** 是否绿色  
2. CI 成功后会自动跑 **Deploy**  
3. Deploy 日志里应有 `Deploy finished` 以及容器 `ps` 输出  

手动重新部署（不改代码）：

- Actions → **Deploy** → **Run workflow**  
- 可选填写 ref（分支 / tag / SHA），留空则用当前 `main`

## 工作流行为说明

| 事件 | 行为 |
|------|------|
| push 到 `main` 且 CI 成功 | 自动部署该次 commit |
| push 到 `main` 但 CI 失败 | **不部署** |
| PR / 其他分支 | 只跑 CI，不部署 |
| 手动 `workflow_dispatch` | 立即部署（可指定 ref） |

部署目录会：

- `git fetch` + 切到目标 commit  
- `git clean` 时 **保留** `.env.production` 和 `backups/`  
- `docker compose -f docker-compose.prod.yml --env-file .env.production up --build -d`

## 故障排查

**Deploy 一直排队 / Waiting for a runner**

- Runner 离线：在 VPS 上 `sudo ~/actions-runner/svc.sh status`  
- Label 不对：必须带 `mergeecho-prod`（与 `deploy.yml` 里 `runs-on` 一致）

**权限 denied / docker.sock**

```bash
groups   # 应包含 docker
sudo usermod -aG docker "$USER"
# 重启 runner 服务
```

**missing .env.production**

在 `MERGECHO_APP_DIR` 下创建并 `chmod 600`，内容来自 `.env.production.example`。

**构建 OOM**

加大 VPS 内存，或加 swap；构建高峰会与线上服务争抢资源。

**CI 绿但 Deploy 拉到旧代码**

确认 Deploy 日志里的 SHA 与 CI 的 commit 一致；检查 `/opt/mergeecho` 的 `git remote -v` 是否指向同一仓库。

## 安全建议

1. `.env.production` 永不提交；部署脚本已排除 clean  
2. Runner 仅服务本仓库  
3. 防火墙不要对公网开放 Docker / runner 管理端口  
4. 定期 `git` + Docker 更新；监控磁盘（镜像层会增长，可偶尔 `docker image prune`）  
5. 生产密钥轮换后只需改服务器上的 `.env.production`，再手动 Run workflow 即可  

## 与手动部署的关系

未装 runner 前，仍可手动：

```bash
cd /opt/mergeecho
git pull origin main
docker compose -f docker-compose.prod.yml --env-file .env.production up --build -d
```

装好 runner 后，上述步骤由 **Deploy** workflow 自动完成。
