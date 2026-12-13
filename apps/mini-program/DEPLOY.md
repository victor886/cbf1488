# 小程序开发与体验版

## 当前服务器读取能力（2026-12-13）

- 比赛列表/详情/赛果占位读取、队员列表和队员详情经 `utils/api-config.js` 请求 `https://api.cbf1488.cn`。
- 队员照片经 `https://cdn.cbf1488.cn` 加载。生产服务器的只读 API 和 17 名球员资料已部署；当前没有比赛记录，页面不生成假比赛。
- 球员列表/详情是公开只读资料；手机号不会进入小程序响应。队员照片来自 COS/CDN。
- 报名、登录写入和部分管理动作还未迁完，可能仍走旧 CloudBase 适配；不能把只读 API 已部署称作整个小程序已迁完。
- 本机 `urlCheck: false` 只用于开发工具。真机/体验版前，确认微信后台 `https://api.cbf1488.cn` 是 request 合法域名、`https://cdn.cbf1488.cn` 是 downloadFile 合法域名。当前代码能返回正确域名不等于微信白名单已核实。
- 本次 API 与数据更新没有上传新的微信开发版本，体验版和真机均尚未验证。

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

上传前核对目标 AppID、API 部署、request/downloadFile 合法域名和 Git 提交。体验版需由微信开发者工具或经授权的 CI 流程单独上传；上传成功只代表有新的开发版本，不等于已设为体验版、审核或正式发布。Nightly 安装和 Conda Python 环境相互独立，见仓库根目录 `docs/DEVELOPMENT_ENVIRONMENT.md`。

正式发布记录需同时区分 API/云函数部署、小程序代码上传和体验版真机验证；详见仓库根目录 [RELEASE.md](../../RELEASE.md)。

## 本机微信凭据

上传私钥位于仓库根 `.local/wechat/upload.key`，AppID / AppSecret / 私钥路径位于 `.local/wechat/credentials.env`。两者均被 Git 忽略，文件权限为 600。发布脚本按需读取；小程序代码禁止读取 AppSecret。

## 最近验证状态（2026-12-13）

- 服务器 API 的队员列表/详情和 CDN 图片地址已做 HTTPS 只读检查；这是后端/API 验证，不等于小程序模拟器或真机验证。
- 微信开发者工具 Nightly 已安装，但尚未完成登录、打开项目、模拟器编译或开发版本上传。
- 本次没有上传新开发版本/体验版，也没有真机验证。Figma 原始设计节点与页面验收边界见 [DESIGN.md](./DESIGN.md)。
