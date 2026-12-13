# 球员资料导入

## 当前工具

当前正式导入路径使用服务器 PostgreSQL 与腾讯云 COS，不再使用旧 CloudBase Storage / PG 导入脚本。Python 导入工具在 `tools/players-import/`，必须通过 Conda 环境 `cbf1488` 运行：

```bash
conda run -n cbf1488 --no-capture-output python tools/players-import/import_roster.py
```

默认命令只验证被批准的名单、原图和处理图，不写云资源。经核对后可用 `--prepare-only` 生成权限为 `0600` 的 PostgreSQL 导入 SQL；只有在用户明确要求上传、凭据配置完成并再次核对名单时才使用 `--upload`。

源图、Excel、照片清单和生成的 SQL 位于 Git 忽略目录。SQL 含手机号，不得打印、提交或粘贴到聊天/日志。身份证、手机号、原始照片路径不进入公开 API，也不放入 COS object key。小程序只读取公开档案字段和 CDN 图片 URL。

当前首次导入了 17 名核对完成的球员、68 张个人照片；头像/大图/缩略图共 153 个 COS 对象。尚缺资料名单见 `players_info/processed/未录入名单.md`。缺失姓名、号码、照片和手机号时不猜测补全；位置字段没有来源时保持空值。

## 历史脚本

本目录内的 `prepare-players.py`、`process-player-images.cjs` 和 `import-players.js` 是旧 CloudBase 工作流遗留。不要为生产数据运行旧 `--apply` 路径；新的修改应继续使用 `tools/players-import/import_roster.py`，并确认目标为 Lighthouse PostgreSQL 与腾讯云 COS。

照片的推荐处理原则：保留原图；公开档案使用头像，详情照片墙才加载缩略图/大图；处理产物去除 EXIF 等元数据；不要把原始照片打进小程序包。任何删除或回滚先核对对象是否被其他记录引用，只能精确处理此次创建的数据。
