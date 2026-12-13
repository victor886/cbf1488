# 小程序构建

`npm run build:cloudbase --workspace @cbf1488/mini-program` 重新生成 `../vendor/cloudbase.js`。
只打包 CloudBase SDK 内核、认证和云函数模块，不引入数据库、AI、存储或 React。依赖版本固定在本工程 package.json；构建不读取任何本地私钥。

`npm run smoke:cloudbase --workspace @cbf1488/mini-program` 连接已打开的微信开发者工具自动化端口（默认 9420，可通过 `MINI_AUTOMATION_URL` 指定），在真实小程序运行时检查微信会话、目标环境、4 个云函数动作及 4 个主页面。只读，不创建云端测试数据，不启动本地 API/PG，不保存截图。需先用开发者工具的官方 CLI `auto --project <仓库根目录> --auto-port 9420` 开启自动化。

`node --test apps/mini-program/tests/*.test.cjs services/api/src/auth/wechat.test.js`（仓库根目录）：验证登录会话竞态、详情请求顺序、已截止/满员交互，以及手机号验证和显式队务确认规则。使用纯内存替身，无需本地 API 或数据库。
