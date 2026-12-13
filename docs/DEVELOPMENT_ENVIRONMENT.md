# 本机开发环境与操作背景

## 两种环境分别做什么

| 环境 | 用途 | 入口 |
|---|---|---|
| Conda `cbf1488` | Python 图片校验、球员资料导入辅助、腾讯云 COS/CDN 查询 | `conda run -n cbf1488 --no-capture-output python ...` |
| Node/npm | 统一 API、原生小程序构建脚本和 JavaScript 检查 | 仓库 `package.json` / 各工程 `package.json` |
| 微信开发者工具 Nightly | 小程序编译、模拟器、调试、预览和开发版本上传 | `/Applications/WeChat Developer Tools Nightly.app` |

Conda 不能替代微信开发者工具，也不能把微信登录、模拟器或体验版上传包进 Python 环境。未来所有 Python 辅助测试和图片/COS 操作使用 `cbf1488`；微信小程序操作使用单独安装的 Nightly。

## Conda 环境

环境定义：`tools/players-import/environment.yml`。当前 Python 3.12，固定 Pillow、COS Python SDK、Requests 和腾讯云 CDN SDK 版本。

```bash
conda env create -f tools/players-import/environment.yml
conda run -n cbf1488 --no-capture-output python --version
conda run -n cbf1488 --no-capture-output python -m pip check
```

已创建环境时更新依赖：

```bash
conda env update -n cbf1488 -f tools/players-import/environment.yml
```

队员照片导入工具默认仅验证文件和清单，不上传：

```bash
conda run -n cbf1488 --no-capture-output python tools/players-import/import_roster.py
```

`--prepare-only` 会在 Git 忽略目录 `.local/players-import/` 生成数据库导入 SQL；SQL 含手机号，权限为 `0600`，不能打印或提交。`--upload` 会写入 COS，只有用户明确要求上传且核对过名单时才使用。不要把源图、手机号、COS Secret 或数据库密码放进小程序包。

## 微信开发者工具 Nightly

- Nightly 已从[微信官方 Nightly 下载页](https://developers.weixin.qq.com/miniprogram/dev/devtools/nightly_backup.html)取得，安装包校验通过，Tencent Developer ID 签名有效且通过 macOS 公证。安装位置：`/Applications/WeChat Developer Tools Nightly.app`；版本 `2.01.2601082`。原稳定版保留。
- 首次使用仍需在 Nightly 中扫码登录。仓库 AppID 和源码根目录以根目录 `project.config.json` 为准，导入仓库根目录即可；配置指向 `apps/mini-program/`。
- Nightly 的职责是原生小程序编译、模拟器、日志/网络检查、预览与开发版本上传。不要把它描述成已运行在 Conda 环境里的工具。
- 当前本机没有 `wechatide` 自动化入口。后续要做自动化模拟器和自动上传时，先检查 Nightly/技能集成是否已提供该命令；不得伪造 `wechatide` 命令，也不能把只运行 API curl 说成小程序已验证。
- API 基址配置在 `apps/mini-program/utils/api-config.js`。真机/体验版前，分别核对微信后台 `request` 合法域名 `https://api.cbf1488.cn` 和 `downloadFile` 合法域名 `https://cdn.cbf1488.cn`。`urlCheck: false` 只影响本地工具，不代表线上白名单已配置。

## 服务器和媒体背景

- 生产 API：`https://api.cbf1488.cn`，轻量服务器上 Node.js + systemd + Nginx；数据库为服务器原生 PostgreSQL，API 不通过 CloudBase PG 访问。
- PostgreSQL 保存比赛、队员和媒体关联等关系数据；结构变更用 `services/api/db/migrations/` 版本化管理，不直接编辑线上表。
- 媒体使用腾讯云 COS，公开访问经 `https://cdn.cbf1488.cn`。本地凭据只在忽略的 `private-config/`，服务器运行凭据只在 `/etc/cbf1488/production.env`；不要读取并回显文件内容。
- 当前 `public-readonly` API 已提供 `GET /api/members`、`GET /api/members/:memberId` 和比赛列表/详情只读接口。球员手机号不向 API 读取账号开放，也不出现在响应中。
- 当前已有 17 名球员、68 张个人照片（含头像来源），共 153 个 COS 头像/大图/缩略图对象；没有比赛数据，出勤统计为零。无来源的球衣位置留空。
- 其他登录、报名写入、后台等迁移还没全部完成。旧 CloudBase 路径仍可能被这些旧功能使用；新增业务放统一 API，不要在未完整迁移和核验前关闭或清理旧环境。

## 提交、部署和验证状态

- 球员目录/API 代码提交 `3168cde`；Python 导入工具空字符串修复提交 `1064660`，二者已推送 `origin/main`。
- 服务器 API 和球员数据已更新，健康状态为 `public-readonly`。列表、详情及 CDN 头像/大图/缩略图读回验证通过。
- 本次未上传新的微信开发版本、未设为体验版、未做真机验证。上述环节必须各自记录，不能由服务器 API 已部署推断完成。
- 资料缺失列表：`players_info/processed/未录入名单.md`。这些原始资料保留在 Git 忽略目录，整理后才可按明确资料重新导入。
