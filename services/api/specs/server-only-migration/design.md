# 服务器化迁移架构草案

## 目标拓扑

```mermaid
flowchart LR
  Mini[微信小程序] -->|HTTPS api.cbf1488.cn| Nginx[Nginx / TLS]
  Browser[浏览器] -->|www/admin .cn| Nginx
  Nginx -->|127.0.0.1:1488| API[Node / Express API]
  API -->|私有连接| PG[(PostgreSQL 关系表)]
  API -->|受控上传/删除| COS[(COS 对象存储)]
  Mini -->|图片/视频| CDN[cdn.cbf1488.cn 腾讯 CDN]
  Browser -->|图片/视频| CDN
  CDN --> COS
```

API、数据库、Nginx 和管理/介绍站静态文件由当前 Lighthouse VM 承载。小程序仍由微信平台分发。COS/CDN 留在腾讯云独立产品中：媒体不占用 40 GB 系统盘，CDN 继续从 COS 回源。CDN 是边缘网络，不等于在 VM 上运行一个服务。

## 当前已知状态

- 服务器：Ubuntu 22.04，2 vCPU、约 1.9 GiB RAM、40 GB 系统盘；Nginx 已安装并代理 `api.cbf1488.cn` 到 `127.0.0.1:1488`。
- 服务器尚无 Node.js、PostgreSQL 或 Docker；当前 API 上游未启动，因此 HTTPS 已能完成 TLS，但 `/api/health` 暂返 502。
- 腾讯轻量防火墙已开放 80/443；数据库端口不应对公网开放。
- API 与 CDN 证书在腾讯云控制台已开启自动续费。证书目前未托管到 Nginx，因此续期后仍要按运维步骤更新服务器证书文件并 reload Nginx；是否能由控制台自动部署需以后确认。
- 代码当前仍包含 CloudBase 小程序 SDK/事件函数、CloudBase PG Repository 和 CloudBase Storage 适配；`.com` 与 `.cn` 域名引用并存。

## 运行方式：主机原生服务

默认生产方案为 **Nginx + Ubuntu 原生 PostgreSQL + Node.js API**，均由 systemd 管理；部署时把源码/构建产物传到服务器，安装依赖并重启 API 服务。不需要 Docker 或 Compose，也不需要容器镜像仓库。建议从 PostgreSQL 官方 PGDG APT 仓库安装 PostgreSQL 17，与当前本地 Compose 配置的主版本保持一致；固定主版本并按计划升级。[PostgreSQL 官方 Ubuntu 安装说明](https://www.postgresql.org/download/linux/ubuntu/)

这台服务器只有一个主要业务和低并发，原生服务少一层容器配置，排查日志、升级和备份更直接。Docker/Compose 仍是可选工具，适合需要容器隔离、统一本地/生产环境或一键重建时采用；它不是 PG 的必要条件。仓库当前 `services/api/docker-compose.yml` 是本地开发用 PG 17 配置，含演示密码，不作为生产配置使用。无论哪种运行方式，表结构都由版本化 SQL migrations 管理。

Nginx 对外只提供 80/443。PostgreSQL 监听回环接口，不开放 5432；API 监听 `127.0.0.1:1488`，由 Nginx 反代。小程序需要公网 HTTPS 访问 API，所以 API 域名必须可从互联网访问；“自己使用”意味着预期流量很低，不意味着 API 可只留在本地。

## PostgreSQL 关系模型草案

放弃 `app_documents(collection,id,data jsonb)` 作为业务主存储。逐表字段、外键、唯一约束、索引和需要用户确认的业务取舍见 [schema.md](./schema.md)。主要实体覆盖账号/角色/同意、显式绑定请求、队员、比赛/报名、比赛结果/队伍/球员数据、账务流水、COS 媒体引用。保留现有字符串 ID，并在 API 层映射 snake_case 数据库字段到目前的小程序/后台字段。统计类字段优先从报名、结果、账务流水计算；若为列表性能加缓存，缓存不得成为第二份事实来源。

## 认证、媒体与客户端

- 小程序改用原生 `wx.login`，将 code 和手机号授权凭证直接提交给统一 API；AppSecret 只放在服务器 root-only 环境文件中。API 签发会话令牌，管理员与队员角色从 PG 读取。
- 删除小程序 CloudBase JS SDK、函数转发入口和 CloudBase 静态资源地址。管理后台及小程序都直接请求 `https://api.cbf1488.cn`。
- API 的媒体适配由 CloudBase Storage 替换为 COS。旧图片和后续球员照片/视频归档到 COS，PG 只保存对象键和必要元数据；客户端访问使用 `cdn.cbf1488.cn`。首版由 API 校验并流式上传到 COS，避免把长期密钥发给客户端；以后需要更大视频时再评估有时限、路径受限的直传签名。
- 管理后台和介绍站构建物由 Nginx 从服务器目录提供；图片/视频继续由 COS + CDN 提供。

## 数据迁移与切换

1. 只读盘点 CloudBase `app_documents` 中所有集合及对象存储文件，导出到 Git 忽略的私有目录；保留原始备份及校验摘要。
2. 创建版本化关系表 migration，编写可重复运行的转换/导入脚本：拆分嵌套报名、比分/队伍/球员统计、余额流水和账号绑定；把媒体复制到 COS 并重写对象键。
3. 在服务器启动 PostgreSQL 与新 API，使用导入数据验证行数、外键、金额汇总、报名名额、登录和媒体 URL。
4. 先用测试/体验流量验证；正式切换时做最终增量导出，暂时停止旧写入，核对后切换客户端 API 域名与微信合法域名。
5. 保留旧 CloudBase 环境只读作为短期回滚来源。确认稳定、备份可恢复后，再单独退役其函数、PG 和 Storage。

## 运行与安全

- `/etc/cbf1488/production.env` root-only；只放 PG 口令、WeChat AppSecret、JWT 密钥、COS 最小权限密钥等，不进仓库。
- 不公开 PostgreSQL 5432；API 不公开 1488；只经 Nginx 80/443 提供服务。
- 每日 `pg_dump` 备份到私有 COS，设保留期，并定期做恢复演练。媒体本身留在 COS；服务器磁盘不存业务上传原件。
- 切换小程序时检查并补齐微信公众平台合法域名：`https://api.cbf1488.cn` 用于 request，`https://cdn.cbf1488.cn` 按实际使用配置 download/upload；由用户在控制台完成，我提供逐步操作说明。
- 这是一台单机，API/PG 同机意味着单点故障；离机备份能保护数据，但不能消除停机风险。
