# 统一 Node API

Node.js + Express 服务同时提供小程序 H5 与管理后台所需的身份、权限、比赛、报名、出勤、队员和充值能力。业务校验和数据库访问只在本工程维护，前端不直接连接数据库。

## Lighthouse 只读 API 原型

第一步已改为在 Lighthouse 上运行 Node.js API + PostgreSQL 原生关系表。`API_PROFILE=public-readonly` 开放健康检查、比赛只读查询和队员公开资料列表/详情；没有创建、报名、管理或登录路由。没有比赛时返回空比赛列表，队员页面只显示已核对的资料，不自动播种演示数据。

服务器直接接收代码，由 systemd 管理 Node；PostgreSQL 通过 Ubuntu APT/PGDG 包安装，由 systemd 管理。Docker/Compose 不参与生产运行。版本化 migration 建立 `members`、`member_media`、`media_assets`、`matches`、`match_tags` 和 `match_signups` 关系表，未创建 JSONB 文档存储。详见 [Lighthouse 部署说明](./DEPLOY.md) 和 [服务器迁移规格](./specs/server-only-migration/).

这是静态展示的第一步：其他认证、报名写入、管理端和完整赛果 API 仍需按迁移规格逐项接入 PostgreSQL。

其他 CloudBase 脚本和适配器目前仍留在仓库，Lighthouse 原型启动路径不会加载它们；后续迁移会逐步移除业务运行依赖。

## API 范围

| 路由 | 用途 |
|---|---|
| `GET /api/health` | 服务健康状态和存储模式 |
| `GET /api/members?q=...` | 队员公开资料列表；不返回手机号、余额等私密字段 |
| `GET /api/members/:id` | 队员公开资料、照片墙和当前统计 |
| `/api/auth/*` | 微信手机号验证、队员绑定与当前会话 |
| `/api/matches` | 比赛查询、详情、报名/取消 |
| `GET /api/matches/:id/results` | 已公开比赛结果 |
| `/api/leaderboard` | 月份、赛季与总出勤统计 |
| `/api/members`、`/api/me/profile` | 公开队员资料和本人资料 |
| `/api/admin/*` | 完整 API 模式中的比赛、队员、充值及媒体管理；只读原型不挂载此路由 |

公开队员资料不包含手机号、余额和流水。报名名额、截止时间、重复报名和角色权限由服务端校验。

`GET /api/me/records` 提供本人缴费、出勤、已公布冠军荣誉及所报名比赛照片；未绑定队员账号没有这些私有记录权限。

## PostgreSQL 与部署

版本化 SQL migration 位于 `db/migrations/`，通过 `npm run db:migrate --workspace @cbf1488/api` 执行。当前服务器只读原型使用原生 `pg` 连接 Lighthouse 本机 PostgreSQL；无 JSON 文档表、无演示数据播种。生产部署按 [DEPLOY.md](./DEPLOY.md) 直接上传代码并用 systemd 管理 Node API。

之前 CloudBase 测试代码及迁移记录留作历史参考；新的 Lighthouse API profile 不调用 CloudBase SDK、云函数、PG REST 或 Storage。队员头像和照片由本地导入工具上传到 COS；之后会把小程序上传、登录、报名写入和管理接口逐步迁进同一套 PostgreSQL/API。

环境变量模板见 [.env.example](./.env.example)，业务状态与数据边界见 [DESIGN.md](./DESIGN.md)。
