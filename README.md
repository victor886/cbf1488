# CBF1488 社区篮球

CBF1488 的原生微信小程序、PC 管理后台和统一 Node API。页面以 Figma `gAOEWELSEZzC7ZEB1ERLjs` 为依据。小程序使用 WXML/WXSS，通过官方 CloudBase JS SDK 调用独立环境中的事件函数。目标环境固定为 `huge-ocelot-d9gufllb9595dcbcc`；本地微信模拟器的真实登录和公开查询已验证通过。

## 工程目录

```text
apps/
  mini-program/    原生微信小程序，体验版从这里上传
  admin-web/       PC 入口站和管理后台（仍有历史移动 Web 页面）
services/
  api/              Node.js / Express 统一业务 API
    cloudbase/      CloudBase HTTP 云函数启动适配
    cloudfunctions/ CloudBase 事件函数，小程序公开查询入口
.local/             本机凭据与临时配置（Git 忽略）
```

比赛、队员、出勤和充值规则只在 `services/api` 维护。`apps/mini-program` 实现原生页面；`cbf1488-mini` 事件函数只转发允许的公开查询到统一 API。React Native/HeroUI Native 组件不能直接作为微信 WXML 组件运行。

## 域名规划

| 域名 | 用途 |
|---|---|
| `cbf1488.com` | 跳转到 `www.cbf1488.com` |
| `www.cbf1488.com` | PC 介绍站 |
| `admin.cbf1488.com` | Web 管理后台（当前社区管理，后续可加入 CDN 管理界面） |
| `api.cbf1488.com` | 统一 Node API |
| `cdn.cbf1488.com` | 后续静态媒体/CDN 域名 |

介绍站只写 CBF1488 篮球活动的真实范围。CloudBase 默认测试静态域名已部署；自定义域名备案、HTTPS、DNS 和微信业务域名尚未配置。

## 本地体验小程序

需要 Node.js 20 或更新版本。执行 `npm install` 后，用微信开发者工具导入仓库根目录；`project.config.json` 指向 `apps/mini-program/`。点击编译后直接连接 `huge-ocelot-d9gufllb9595dcbcc`，无需本地 API、PostgreSQL、Docker 或 JSON 演示数据库。

业务数据使用 CloudBase PG，图片/视频上传使用 CloudBase PG Storage 的 `cbf1488-media` bucket。Figma 图标和背景属于随包的静态 UI 素材。正式业务列表为空时显示空状态，不自动生成假比赛和队员。

管理后台如需本地修改可单独运行 `npm run dev:admin`，并将 `EXPO_PUBLIC_API_BASE` 配置为 CloudBase API；本轮没有发布管理后台。

## 环境与凭据

- API 本地配置：`.local/api.env`，模板见 `services/api/.env.example`。
- 微信 AppSecret、上传私钥、CloudBase 环境凭据放在根目录 `.local/`，不要放进 Git。
- `project.config.json` 中的 AppID 是小程序公开标识，不是 AppSecret。
- 小程序已接入微信手机号登录、已建档队员匹配、报名/取消及个人记录；完整手机号授权需要本人真机确认。管理后台正式管理员登录、小程序体验版发布另行完成。

## 工程文档

- [工程架构](./ARCHITECTURE.md) · [发布流程](./RELEASE.md)
- [小程序说明](./apps/mini-program/README.md) · [H5/管理后台说明](./apps/admin-web/README.md)
- [API 说明](./services/api/README.md)

CloudBase 测试环境已部署 API HTTP 云函数和 H5/管理后台静态文件，使用 CloudBase 默认域名。运行 `npm run package:cloudbase --workspace @cbf1488/api` 可生成函数上传目录；部署密钥只从 `.local/api.env` 注入，不进入代码包或 Git。

## 状态

当前状态是 CloudBase 测试环境已部署；生产自定义域名、管理员正式登录和小程序体验版尚未完成，因此不是正式发布。详情与验证结果见 [RELEASE.md](./RELEASE.md)。
