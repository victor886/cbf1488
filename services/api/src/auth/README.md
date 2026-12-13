# 身份验证

集中处理会话与角色判定。客户端不得自行声明管理员权限；新增受保护路由时复用这里的认证逻辑，并在 API 层校验授权。

## 微信手机号登录

`wechat.js` 使用仅服务端可读的 `WECHAT_APP_ID`、`WECHAT_APP_SECRET`，校验登录码、手机号码归属和 appid 水印；不输出微信 access_token 或 session_key。`wechat.test.js` 使用内存仓库和微信响应替身检查同意门槛、号码校验、绑定竞争及身份隔离，无需启动本地 API 或数据库。运行 `node --test services/api/src/auth/wechat.test.js`。

业务令牌的 sub 是账号 ID，memberId 是已确认队员；中间件保留 accountId，并将已绑定的 memberId 用于原有队员权限。未匹配账号为 visitor，不授予队员写权限或管理权限。

队员绑定由队务显式确认：`GET /api/admin/bindings` 提供待确认账号及唯一手机号匹配候选；`POST /api/admin/bindings/:accountId` 接收 memberId。两个接口均要求管理员业务令牌，确认时校验手机号、微信身份与账号/队员唯一占用，并记录确认人和时间。手机号登录本身绝不自动绑定。`GET /api/auth/me` 返回 refreshedToken，小程序会话层保存后立即剥离，不进入页面数据。

多身份：账号 role/roles 保存服务端授予的队务资格，memberId 保存经确认的队员关联，currentRole 保存当前视角。`roles.js` 从这些可信字段派生 availableRoles；`POST /api/auth/switch-role` 只接收目标 role 并检查资格。JWT 的 role 是当前视角，因此管理动作需切到队务，个人报名/记录需切到队员。绑定队员不会覆盖原队务资格。切换身份不创建档案，也不改变其他账号的权限。

队务会员确认支持 POST `/admin/bindings/:accountId/reject`。待确认查询排除已绑定与已拒绝账号，手机号只以掩码返回；拒绝通过 CAS 留存 `bindingRejectedAt/By`，不删除账号/队员，不授予队员权限。已绑定或有 `bindingMemberId` 预留的确认不可拒绝，确认过程也不能领取已拒绝申请，避免并发确认/拒绝互相覆盖。被拒绝账号的 `/auth/me` 返回 `bindingStatus=rejected`。

管理员视图访问 `/me/records` 时，必须具有已验证 JWT 中的 memberId，且仍按本人档案 ID 读取；仅有管理员身份不等于已绑定队员。此读取权限不改变报名规则，也不开放其他队员的私人缴费或个人相册。
