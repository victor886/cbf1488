# 球员资料导入

仅用于授权的 `huge-ocelot-d9gufllb9595dcbcc` 环境。原始 Excel 含个人敏感信息，整个 players_info 已 Git ignore；身份证列从不进入导入清单、业务库或日志。私有清单与写入日志位于 `.local/players-import`（目录 700、文件 600），对外核对表不含手机号。

1. `python services/api/scripts/prepare-players.py`：读取姓名、球衣号码、手机号，按同名目录递归匹配照片；跳过缺项，固定首批 16 人加明确批准的补充项，用于防止未审查扩容；李鹏程经本人补充确认手机号，最终为 17 人。原图不改。
2. 临时工具依赖：`npm install --no-save --package-lock=false --prefix .local/players-import/tooling sharp@0.35.5`。不创建 Python 环境，不启动本地数据库/API。
3. `node services/api/scripts/process-player-images.cjs`：从原图重新生成 256 方形头像、480 缩略图、1280 大图；JPEG 无 EXIF/XMP/IPTC，最大边不放大。头像取景需生成 contact sheet 后人工视觉检查；不用人脸识别匹配身份。当前 16 人选片、原图哈希和处理参数保存在清单。
4. `node services/api/scripts/import-players.js` 默认只读计划；显式 `--apply` 上传处理图并写成员和球队资料。对象 key 使用内容 SHA256，上传后完整下载并验哈希；已存在相同对象不覆盖。按稳定 player ID 更新，只更新本次导入拥有的资料字段，保留绑定、余额和历史记录。
5. 日志在每次写入前记录对象/成员意图，失败停止并保留恢复状态；修复后重跑继续。不可用全表 reset 回滚。需撤回时先审查 journal 的 created 标识，并核对对象是否仍被其他业务引用，仅精确撤回本次记录，不能删除 authUsers、用户绑定或其他业务数据。
6. 正式资料保留；隔离测试仅创建 qa_ 前缀数据，finally 清理，恢复真实登录会话。

图像和资料分别存储：同一个 cbf1488-media 桶，roster/v1 内容寻址目录；PG members 文档引用头像和照片墙。手机号只在服务端用于队务确认绑定，不出现在公共列表、公共档案或存储 key 中。登录不自动认领档案，仍需队务显式确认。一个账号已有队务权限时，绑定成员后保留该权限。

列表只返回小头像，详情返回照片缩略图与大图 URL（URL 不等于下载）；照片墙 lazy-load 缩略图，预览才下载大图。不将原图打入小程序包、不预取全部大图。定妆照和球队合照复用已有照片墙/我的相册；没有照片数据不新增空墙。
