# CBF1488 项目约定

- 本项目以 `https://www.figma.com/design/gAOEWELSEZzC7ZEB1ERLjs/cbf1488` 的新交互稿为功能和页面依据。
- 只维护 `apps/mini-program`、`apps/admin-web`、`services/api` 这三个工程。新业务规则进入统一 API。
- 默认本地开发模式使用演示数据。除非显式要求生产操作且部署凭据已配置，否则不得对云端或微信平台进行发布操作。
- 每次正式发布必须部署 API 和管理后台，并上传小程序体验版；发布记录要包含体验版版本与验证结果。缺少体验版上传时，发布不能标记完成。详见 [RELEASE.md](./RELEASE.md)。
- 不提交 `.env`、私钥、微信上传密钥或云端凭据。
- 对用户报告实现状态时，区分本地可用、云端已部署和体验版已上传，不能互相代称。

## 本机开发工具约定

- 队员表、照片处理、COS 上传和 Python 数据检查统一使用 Conda 环境 `cbf1488`：`conda run -n cbf1488 --no-capture-output python ...`。环境定义在 `tools/players-import/environment.yml`；不要用系统 Python 或 `base` 环境安装这些依赖。
- Conda 只负责 Python 工具。Node API/小程序代码按仓库的 `package.json` 使用 Node/npm；微信开发者工具是单独的 macOS 应用，不能装进 Conda。
- 微信开发者工具 Nightly 安装于 `/Applications/WeChat Developer Tools Nightly.app`，稳定版保留。Nightly 用于编译、模拟器、调试、预览和体验版上传；登录、上传、合法域名等状态需要单独验证。
- 当前小程序请求 API 使用 `https://api.cbf1488.cn`，队员图片由 `https://cdn.cbf1488.cn` 加载。真机/体验版分别需要微信后台 `request`、`downloadFile` 合法域名；不能仅凭本机 `urlCheck: false` 推定已配置。
- Python 球员导入清单、生成的 SQL、源照片和云凭据保留在 Git 忽略目录。生成的 SQL含手机号，禁止打印、提交或作为公开日志附件；球员公开 API 不得返回手机号。
- 目前服务器只读 API 和球员目录已部署；登录、报名写入及管理后台等迁移尚未全部完成。新增业务规则继续进入统一 API；不要新增 CloudBase 业务路径，也不要在全部迁移并核验前删除旧 CloudBase 资源。操作细节见 [开发环境与部署背景](./docs/DEVELOPMENT_ENVIRONMENT.md)。
