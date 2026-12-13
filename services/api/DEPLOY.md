# Lighthouse API 部署说明

## 当前原型范围

运行模式 `API_PROFILE=public-readonly` 只提供：

- `GET /api/health`
- `GET /api/matches?status=all|upcoming|live|completed`
- `GET /api/matches/:matchId`
- `GET /api/matches/:matchId/results`（当前只返回未发布占位）
- `GET /api/members?q=...`（公开资料列表，不包含手机号）
- `GET /api/members/:memberId`（公开资料、照片墙和空比赛统计）

此模式不挂载登录、报名、后台写入或媒体上传接口。比赛表没有数据时返回 `data: []`，不生成假比赛。

## 服务器结构

- Ubuntu 原生 PostgreSQL 17，经 PostgreSQL 官方 PGDG APT 仓库安装，systemd 管理。
- Node.js 24 LTS，直接使用上传到 `/opt/cbf1488` 的工作区代码，systemd 管理。
- Nginx 对外提供 HTTPS；Node 只监听 `127.0.0.1:1488`，PostgreSQL 只监听本机。
- 运行密钥只放 `/etc/cbf1488/production.env`，权限 `0640 root:cbf1488`。不放入代码仓库或小程序。
- 数据库结构通过 `npm run db:migrate --workspace @cbf1488/api` 版本化迁移；比赛与队员数据均通过关系表存储，没有 demo seed。只读 API 数据库账号对 `members` 使用列级授权，不可读取手机号。

## 维护

```bash
sudo systemctl status cbf1488-api
sudo journalctl -u cbf1488-api -n 100 --no-pager
sudo systemctl restart cbf1488-api
```

重新部署时更新 `/opt/cbf1488` 代码，在仓库根目录运行 `npm ci --omit=dev --workspace @cbf1488/api`，再重启服务。数据库 migration 以本机 PostgreSQL peer 方式执行：`sudo -u postgres env DATABASE_URL=postgresql:///cbf1488?host=/var/run/postgresql /usr/local/bin/node /opt/cbf1488/services/api/scripts/migrate-postgres.js`。PostgreSQL 备份使用 `pg_dump`；正式切换前需配置每日离机备份并验证恢复。

队员资料和照片迁移通过本地 Conda 环境 `cbf1488` 运行；依赖规格在 `tools/players-import/environment.yml`，源码/照片清单留在 Git 忽略的 `players_info` 与 `.local/players-import`，COS 凭据位于 Git 忽略的 `private-config`。所有 Python 命令使用 `conda run -n cbf1488 --no-capture-output python ...`，不要调用系统 Python。默认运行 `conda run -n cbf1488 --no-capture-output python tools/players-import/import_roster.py` 只校验本地源文件；`--prepare-only` 仅生成权限为 `0600` 的 PostgreSQL 导入 SQL；只有明确要上传并确认清单后才加 `--upload`。生成的 SQL 含手机号，禁止打印、提交或发送到聊天/日志。上传只写 COS 对象和 PostgreSQL 展示字段；手机号不返回给公开 API。

这不是整套迁移完成：其他路由、报名写入和管理后台需继续迁移。正式发布需遵循根目录 [RELEASE.md](../../RELEASE.md)，API 原型部署不会标为正式发布。
