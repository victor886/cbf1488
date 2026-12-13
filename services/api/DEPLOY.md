# Lighthouse API 部署说明

## 当前原型范围

运行模式 `API_PROFILE=matches-readonly` 只提供：

- `GET /api/health`
- `GET /api/matches?status=all|upcoming|live|completed`
- `GET /api/matches/:matchId`
- `GET /api/matches/:matchId/results`（当前只返回未发布占位）

此模式不挂载登录、报名、后台写入或媒体上传接口。比赛表没有数据时返回 `data: []`，不生成假比赛。

## 服务器结构

- Ubuntu 原生 PostgreSQL 17，经 PostgreSQL 官方 PGDG APT 仓库安装，systemd 管理。
- Node.js 24 LTS，直接使用上传到 `/opt/cbf1488` 的工作区代码，systemd 管理。
- Nginx 对外提供 HTTPS；Node 只监听 `127.0.0.1:1488`，PostgreSQL 只监听本机。
- 运行密钥只放 `/etc/cbf1488/production.env`，权限 `0640 root:cbf1488`。不放入代码仓库或小程序。
- 数据库结构通过 `npm run db:migrate --workspace @cbf1488/api` 版本化迁移；此次原型只建比赛列表需要的关系表，没有 demo seed。

## 维护

```bash
sudo systemctl status cbf1488-api
sudo journalctl -u cbf1488-api -n 100 --no-pager
sudo systemctl restart cbf1488-api
```

重新部署时更新 `/opt/cbf1488` 代码，在仓库根目录运行 `npm ci --omit=dev --workspace @cbf1488/api`，再重启服务。数据库 migration 以本机 PostgreSQL peer 方式执行：`sudo -u postgres env DATABASE_URL=postgresql:///cbf1488?host=/var/run/postgresql /usr/local/bin/node /opt/cbf1488/services/api/scripts/migrate-postgres.js`。PostgreSQL 备份使用 `pg_dump`；正式切换前需配置每日离机备份并验证恢复。

这不是整套迁移完成：其他路由、关系表、COS 上传和管理后台需继续迁移。正式发布需遵循根目录 [RELEASE.md](../../RELEASE.md)，API 原型部署不会标为正式发布。
