# H5 与管理后台

本工程使用 Expo、React Native Web 和 HeroUI Native。管理后台是独立 PC Web 前端，不进入微信原生小程序主包。介绍站、H5 和旧管理站点的 CloudBase/`.com` 部署记录属于历史配置；新的生产运行目标以根目录 `ARCHITECTURE.md` 为准。

管理后台是桌面优先的独立工作台：比赛、队员和充值使用侧栏切换，并以表格浏览 API 数据；小屏下表格会收缩显示重点列。管理端正式认证仍未接入，生产构建不会启用本地演示登录。

## 本地运行

在仓库根目录执行 `npm install`，启动 `npm run dev:api` 和 `npm run dev:admin`。开发期 API 默认是 `http://localhost:1488/api`，数据来自本地 JSON 演示库。浏览器地址加 `?surface=mini`、`?surface=admin` 或 `?surface=public` 可切换入口。

## HeroUI 组件

- Figma 中的 Button、Input、Chip、Card、Avatar、Tabs 使用 `heroui-native`。
- HeroUI Native Pro 源码 vendored 在 `vendor/ui-native-pro/`，建赛时间选择使用其中的 `DateTimePicker`。
- Figma 资源存于 `public/static/`，品牌图存于 `public/brand/`；不使用临时 Figma URL。球员媒体使用 `https://cdn.cbf1488.cn`。
- 当前 Figma 页面没有图表画板，因此不引入图表包。

## 构建与域名

```sh
npm run build:admin
```

构建输出在 `dist/`。生产 API 基址为 `https://api.cbf1488.cn/api`，由 `EXPO_PUBLIC_API_BASE` 设置。当前服务器只读 API 尚未提供管理员认证和管理写入接口，管理后台尚未作为生产管理工具部署。

CloudBase 测试静态站是历史部署，不代表当前生产后台。新静态站部署目标是 Lighthouse Nginx；管理员正式认证尚未配置，本地演示登录在生产构建中关闭。发布状态见 [DEPLOY.md](./DEPLOY.md)。

队员管理页的“待队务确认绑定”仅向已授权管理员展示。队务须核实手机号对应本人及队员档案，再点击“确认绑定”；无唯一匹配档案时不会开放确认。手机号登录不会自动变为队员。正式管理员身份仍需通过现有服务端授权配置，不能使用生产演示登录。
