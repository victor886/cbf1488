# CBF1488 微信小程序

这是原生微信小程序，不加载 H5，也不使用 `web-view`。页面由 WXML、WXSS 和微信小程序 JavaScript 实现，默认按 Figma 的手机端视觉和交互组织。

## 后端调用

启动时通过官方 CloudBase JS SDK 初始化独立环境 `huge-ocelot-d9gufllb9595dcbcc`。`utils/cloudbase.js` 通过 `signInWithOpenId({ useWxCloud: false })` 获取真实微信会话，比赛、榜单、队员和详情通过 `utils/cloud-api.js` 调用事件函数 `cbf1488-mini`。函数把允许的查询及鉴权写入动作转发到 `services/api` 的统一业务 API。

小程序中只包含可公开的 Publishable Key（`utils/cloudbase-config.js`）。AppSecret、PG 服务端 API Key 和上传私钥均不在小程序中；也不需要旧 `cloud1` 账号。SDK 按需打包在 `vendor/cloudbase.js`，更新依赖后执行 `npm run build:cloudbase --workspace @cbf1488/mini-program`，不需要开发者工具再次“构建 npm”。

当前接入的云函数动作：`matches`、`match`、`matchResults`、`members`、`member`、`leaderboard`、`health`、`wechatLogin`、`account`、`signup`、`cancelSignup`、`records`。函数部署目录为 `services/api/cloudfunctions/cbf1488-mini/`。

## 本地打开

在微信开发者工具中导入仓库根目录（根 `project.config.json` 指向本目录），用 AppID `wxedf9f387225eb054` 打开。默认页面是原生比赛列表。小程序调用需要目标 CloudBase 环境已部署 `cbf1488-mini` 事件函数；尚未部署时页面会清楚显示连接错误。

本地模拟器直接访问该云环境，无需启动本地 Node API 或 PostgreSQL。2026-11-14 已在微信模拟器中验证真实会话、4 个云端动作和 4 个主页面；只读测试没有创建业务数据。自动化复查命令见 [scripts/README.md](./scripts/README.md)。

## 页面

- `pages/matches`：比赛列表、状态筛选、关键字搜索。
- `pages/match-detail`：比赛信息、公开报名名单和已公布结果。
- `pages/leaderboard`：按月、赛季或累计统计出勤。
- `pages/members` / `pages/member-detail`：公开队员列表、资料、出勤和视频。
- `pages/profile`：未登录 / 已登录的我的及个人记录入口。
- `pages/login` / `pages/settings`：登录、协议提示、账户资料与退出确认。
- `pages/roster` / `pages/score-detail`：报名队员与分节比分。
- `pages/records`：本人缴费、出勤、荣誉与比赛照片，支持云端查询及大图预览。

手机号授权、队员绑定、报名/取消与个人记录已接统一 API。新登录账号须由队务核实建档并确认绑定，手机号匹配不会自动授权报名；不把测试身份当作微信本人身份。发布及体验版流程见 [DEPLOY.md](./DEPLOY.md)。

## Figma 还原与设计预览

页面、图标来源和验收状态见 [DESIGN.md](./DESIGN.md)。原始导出集中在 `assets/figma/`，对应映射在 `utils/design-assets.js`；组件、页面自己的 README 说明修改入口。

项目编译条件已添加“Figma 设计预览 · 活动 / 出勤榜 / 队员 / 我的”等入口。显式 `designPreview=1` 仅对开发版本生效，使用内存样例检查设计；体验版、正式版不能通过此参数进入预览。预览登录与报名不会写云端。实际业务模式仍由 CloudBase 提供数据。
