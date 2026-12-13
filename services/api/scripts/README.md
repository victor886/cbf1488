# API 构建脚本

> `package-cloudbase-http.js` 和 `cloudbase-*-smoke.js` 是旧 CloudBase 工作流遗留，仅供用户明确要求时做迁移核对。新的服务器生产路径是 Lighthouse API + 原生 PostgreSQL；不要把旧脚本用于当前生产部署，也不要为新业务添加 CloudBase 资源。Python 球员/图片导入统一使用 Conda `cbf1488`，见 `PLAYER-IMPORT.md`。

`package-cloudbase-http.js` 将 `src/`、API 依赖清单和 `cloudbase/scf_bootstrap` 组装到 Git 忽略的 `.deploy/cloudbase-http/`，并在产物目录安装生产依赖，供后续部署为单个 CloudBase HTTP 云函数。产物不包含本地数据、`.env` 或 Dockerfile。

`migrate-postgres.js` 按版本顺序执行 `db/migrations/*.sql`，连接地址从 `DATABASE_URL` 读取。共享环境新增结构时只添加 migration，不改写已执行文件。

`cloudbase-smoke.js` 对当前 `.local/api.env` 指定的 CloudBase PG 环境执行临时 insert/read/update 检查，并在 `finally` 中按唯一 collection + id 删除测试行、验证记录已不存在。不要移除清理步骤或改成全表清理。

## CloudBase 比赛流程集成测试

`cloudbase-flow-smoke.js` 使用真实 CloudBase PG、媒体 bucket、HTTP API 和可选原生开发者工具；不启动本地 API 或数据库。测试签名身份仅关联本次临时队员，不替代真实微信手机号授权验证。

测试覆盖上传/下载、越权、重复报名、满员并发、取消和重报、截止、状态流转、赛果、四类个人记录和全部原生页面。临时记录带随机 qa 标记；清理日志位于忽略的 `.local/flow-test-state.json`，成功清理后移除。测试进程意外中断时先根据该文件恢复清理，不可全表 reset；媒体必须通过 Storage API 删除。

球员照片与资料导入说明见 [PLAYER-IMPORT.md](./PLAYER-IMPORT.md)。原始表格和照片不提交 Git；生产导入清单/断点日志与临时测试日志分开保管，不能把导入的真实队员当成测试数据删除。

`cloudbase-create-match-smoke.js` 在已登录队务身份的开发者工具中验证底部加号、必填校验、时间、内容、原生预览、云函数创建、PG 持久化、重复发布、列表刷新和媒体保护。只使用指定 CloudBase 环境；`finally` 精确清理独立 QA 比赛与图片/视频，保留真实成员和登录。默认自动化端口 9434，可通过 `MINI_AUTOMATION_URL` 覆盖；可用 `QA_VIDEO_FIXTURE` 指定临时 MP4 一并验证上传与下载。测试中断时保留 `.local/create-match-test.json` 以便核对清理，完成后删除。

原生会员确认专项：`MINI_AUTOMATION_URL=ws://127.0.0.1:9437 node services/api/scripts/cloudbase-member-confirmation-smoke.js`。在云端创建独立 QA 队务、匹配/未匹配账号及队员；验证每人双按钮、未匹配不写入、确认/拒绝、个人/充值记录和品牌空状态。精确清理自己的记录，恢复原业务会话，真实待确认申请保持未处理；中断恢复信息保留于 `.local/member-ui-state.json`、`.local/member-ui-session.json`，不可公开。自动化端口以当前开发者工具实际端口为准。
