# CBF1488 微信小程序

这是原生微信小程序，不加载 H5，也不使用 `web-view`。页面由 WXML、WXSS 和微信小程序 JavaScript 实现，默认按 Figma 的手机端视觉和交互组织。

## 后端调用

比赛公开读取和队员列表/详情通过 `utils/cloud-api.js` 的 HTTPS GET 请求直接访问 `https://api.cbf1488.cn`。API 使用轻量服务器上的 Node.js + PostgreSQL；队员头像、照片墙图片由 `https://cdn.cbf1488.cn` 提供。列表接口不返回手机号，比赛数据为空时返回空列表。

登录、报名写入、个人记录等尚未完成服务器迁移的动作仍可能使用历史 CloudBase 适配和 SDK。不要在 CloudBase 中添加新的业务规则；保留这些旧路径用于迁移期间的功能，直到 API 和小程序逐项切换并验证。CloudBase 函数不代表当前只读服务器 API。

## 本地打开

在微信开发者工具中导入仓库根目录（根 `project.config.json` 指向本目录）。默认页面是原生比赛列表；公开读取会请求生产只读 API。服务器 API/CDN 已通过 HTTPS 只读检查，但本轮球员目录改动尚未在模拟器、体验版或真机验证。

开发者工具项目设置允许本机 `urlCheck: false`，不代表微信后台已将 `api.cbf1488.cn` 配为 request 合法域名、将 `cdn.cbf1488.cn` 配为 downloadFile 合法域名。体验版/真机前必须确认微信后台白名单。当前操作状态见 [DEPLOY.md](./DEPLOY.md) 和 [开发环境说明](../../docs/DEVELOPMENT_ENVIRONMENT.md)。

## 页面

- `pages/matches`：比赛列表、状态筛选、关键字搜索。
- `pages/match-detail`：比赛信息、公开报名名单和已公布结果。
- `pages/leaderboard`：按月、赛季或累计统计出勤。
- `pages/members` / `pages/member-detail`：公开队员列表、资料、出勤和视频。
- `pages/profile`：未登录 / 已登录的我的及个人记录入口。
- `pages/login` / `pages/settings`：登录、协议提示、账户资料与退出确认。
- `pages/roster` / `pages/score-detail`：报名队员与分节比分。
- `pages/records`：本人缴费、出勤、荣誉与比赛照片，支持云端查询及大图预览。

手机号授权、队员绑定、报名/取消与个人记录仍处于 CloudBase 到服务器 API 的迁移范围；以当前生产 API 实际提供的路由为准，不把旧 UI 操作误报为服务器已支持。发布及体验版流程见 [DEPLOY.md](./DEPLOY.md)。

## Figma 还原与设计预览

页面、图标来源和验收状态见 [DESIGN.md](./DESIGN.md)。原始导出集中在 `assets/figma/`，对应映射在 `utils/design-assets.js`；组件、页面自己的 README 说明修改入口。

项目编译条件已添加“Figma 设计预览 · 活动 / 出勤榜 / 队员 / 我的”等入口。显式 `designPreview=1` 仅对开发版本生效，使用内存样例检查设计；体验版、正式版不能通过此参数进入预览。预览登录与报名不会写云端。正常业务模式按迁移进度请求服务器 API 或旧适配路径。
