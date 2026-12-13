# 小程序工具

- `cloud-api.js`：页面的业务数据入口。比赛列表、详情、赛果和队员公开资料目前直接 GET `api.cbf1488.cn`；其他尚未迁移的动作仍走旧 CloudBase 适配。
- `api-config.js`：Lighthouse API 的公开 HTTPS base URL，不包含凭据。
- `cloudbase.js` / `cloudbase-config.js`：逐步迁移期间保留给尚未切换的页面与登录流程；新比赛列表路径不调用它们。
- `design-assets.js`：Figma 页面节点到原始本地资源的映射。
- `design-preview.js`：开发版本显式启用的稿件样例，只有内存数据，无云端写入。
- `layout.js`：状态栏尺寸与返回导航。
- `presentation.js`：日期以 UTC+8 展示，业务数据转换和允许的图片路径处理。

页面不直接访问数据库或存储凭据。新增 API 调用通过 `cloud-api.js` 集中处理。

比赛 API 当前为只读原型，详情页明确阻止报名写操作；身份、报名等业务流程尚未迁移完成。
