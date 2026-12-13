# 小程序开发与体验版

## 当前 API 原型

- 比赛列表、比赛详情、赛果、队员列表和队员详情经 `utils/api-config.js` 直接请求 `https://api.cbf1488.cn`。
- 队员照片通过 `https://cdn.cbf1488.cn` 加载；真机/体验版还需将该域名加入微信后台的 downloadFile 合法域名。
- 服务器只开放只读 API。比赛详情页显示只读提示，不接受报名操作；其他尚未迁移的接口仍保留原实现。
- 微信开发者工具项目设置当前 `urlCheck: false`，本机可先验证 API 请求。真机或体验版使用前，确认微信公众平台已将 `https://api.cbf1488.cn` 配置为 request 合法域名，并将 `https://cdn.cbf1488.cn` 配置为 downloadFile 合法域名；我可以按控制台页面带你配置。
- 体验版未因这次 API 原型上传；该原型不代表正式发布。

## 本地预览

1. 用微信开发者工具导入仓库根目录，项目根配置会把小程序源码定位到 `apps/mini-program/`。
2. 打开后进入原生 `pages/matches/index`，不会加载网页。
3. 默认 `pages/matches/index` 通过 HTTPS 读取 Lighthouse API；可以通过独立设计预览启动参数查看 Figma 样例。
4. 登录及报名等尚未迁移完成的功能仍可能访问旧 CloudBase 环境；不要把它们当作服务器 API 已完成。

## 独立环境配置

- 环境：`huge-ocelot-d9gufllb9595dcbcc`，地域 `ap-shanghai`，PG。
- 微信身份源：ID `wxedf9f387225eb054`、类型 `WX_MICRO_APP`，已开启，并允许首次微信用户建立认证会话。AppSecret 保存在服务端身份源配置中。
- 前端连接：`utils/cloudbase-config.js` 中的环境、地域、Publishable Key；`endPointMode: GATEWAY`。
- 2026-11-14 微信模拟器真实认证和云函数读取已通过。主页面无业务数据时显示正常空状态，不自动写入设计样例。
- 本地合法域名检查目前关闭。真机体验/发布时需管理员在微信后台配置实际使用的 **request 合法域名**：`https://huge-ocelot-d9gufllb9595dcbcc.ap-shanghai.tcb-api.tencentcloudapi.com`（认证）和 `https://huge-ocelot-d9gufllb9595dcbcc.api.tcloudbasegateway.com`（云函数）。这与上传 IP 白名单是两个独立设置。

## CloudBase 云函数

- 函数源码：`services/api/cloudfunctions/cbf1488-mini/`。
- 函数名：`cbf1488-mini`，类型：事件函数，运行时：Node.js 20.19。
- `API_BASE_URL` 可在函数环境变量中配置为统一业务 API 基址；缺省值指向当前 CloudBase 测试 API。
- 函数目前只允许公开查询动作。写操作需先完成微信 OPENID 到队员身份的服务端绑定和权限校验。

## 上传体验版

当前代码尚未上传体验版。原生模拟器编译及 SDK 云调用已验证；体验版仍需完成合法域名配置、代码上传及真机检查。上传使用开发者工具或 `miniprogram-ci` 私钥流水线；私钥留在 Git 忽略的 `.local/`，不得写入源码或提交。

正式发布记录需同时区分 API/云函数部署、小程序代码上传和体验版真机验证；详见仓库根目录 [RELEASE.md](../../RELEASE.md)。

## 本机微信凭据

上传私钥位于仓库根 `.local/wechat/upload.key`，AppID / AppSecret / 私钥路径位于 `.local/wechat/credentials.env`。两者均被 Git 忽略，文件权限为 600。发布脚本按需读取；小程序代码禁止读取 AppSecret。

## 本轮 UI 验收

原始设计节点与当前验证边界见 [DESIGN.md](./DESIGN.md)。本轮已在原生模拟器编译、截图对照并修正默认按钮样式；体验版上传和真机多设备验收尚未执行。
