# PG 业务表设计草案

状态：作为后续迁移目标。第一阶段已应用比赛与队员展示所需的 SQL migrations；完整账号、结果、账务等表仍未部署。

## 设计原则

- 使用 PostgreSQL 原生关系表，不把业务表继续装进 `app_documents.data JSONB`。
- 保留目前客户端使用的字符串 ID；数据库列用 `snake_case`，API serializer 继续输出 camelCase。
- 时间存 `timestamptz`，金额存整数分；账号绑定、报名名额和余额变动放在事务里。
- 图片/视频二进制放腾讯 COS；PG 存对象键、元数据和业务归属。响应层按需要拼出 `https://cdn.cbf1488.cn/<object_key>`。
- 出勤、场均数据、冠军荣誉和余额优先从事实表计算。不要让预计算字段成为另一份可冲突的数据源。

## 第一阶段表清单

| 表 | 用途 | 主要关系 |
| --- | --- | --- |
| `accounts` | 微信账号和登录资料 | 1:N `account_roles`、`account_consents`；0:1 队员绑定 |
| `account_roles` | 管理员等明确授权 | N:1 `accounts` |
| `account_consents` | 用户协议/隐私政策版本记录 | N:1 `accounts` |
| `member_binding_requests` | 队员身份待确认、拒绝及确认审计 | N:1 `accounts`；可关联 `members`、审核账号 |
| `member_bindings` | 已确认账号与队员的一对一绑定 | 唯一关联 `accounts` 和 `members` |
| `members` | 队员档案 | 1:N 报名、统计、媒体、余额流水 |
| `media_assets` | COS 对象索引 | 由队员媒体、比赛媒体引用 |
| `member_media` | 队员头像、球员视频和照片墙 | N:1 `members`、`media_assets` |
| `matches` | 比赛基本信息 | 1:N 报名、标签、媒体、球队、比赛结果 |
| `match_tags` | 比赛标签 | N:1 `matches` |
| `match_media` | 比赛封面、现场照片、视频 | N:1 `matches`、`media_assets` |
| `match_signups` | 每场比赛每位队员的当前报名状态 | N:1 `matches`、`members`，组合唯一 |
| `match_signup_events` | 报名/取消历史 | N:1 `matches`、`members`、可选 `accounts` |
| `match_results` | 比赛结果发布状态和冠军 | 1:1 `matches`，冠军关联球队 |
| `match_teams` | 赛果中的队伍 | N:1 `matches` |
| `match_team_players` | 球队内队员得分、助攻、篮板 | N:1 `match_teams`、`members` |
| `match_games` | 半决赛、决赛等单场比分 | N:1 `matches`，两端关联 `match_teams` |
| `match_period_scores` | 每节/每阶段的队伍得分 | N:1 `matches`、`match_teams`，可关联 `match_games` |
| `member_balance_transactions` | 充值、消费、退款、余额调整流水 | N:1 `members`，不可覆盖已提交流水 |

## 字段草案

### 账号与队员身份

**`accounts`**

- `id text PRIMARY KEY`：现有 `authUsers.id`，微信账号可继续用 OpenID 的稳定摘要生成。
- `wechat_open_id text UNIQUE`：服务端验证和账号去重；禁止写入日志/响应。
- `phone_country_code text`、`phone text`：微信手机号授权结果；手机号不返回未脱敏值给非授权用户。
- `display_name text`、`created_at timestamptz`、`last_login_at timestamptz`、`disabled_at timestamptz NULL`。
- 不把当前视图角色当作权限来源；JWT 中的角色在每次授权时必须根据数据库授权与绑定重新校验。

**`account_roles`**

- `account_id text REFERENCES accounts(id)`、`role text CHECK (role IN ('admin'))`、`granted_by text NULL REFERENCES accounts(id)`、`created_at timestamptz`。
- 组合主键 `(account_id, role)`。队员权限由已确认绑定获得，访客不需要写成角色记录；“当前切换到哪个身份”是偏好，不产生新权限。

**`account_consents`**

- `id text PRIMARY KEY`、`account_id text REFERENCES accounts(id)`、`consent_version text`、`accepted_at timestamptz`、`source text`。
- 保存每次同意，而不是在账号表覆盖旧版本；同一账号可重复接受新版本。

**`member_binding_requests`**

- `id text PRIMARY KEY`、`account_id text REFERENCES accounts(id)`、`status text CHECK (status IN ('pending','confirmed','rejected'))`。
- `candidate_member_id text NULL REFERENCES members(id)`；若手机号仅匹配一个档案，可供管理端预选，不直接据此授予权限。
- `requested_at timestamptz`、`decided_at timestamptz NULL`、`decided_by text NULL REFERENCES accounts(id)`、`decision_note text NULL`。
- 部分唯一索引确保每个账号最多一个待处理申请。`member_bindings` 采用独立表：`account_id` 和 `member_id` 各自唯一，记录 `bound_at` 与 `bound_by`；解除绑定必须有明确流程并留审计记录。
- 确认绑定在一个事务内锁定账号和队员，检查手机号一致、双方未绑定其他对象，再插入绑定并更新申请状态。

**`member_bindings`**

- `account_id text PRIMARY KEY REFERENCES accounts(id)`、`member_id text UNIQUE NOT NULL REFERENCES members(id)`、`bound_at timestamptz NOT NULL`、`bound_by text NULL REFERENCES accounts(id)`。
- 表中只存已确认绑定；待处理和拒绝记录留在申请表，管理端不会仅凭手机号匹配自动授权。

**`members`**

- `id text PRIMARY KEY`、`name text NOT NULL`、`number text`、`position text`、`phone text`、`joined_at date`、`bio text`、`is_active boolean NOT NULL DEFAULT true`、`created_at`、`updated_at`。
- 手机号唯一性建议先用“非空唯一”约束；球衣号码是否唯一要看队伍规则，确认前不加全局唯一约束。
- 不把 `scoreAvg`、`reboundAvg`、`attendance`、`games` 当权威列：从已公布赛果和报名/出勤记录计算。
- 旧数据只有一个荣誉总数时，先保留 `manual_honors_count integer NOT NULL DEFAULT 0`；之后可逐条维护荣誉记录。冠军数根据已发布结果计算。

### 媒体

**`media_assets`**

- `id text PRIMARY KEY`、`provider text CHECK (provider = 'cos')`、`bucket text`、`object_key text UNIQUE`、`media_type text CHECK (media_type IN ('image','video'))`。
- `content_type text`、`size_bytes bigint CHECK (size_bytes >= 0)`、`checksum text NULL`、`duration_ms bigint NULL`、`created_by text NULL REFERENCES accounts(id)`、`created_at timestamptz`、`deleted_at timestamptz NULL`。
- 不存 SecretId/SecretKey，不将 COS 私有凭据交给小程序。对象键可迁移，数据库不依赖原始完整 URL。

**`member_media` / `match_media`**

- 两表都含 `id text PRIMARY KEY`、所属队员/比赛外键、`asset_id REFERENCES media_assets(id)`、`thumbnail_asset_id text NULL REFERENCES media_assets(id)`、`role text`、`sort_order integer DEFAULT 0`、`title text NULL`、`created_at`。
- `member_media.role`：`avatar`、`profile_video`、`gallery`；`match_media.role`：`cover`、`gallery`、`video`。
- 头像和封面可对“所属实体 + role”加唯一约束；照片墙和比赛图片按 `sort_order` 排序。
- 图片缩略图首版可作为独立 `media_assets` 由链接字段 `thumbnail_asset_id` 引用；若现有上传不产缩略图，该字段可空。

### 比赛与结果

**`matches`**

- `id text PRIMARY KEY`、`title text NOT NULL`、`status text CHECK (status IN ('upcoming','live','completed'))`。
- `start_at timestamptz NOT NULL`、`end_at timestamptz NOT NULL`、`signup_deadline timestamptz NOT NULL`，约束 `end_at > start_at` 且 `signup_deadline <= start_at`。
- `location text NOT NULL`、`max_players integer CHECK (max_players BETWEEN 2 AND 500)`、`description text`、`created_by text NULL REFERENCES accounts(id)`、`request_key text NULL`、`created_at`、`updated_at`。
- 对 `(created_by, request_key)` 建部分唯一索引，承接目前创建比赛的幂等请求。

**`match_tags` / `match_media`**

- `match_tags(match_id, tag)` 组合主键。
- `match_media` 记录封面、照片、视频及排序，不在 `matches` 里保存 URL 数组。

**`match_signups` / `match_signup_events`**

- 当前状态表 `match_signups`：`match_id`、`member_id` 组合主键，`status CHECK (status IN ('signed','cancelled'))`、`signed_at`、`cancelled_at NULL`。
- 历史表 `match_signup_events`：`id text PRIMARY KEY`、`match_id`、`member_id`、`event_type CHECK (event_type IN ('signed','cancelled'))`、`created_at`、`actor_account_id NULL`。
- 报名事务先锁定比赛行，再检查状态、报名截止、开始时间、重复报名和当前有效报名数是否达到 `max_players`，最后写当前状态与事件。取消也在截止前事务完成。
- 出勤口径目前是“已完成比赛的有效报名”；如果未来要支持实际签到，新增独立 `match_attendance`，不要把报名等同于实际到场。

**`match_results` / `match_teams` / `match_team_players` / `match_games` / `match_period_scores`**

- `match_results`：`match_id PRIMARY KEY REFERENCES matches(id)`、`published boolean`、`champion_team_id text NULL`、`published_at NULL`、`updated_at`。对 `(match_id, champion_team_id)` 建复合外键，确保冠军队伍属于本场比赛。
- `match_teams`：`id text PRIMARY KEY`、`match_id REFERENCES matches(id)`、`name text NOT NULL`、`sort_order integer`、`final_score integer NULL CHECK (final_score >= 0)`；增加 `UNIQUE(match_id,id)` 供同场结果外键约束。
- `match_team_players`：`team_id REFERENCES match_teams(id)`、`member_id REFERENCES members(id)`、`points integer DEFAULT 0`、`assists integer DEFAULT 0`、`rebounds integer DEFAULT 0`，组合主键 `(team_id,member_id)`。
- `match_games`：`id text PRIMARY KEY`、`match_id`、`round_name text`、`team_a_id`、`team_b_id`、`score_a integer`、`score_b integer`、`sort_order integer`。对 `(match_id, id)` 建唯一约束；两支球队用 `(match_id, team_id)` 复合外键确保属于本场比赛，并约束两队不能相同。
- `match_period_scores`：`id text PRIMARY KEY`、`match_id`、`game_id NULL`、`team_id`、`period_number integer CHECK (period_number > 0)`、`score integer CHECK (score >= 0)`；同场同队同节唯一。`game_id` 可空以容纳目前只记录整场节次分数的形式。
- 发布结果时在一个事务里校验球队、队员、比分和冠军归属；只有比赛已结束才能发布。历史分数可反序列化成当前 `result` API 格式。

### 余额流水

**`member_balance_transactions`**

- `id text PRIMARY KEY`、`member_id text REFERENCES members(id)`、`category text CHECK (category IN ('top_up','expense','refund','adjustment'))`。
- `direction text CHECK (direction IN ('credit','debit'))`、`amount_cents bigint CHECK (amount_cents > 0)`、`occurred_at timestamptz`、`note text`、`created_by text NULL REFERENCES accounts(id)`、`created_at timestamptz`、`legacy_ref text NULL`。
- 充值接口在单一数据库事务中插入 `top_up/credit` 流水。余额 = credit 总额 - debit 总额；消费和调整都追加流水，不回写覆盖历史。低流量首版可直接聚合，不需要余额冗余列。
- 迁移真实数据前核实原始金额单位和历史语义，再统一换算为分；不能只根据演示 seed 推断线上金额。

## 关键索引

- `members(phone)` 的非空唯一索引；按 `is_active, number` 查询队员索引。
- `matches(status, start_at DESC)`、`matches(signup_deadline)`。
- `match_signups(member_id, status, match_id)`；当前表主键支持按场查询名单。
- `match_games(match_id, sort_order)`、`match_teams(match_id, sort_order)`、`match_team_players(member_id)`。
- `member_balance_transactions(member_id, occurred_at DESC)`。
- 各媒体关联表 `(所属实体, role, sort_order)`；`media_assets.object_key` 唯一。

## 迁移映射和待确认点

当前演示/本地结构把 `matches.signups`、`matches.result.teams/games/periodScores` 嵌套保存；转换脚本需拆进上述子表。`members.avatar/videoUrl/photos` 与比赛 URL 数组需解析成媒体关联，旧 `/static/...` 内容要先判断是随站点代码保留还是确有业务媒体需要转存 COS。

CloudBase 真实数据导出后，先做字段/值域盘点但不打印手机号、OpenID 等敏感值，再确认：手机号重复处理、同名队员编号规则、旧余额单位、历史比赛中没有 ID 的球队/比赛如何生成稳定 ID、人工荣誉数如何保留、媒体 URL 到 COS 对象键的映射。上述确认完成后再生成 migration 和导入脚本。
