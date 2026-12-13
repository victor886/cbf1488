# 服务器化迁移实施清单

以下为待确认草案；第一步先审 PG 表设计。用户确认表模型后才编写 migration 或改业务 API。需求编号对应 `requirements.md`。

- [ ] 1. 审核 PG 表设计
  - 先审阅 `schema.md`，确认队员/账号绑定、比赛报名/比分、荣誉、账务金额单位和媒体引用结构。
  - 通过只读字段盘点确认 CloudBase 真实数据的值域；敏感信息不写入报告。
  - 用户确认后再冻结第一版 schema。
  - _Requirement: 3, 4_

- [ ] 2. 保全当前工作区并盘点线上数据
  - 保存当前未提交/未跟踪文件清单，不清理现有 UI/API 工作。
  - 只读导出 CloudBase PG 集合与 Storage 清单，记录数量和校验摘要。
  - _Requirement: 4, 9_

- [ ] 3. 固化 PostgreSQL 关系表设计
  - 定义账号/绑定、队员、比赛/报名、结果统计、余额流水、媒体元数据的 DDL、约束、索引及 ID 兼容方式。
  - 将名额检查和余额流水写成具备事务边界的服务。
  - _Requirement: 3_

- [ ] 4. 改造统一 API
  - 移除 CloudBase Repository、PG REST 和 CloudBase 环境变量路径，所有业务路由使用参数化 SQL 和 PG 事务。
  - 固化微信认证、会话、权限、输入校验、健康检查和生产启动配置。
  - _Requirement: 1, 2, 3_

- [ ] 5. 迁移媒体和客户端依赖
  - 写 CloudBase Storage 到 COS 的媒体复制工具，并校验每个业务引用。
  - 移除 CloudBase SDK/事件函数转发，改为小程序与管理后台直连 `.cn` API；更新静态资源/CDN 地址。
  - _Requirement: 2, 7_

- [ ] 6. 准备服务器运行栈
  - 通过 Ubuntu APT/PGDG 安装 PostgreSQL，由 systemd 管理；源码/构建产物直接上传，Node API 由 systemd 管理。
  - 运行 SQL migrations；配置 root-only 运行密钥；PostgreSQL 仅监听回环接口，对外只开放 Nginx 端口。
  - 为 API、管理后台、介绍站配置 Nginx；证书按腾讯云自动续费状态维护，续期后验证并更新 Nginx 证书文件。
  - _Requirement: 1, 5, 6_

- [ ] 7. 转换并核对数据
  - 从不可变的导出快照转换为关系表并导入；提供重复执行保护和失败报告。
  - 核对账号/队员、比赛、报名、结果、余额流水及媒体完整性。
  - _Requirement: 3, 4_

- [ ] 8. 验收和切换
  - 验证健康检查、微信登录、比赛/报名并发、管理操作、媒体上传/CDN、HTTPS、重启持久性和 PG 恢复。
  - 更新 `.cn` DNS/微信合法域名；部署 API 与管理后台并上传/验证小程序体验版。
  - 留存 CloudBase 只读回滚窗口，完成后再确认退役。
  - _Requirement: 1, 2, 5, 6, 7, 8, 9_
