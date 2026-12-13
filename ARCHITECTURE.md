# 工程架构

## 三个工程

| 工程 | 路径 | 职责 | 技术 |
|---|---|---|---|
| 微信小程序 | `apps/mini-program` | 原生页面、微信能力、体验版上传 | WXML / WXSS / JavaScript |
| PC 管理后台 | `apps/admin-web` | PC 介绍站、管理后台；历史移动 Web 页面待清理 | Expo + React Native Web + HeroUI Native |
| 统一 API | `services/api` | 身份、权限、比赛、出勤、队员与充值规则 | Node.js + Express |

## 请求关系

```mermaid
flowchart LR
  Mini[原生微信小程序] -->|CloudBase JS SDK / HTTPS| Event[cbf1488-mini 事件函数]
  Browser[PC 浏览器] -->|静态页面| Site[www.cbf1488.com PC 站]
  Admin[管理员浏览器] -->|静态页面| AdminWeb[admin.cbf1488.com]
  Event -->|查询及鉴权写入 HTTPS JSON| API[统一 Node API]
  AdminWeb -->|HTTPS JSON| API
  API --> PG[PostgreSQL 适配层]
  API --> Media[CloudBase PG Storage 媒体]
```

小程序原生页面不加载网页或 React Native 运行时，设计样式需要以微信原生组件实现。管理后台沿用已有 Web 构建。图片按页面需要使用，后续可将媒体地址切换到 `cdn.cbf1488.com`。

小程序与 API 都使用独立环境 `huge-ocelot-d9gufllb9595dcbcc`（上海、PG）。客户端以官方 `@cloudbase/js-sdk` 内核、认证及云函数模块连接，`signInWithOpenId({ useWxCloud: false })` 在内部调用 `wx.login`，通过已配置的 `WX_MICRO_APP` 身份源获取会话，再调用 `app.callFunction`。身份源 ID 必须与小程序 AppID 一致。该方式无需旧 `cloud1` 账号或原生 `wx.cloud` 的环境关联记录。

前端只持有 Publishable Key；AppSecret 存于 CloudBase 身份源的服务端配置。客户端不使用 `.local/api.env` 中的管理 API Key。SDK 以按需打包方式生成到小程序 `vendor/`，当前约 476 KiB。

## 域名

- `cbf1488.com`：根域名跳转到 `www.cbf1488.com`。
- `www.cbf1488.com`：PC 介绍页。
- `admin.cbf1488.com`：Web 管理后台；当前管理社区业务，后续 CDN 管理功能也放在此管理入口下。
- `api.cbf1488.com`：统一 API。
- `cdn.cbf1488.com`：后续媒体/CDN 域名。

`www`、`admin`、`api`、`cdn` 的备案、DNS、HTTPS 和微信平台配置仍待办理，不在本地代码状态中推定为已完成。

`api.cbf1488.com` 由 HTTP 云函数/API 接收请求；`www.cbf1488.com` 与 `admin.cbf1488.com` 是静态前端站点，需要单独构建并发布。仅部署云函数不会让 `www` 网站可访问。

## API 与云端迁移

API 当前默认使用 `STORAGE_DRIVER=cloudbase`，经服务端 PG REST 访问共享 PG；不创建本地 JSON 数据，不运行本机 PostgreSQL。标准 `PostgresRepository` 仅保留给后续 Lighthouse 迁移，当前不启用。CloudBase 阶段部署一个 HTTP 云函数 `cbf1488-api`，由它统一接收 `/api/*`；云函数专属的启动入口放在 `services/api/cloudbase/`，打包后生成到 Git 忽略的 `services/api/.deploy/cloudbase-http/`。所有业务规则仍只维护在 `services/api/src/`，小程序和管理后台也只请求这一套 API。

迁移到 Lighthouse 时，使用 `services/api/Dockerfile` 启动同一份 `src/`，再切换到 PostgreSQL TCP repository 和数据库凭据；不需要复制或重写业务路由。CloudBase shared PG 使用原生 SDK/REST，不等同于 TCP 驱动；CloudBase HTTP 云函数的 API Key 只放在函数环境变量中。云函数启动适配只用于 CloudBase。云函数按无状态服务设计，因此生产文件不能写入本地磁盘，媒体当前使用 CloudBase PG Storage；未来迁移时由媒体适配器切换。

生产域名不能直接沿用 CloudBase 默认测试域名。备案完成、证书与 DNS 准备好后，再绑定 `api.cbf1488.com` 和静态站域名；当前域名、证书与微信后台配置均未执行。

小程序和管理后台不直接读写数据库。事件函数源码位于 `services/api/cloudfunctions/cbf1488-mini/`，开放查询、微信登录、本人记录、报名及取消操作。业务令牌随允许的动作转发，队员 ID 由统一 API 的签名会话确定，不能直接信任客户端传来的用户 ID。迁移 API 时可配置函数的 `API_BASE_URL`。

## 凭据与发布边界

- `.env`、微信 AppSecret、上传私钥及 CloudBase 凭据不得提交。
- 本机秘密统一放在 Git 忽略的 `.local/`；服务端运行变量通过运行环境/CI Secret 注入。
- 默认只运行本地演示。未经显式要求，不执行腾讯云部署、微信上传或平台配置。
- 状态汇报分别记录本地可用、云端已部署、小程序体验版已上传。

CloudBase 参考：[HTTP 云函数 Node.js 快速开始](https://docs.cloudbase.net/cloud-function/quickstart/httpfunc/nodejs)、[HTTP 函数路由](https://docs.cloudbase.net/cloud-function/develop/function-routing)、[文档型数据库与外部连接](https://cloud.tencent.com/document/product/876/46897)、[HTTP 访问服务与自定义域名](https://cloud.tencent.com/document/product/876/122894)。
