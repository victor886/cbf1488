# CBF1488 篮球小程序

CBF1488 包含原生微信小程序、PC 管理后台和统一 Node API。页面以 [Figma 交互稿](https://www.figma.com/design/gAOEWELSEZzC7ZEB1ERLjs/cbf1488) 为依据；新业务规则进入 `services/api`，不在小程序里直连数据库。

## 当前架构与状态

- 生产只读 API 运行在腾讯云轻量服务器：`https://api.cbf1488.cn`，使用 Node.js、systemd、Nginx 和服务器原生 PostgreSQL。
- 球员图片保存在腾讯云 COS，通过 `https://cdn.cbf1488.cn` 提供。已经部署 17 名球员的公开档案和 68 张个人照片；手机号不返回给小程序 API。
- 比赛列表目前为空；不会自动创建演示比赛。出勤等统计随真实比赛数据产生。
- 球员读取已切到统一 API；登录、报名写入和管理后台仍有未迁移的 CloudBase 路径。CloudBase 清理要等全部迁移、数据核对和明确安排后再做。
- 小程序代码与服务器 API 已更新，但本轮没有上传微信开发版本或体验版，也没有做真机验证。部署、上传和体验版指向是不同状态。

## 工程目录

```text
apps/mini-program/   原生微信小程序
apps/admin-web/      PC 管理后台
services/api/        Node.js 统一 API、PostgreSQL migrations
tools/players-import/ Conda Python 图片与球员导入工具
docs/                 本地开发和部署背景
```

## 本地环境

- Python 照片验证、球员导入辅助和 COS 工具统一用 Conda 环境 `cbf1488`，命令示例见 [开发环境说明](./docs/DEVELOPMENT_ENVIRONMENT.md)。
- 微信开发者工具 Nightly 单独安装在 `/Applications/WeChat Developer Tools Nightly.app`；它负责小程序编译、模拟器、调试、预览和开发版本上传，不属于 Conda。
- Node API 与小程序脚本使用仓库锁定的 Node/npm 依赖。
- 真机或体验版需要微信后台配置 `api.cbf1488.cn` 为 request 合法域名、`cdn.cbf1488.cn` 为 downloadFile 合法域名。

## 文档

- [开发环境与迁移状态](./docs/DEVELOPMENT_ENVIRONMENT.md)
- [工程架构](./ARCHITECTURE.md)
- [Agent 项目约定](./AGENTS.md)
- [发布记录](./RELEASE.md)
- [小程序部署说明](./apps/mini-program/DEPLOY.md)
- [API 部署说明](./services/api/DEPLOY.md)
