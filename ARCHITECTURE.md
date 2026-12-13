# CBF1488 工程架构

截至 2026-12-13，生产主线已从 CloudBase 转到轻量服务器；迁移仍在进行中。

## 工程边界

| 工程 | 路径 | 职责 | 主要技术 |
|---|---|---|---|
| 微信小程序 | `apps/mini-program` | 原生页面、微信登录与用户交互 | WXML / WXSS / JavaScript |
| 管理后台 | `apps/admin-web` | PC 管理界面 | Expo / React Native Web |
| 统一 API | `services/api` | 业务规则、鉴权、关系数据读写 | Node.js / Express / PostgreSQL |

所有新业务规则进入统一 API。小程序和管理后台不直接访问 PostgreSQL。服务器使用原生 PostgreSQL，不依赖 Docker Compose。

## 当前生产链路

```mermaid
flowchart LR
  Mini[微信小程序] -->|HTTPS JSON| API[api.cbf1488.cn<br/>Node.js + systemd]
  API --> PG[轻量服务器本机 PostgreSQL]
  Mini -->|图片请求| CDN[cdn.cbf1488.cn]
  CDN --> COS[腾讯云 COS]
```

- Lighthouse Ubuntu 服务器运行 Node API 和 PostgreSQL；Nginx 终止 HTTPS。API 和数据库仅在本机端口监听。
- PostgreSQL 使用关系表，迁移文件位于 `services/api/db/migrations/`；当前 API 运行 `API_PROFILE=public-readonly`。
- COS 保存球员图片，CDN 域名为 `cdn.cbf1488.cn`。文件先由受控导入工具上传，业务 API 只返回 CDN URL。
- 当前生产 API 提供只读比赛与球员查询。比赛表目前为空；不要因此创建假比赛或样例球员。
- 已导入 17 名球员和 68 张个人照片；头像、照片大图和缩略图合计 153 个 COS 对象。缺失资料清单为 `players_info/processed/未录入名单.md`，原始球员文件不进入 Git。
- 公开接口不返回手机号。数据库只读 API 角色对 `members.phone` 没有 SELECT 权限。缺失的球衣位置保持空值，不推测补全。

## 小程序请求边界

- 公开读取由 `apps/mini-program/utils/cloud-api.js` 调用 `utils/api-config.js` 中的 `https://api.cbf1488.cn`。
- 球员列表与详情：`GET /api/members`、`GET /api/members/:memberId`。列表只加载头像，详情读取照片墙。
- 图片由 `https://cdn.cbf1488.cn` 提供。微信后台必须配置 `api.cbf1488.cn` 为 request 合法域名、`cdn.cbf1488.cn` 为 downloadFile 合法域名；本机 `urlCheck: false` 不代表真机/体验版已经通过。
- 其他尚未迁移的登录、写入和管理动作仍可能走旧 CloudBase 适配。迁移完成前保留旧实现和云端数据；不要再向 CloudBase 增加新业务功能，也不要擅自删除现有资源。

## 本地开发工具

### Conda / Python

- 环境名：`cbf1488`，Python 3.12。机器上的环境路径为 `/Users/jamesli/miniconda3/envs/cbf1488`。
- Python 照片校验、COS 上传和数据辅助工具统一通过 `conda run -n cbf1488 --no-capture-output python ...` 执行。
- 可重建环境：`conda env create -f tools/players-import/environment.yml`；已有环境更新：`conda env update -n cbf1488 -f tools/players-import/environment.yml`。
- Conda 不负责 Node/npm，也不托管微信开发者工具 GUI。Node 工程使用仓库锁文件和 npm；微信工具是独立的 macOS 应用。
- 绝不在命令输出中展示 `.local/players-import/players-import.sql` 或云凭据。导入 SQL 包含手机号，且已由 Git ignore 保护。

### 微信开发者工具

- Apple Silicon Nightly 已安装到 `/Applications/WeChat Developer Tools Nightly.app`，稳定版保留在原位置。当前安装版本为 `2.01.2601082`，来自[微信官方 Nightly 下载页](https://developers.weixin.qq.com/miniprogram/dev/devtools/nightly_backup.html)；安装包 Apple Developer ID 签名、macOS 公证和 DMG 校验均通过。
- Nightly 是小程序专用编译器/IDE：可打开项目、运行模拟器、检查 Console/Network、预览并上传开发版本。它不运行在 Conda 环境中。
- 仓库根目录的 `project.config.json` 把 `apps/mini-program/` 指定为源码目录；导入项目时优先打开仓库根目录。
- 安装后仍需在开发者工具扫码登录。Nightly 自动化命令 `wechatide` 当前未安装/未出现在本机 PATH；在它可用前，不要声称已完成自动模拟器验证或体验版上传，也不要猜命令参数。
- 体验版上传前先确认代码已提交并推送、对应 API 已部署、合法域名配置正确、目标 AppID 正确。每次记录开发版本号、上传结果和真机验证情况；代码部署、开发版本上传、设为体验版、提交审核是不同状态。

## 安全和发布

- `.env`、微信上传私钥、腾讯云 SecretId/SecretKey、数据库密码和证书私钥不得进入 Git、文档、命令回显或小程序包。
- `players_info/`、`.local/players-import/`、`private-config/` 保存忽略的本地输入与凭据。不能为了方便把它们加到 Git。
- 云端发布、微信上传和数据写入仅在用户明确授权的范围内执行。状态汇报区分本地可用、服务器已部署、体验版已上传及真机已验证。
- 正式发布边界和记录格式见仓库根目录 `RELEASE.md`；API 服务器操作见 `services/api/DEPLOY.md`；小程序域名/上传检查见 `apps/mini-program/DEPLOY.md`。
