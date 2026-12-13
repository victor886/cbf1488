# cbf1488-mini

CloudBase Node.js 20.19 事件云函数，部署在独立环境 `huge-ocelot-d9gufllb9595dcbcc`。原生微信小程序通过官方 JS SDK 的 `app.callFunction` 调用；客户端先以 `signInWithOpenId({ useWxCloud: false })` 完成微信认证，不依赖旧 cloud1。

只代理明确允许的公开读取动作至 `cbf1488-api`，客户端不能指定任意 URL、写入路径或数据库集合。

目前公开动作：`health`、`matches`、`match`、`matchResults`、`members`、`member`、`leaderboard`。

函数以 `API_BASE_URL` 环境变量选择统一 API；缺省值指向当前 CloudBase 测试 API。切换 Lighthouse 或自定义域名时更新该环境变量。没有数据库口令或 API Key 写入小程序或本目录。

写操作必须在补齐微信 `OPENID` 与队员档案绑定和授权规则后再增加。当前报名 API 需要旧 Bearer session，因此本函数不会转发写入调用。

现已允许 `signup`、`cancelSignup`、`records` 动作，并转发当前业务 Bearer 令牌。查询也携带可选会话，以返回本人已报名/已取消状态。动作与路由、HTTP 方法均由函数白名单决定，不能由客户端提交任意 URL、用户 ID 或请求方法。
