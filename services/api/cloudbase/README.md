# CloudBase HTTP 云函数入口

此目录只放 CloudBase HTTP 云函数运行适配，不放业务路由或数据规则。

- `scf_bootstrap`：CloudBase HTTP 云函数启动脚本，使用 Node.js 20 运行 `src/index.js`，并将监听端口设为 9000。
- 业务源代码仍位于 `../src/`。
- 从仓库根目录运行 `npm run package:cloudbase`，生成 `../.deploy/cloudbase-http/` 的 ESM bundle 与启动脚本，不复制完整 node_modules。生成目录被 Git 忽略。

CloudBase 测试环境已部署 `cbf1488-api` HTTP 函数；函数密钥由 `.local/api.env` 提供给部署流程，只写入 CloudBase 函数环境变量。HTTP 函数只负责 API；H5/管理后台另行构建并发布到静态托管。迁移到 Lighthouse 时使用 `../Dockerfile`，不使用此目录的启动脚本。

部署前将输出目录压缩为 ZIP（根目录直接包含 index.mjs 和 scf_bootstrap），可调用官方 TCB `UpdateFunctionCode` 的 `CodeSource=ZipFile` 与 `Code.ZipFile` 更新代码。2026-11-18 使用此方式完成更新；CLI 的自动目录打包出现 COS 超时/包体范围异常时，不反复上传整个工作区。部署后用 health、登录无授权请求及小程序原生云函数链路验证。

`public.app_documents`、`public.schema_migrations` 已启用 RLS，无客户端策略。统一 API 使用服务端 service_role 访问；前端仅通过 API 获取允许公开的字段。新环境必须先按此边界配置，再保存账号资料。
