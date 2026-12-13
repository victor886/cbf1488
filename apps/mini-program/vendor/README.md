# CloudBase 客户端

`cloudbase.js` 由 `../scripts/build-cloudbase.cjs` 从官方 `@cloudbase/js-sdk` 生成，不手工修改。
采用独立 CloudBase 环境的 HTTP 认证/云函数协议，原生页面无需 WebView，也无需旧微信云开发环境。

官方 SDK 许可证保存在 `LICENSE.cloudbase.txt`，其余依赖许可注释由构建器保留在 bundle 中。只打包内核、认证和云函数模块，当前约 476 KiB。
