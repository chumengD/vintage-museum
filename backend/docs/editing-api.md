# 编辑、删除与修改历史接口（V8-A + V9）

原型把「多人共同维护」作为核心卖点：内容详情页有「编辑本版本」「查看修改历史」「贡献者：用户 A、用户 B、用户 C　查看全部」。

V8-A 是编辑能力的最小闭环：任何登录用户都可以编辑已发布对象，删除只允许创建者，每次编辑留下修订记录。V9 引入草稿与发布后：**草稿只有属主可编辑/删除，他人访问返回 404；已发布对象保持 V8-A 规则。** 标签、资料来源、正文、版本图标等字段仍属后续 V12/V13。

相关文档：[总览与约定](api-overview.md)、[系列接口](series-api.md)、[版本接口](version-api.md)、[评论接口](comments-api.md)、[收藏接口](favorites-api.md)。

## 数据模型

### V8 `content_revisions`

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | UUID | 主键 |
| `target_type` | VARCHAR(16) | `SERIES` 或 `VERSION` |
| `target_id` | UUID | 被编辑对象 |
| `revision_no` | INT | 同一对象内递增，从 1 开始 |
| `editor_id` | UUID | 编辑者，外键 `app_users(id)` |
| `changes` | TEXT | JSON 数组字符串 `[{field, oldValue, newValue}]` |
| `note` | VARCHAR(200) NULL | 可选编辑说明 |
| `created_at` | TIMESTAMPTZ | 编辑时间 |

- 唯一键 `(target_type, target_id, revision_no)`；索引 `(target_type, target_id, revision_no)` 与 `(editor_id)`。
- `revision_no` 由业务层在同一事务内取当前最大值加一；对象行在编辑前用 `PESSIMISTIC_WRITE` 锁住，避免同一对象并发写修订。
- `changes` 只记录真正变化的字段；未变化字段不出现。旧值/新值是人类可读文本：平台代码转中文名、平台数组用顿号连接、分类转中文名、`null` 记为 JSON `null`。
- 创建对象时写 `revisionNo=1`，`changes` 为全部初始字段（`oldValue=null`），`note` 固定为 `创建`。
- 修订随对象删除级联删除；不做软删除、回收站、回滚。

### 与后续版本的边界

V8-A 的 `software_series` / `software_versions` 没有 `status`、`tags`、`sourceUrl`、`body`、`numberStatus`、`dateStatus`、`iconChoice` 等字段。PATCH 收到这些字段会在 `fieldErrors` 中返回「当前版本暂不支持该字段」，整单 400，不做静默忽略。

## 接口

### 编辑系列

`PATCH /api/series/{seriesId}`

需要登录 Cookie、白名单 `Origin`、`X-App-Request: museum-web`、`Content-Type: application/json`。任何登录用户可编辑。

请求体为部分更新，只传需要改的字段：

```json
{
  "name": "QQ 软件系列",
  "description": "收集 QQ 各平台的历史版本、截图与界面变化。",
  "category": "INSTANT_MESSAGING",
  "platforms": ["WINDOWS", "ANDROID"],
  "note": "补充平台",
  "expectedUpdatedAt": "2026-10-27T08:00:00Z"
}
```

允许字段：`name`、`description`、`category`、`platforms`、`note`、`expectedUpdatedAt`。

- `name`：字符串，strip 后 1～100 字符；已发布系列名称经 NFKC、去空白与不可见字符并转小写后唯一，冲突返回 409 `SERIES_ALREADY_EXISTS`，`details` 带已有系列 `existingSeriesId`、`existingSeriesName`。
- `description`：字符串，strip 后 1～1000 字符；不允许清空。
- `category`：`INSTANT_MESSAGING`、`BROWSER`、`MEDIA`、`OTHER` 之一。
- `platforms`：非空、不重复、最多 6 个，取值 `WINDOWS`、`ANDROID`、`IOS`、`MACOS`、`LINUX`、`OTHER`；不能删除已被该系列现有版本使用的平台，否则 400，`fieldErrors.platforms` 说明。
- `note`：可选，strip 后 ≤200 字符；空串视为不写说明。
- `expectedUpdatedAt`：可选，ISO-8601 Instant；与当前 `updatedAt` 不相等返回 409 `CONCURRENT_MODIFICATION`，不写入。
- 没有实际变化时返回 200，`revision` 为 `null`，不更新 `updatedAt`。

成功返回 `200`：

```json
{
  "series": {
    "id": "系列 UUID",
    "name": "QQ 软件系列",
    "description": "收集 QQ 各平台的历史版本、截图与界面变化。",
    "category": "INSTANT_MESSAGING",
    "platforms": ["ANDROID", "WINDOWS"],
    "iconUrl": "/api/series/系列UUID/icon",
    "versionCount": 3,
    "favoriteCount": 2,
    "favoritedByMe": false,
    "createdBy": "用户 UUID",
    "createdAt": "2026-10-29T08:00:00Z",
    "updatedAt": "2026-10-30T08:00:00Z"
  },
  "revision": {
    "id": "修订 UUID",
    "revisionNo": 2,
    "createdAt": "2026-10-30T08:00:00Z"
  }
}
```

### 编辑版本

`PATCH /api/versions/{versionId}`

请求头同上。任何登录用户可编辑。

```json
{
  "versionNumber": "1.2",
  "platform": "WINDOWS",
  "releaseDate": "2001-05-01",
  "description": "主界面、聊天窗口与设置页的截图与说明。",
  "note": "补充发布日期"
}
```

允许字段：`versionNumber`、`platform`、`releaseDate`、`description`、`note`、`expectedUpdatedAt`。

- `versionNumber`：字符串，strip 后 1～100 字符；不允许清空；同系列、同平台、同版本号（小写归一）冲突返回 409 `VERSION_ALREADY_EXISTS`。
- `platform`：必须属于所属系列的平台，否则 400 `fieldErrors.platform`；改平台后按新平台校验版本号唯一性。
- `releaseDate`：`YYYY-MM-DD` 真实日期；显式传 `null` 或空串表示清空。
- `description`：≤5000 字符；显式传 `null` 或空串表示清空。
- `note`、`expectedUpdatedAt` 语义同系列编辑。
- 编辑成功会同时更新版本的 `updatedAt` 和所属系列的 `updatedAt`；不改 `createdBy`、`createdAt`。
- 没有实际变化时返回 200，`revision` 为 `null`。

成功返回 `200`：

```json
{
  "version": {
    "id": "版本 UUID",
    "seriesId": "系列 UUID",
    "versionNumber": "1.2",
    "platform": "WINDOWS",
    "releaseDate": "2001-05-01",
    "description": "主界面、聊天窗口与设置页的截图与说明。",
    "commentCount": 4,
    "favoriteCount": 1,
    "favoritedByMe": false,
    "createdBy": "用户 UUID",
    "createdAt": "2026-10-29T08:00:00Z",
    "updatedAt": "2026-10-30T08:00:00Z"
  },
  "revision": {
    "id": "修订 UUID",
    "revisionNo": 2,
    "createdAt": "2026-10-30T08:00:00Z"
  }
}
```

### 删除系列

`DELETE /api/series/{seriesId}`

需要登录 Cookie 与写请求头。仅创建者可删除，其他人 403 `NOT_RESOURCE_OWNER`。

- 系列下存在任何版本时返回 409 `SERIES_NOT_EMPTY`，需先删除版本。
- 成功返回 `204`。事务内删除系列收藏与系列修订，提交后删除系列图标文件；文件删除失败只记日志，不回滚。
- 本期没有标签关联；不提供软删除或恢复。

### 删除版本

`DELETE /api/versions/{versionId}`

仅创建者可删除，其他人 403 `NOT_RESOURCE_OWNER`。成功返回 `204`，事务内级联删除：

- 全部截图记录；
- 全部评论与回复（按 `version_id` 一次删除）；
- 版本收藏记录；
- 版本修订记录；
- 版本本身，并更新所属系列 `updatedAt`。

提交后删除截图磁盘文件；文件删除失败只记日志。本期没有版本图标与标签关联。

### 修改历史

`GET /api/series/{seriesId}/revisions?page=0&size=20`
`GET /api/versions/{versionId}/revisions?page=0&size=20`

公开接口。按 `revisionNo` 倒序（最新在前），分页结构同通用约定。目标不存在返回 404。

```json
{
  "items": [
    {
      "id": "修订 UUID",
      "revisionNo": 3,
      "editor": { "id": "用户 UUID", "displayName": "用户 B", "avatarUrl": null },
      "changes": [
        { "field": "releaseDate", "oldValue": null, "newValue": "2001-05-01" },
        { "field": "description", "oldValue": null, "newValue": "补充说明" }
      ],
      "note": "补充发布日期",
      "createdAt": "2026-10-30T08:00:00Z"
    }
  ],
  "page": 0,
  "size": 20,
  "totalElements": 3,
  "totalPages": 1
}
```

- 作者投影：`displayName` 取 `username`（V10 资料字段尚未实现），`avatarUrl` 固定 `null`；用户已删除时显示「已注销用户」。
- 修订列表不返回完整快照；单条详情用下面的接口。

`GET /api/revisions/{revisionId}`

公开接口。返回单条修订，结构同列表项，另带 `targetType`、`targetId`、`targetLabel`：

```json
{
  "revision": {
    "id": "修订 UUID",
    "targetType": "VERSION",
    "targetId": "版本 UUID",
    "targetLabel": "QQ 9.9 版本记录",
    "revisionNo": 3,
    "editor": { "id": "用户 UUID", "displayName": "用户 B", "avatarUrl": null },
    "changes": [{ "field": "releaseDate", "oldValue": null, "newValue": "2001-05-01" }],
    "note": "补充发布日期",
    "createdAt": "2026-10-30T08:00:00Z"
  }
}
```

`targetLabel`：系列为系列名；版本为「系列名 版本号 版本记录」。

### 贡献者

`GET /api/series/{seriesId}/contributors`
`GET /api/versions/{versionId}/contributors`

公开接口。按编辑次数倒序、最近编辑时间倒序。目标不存在返回 404。

```json
{
  "items": [
    {
      "user": { "id": "用户 UUID", "displayName": "用户 A", "avatarUrl": null },
      "editCount": 5,
      "lastEditedAt": "2026-10-30T08:00:00Z"
    }
  ],
  "totalContributors": 3
}
```

- 贡献者 = 修订记录里的去重编辑者。
- 若创建者没有任何修订（V8 之前的历史数据），补一条 `editCount=1`、`lastEditedAt=对象 createdAt`。
- `items` 最多 50 条；`totalContributors` 是去重后的总数，不受 50 条截断影响。
- 不接受分页参数。

## 权限与可见性

| 操作 | 系列 | 版本 |
| --- | --- | --- |
| 编辑（PATCH） | 任意登录用户 | 任意登录用户 |
| 删除（DELETE） | 仅创建者 | 仅创建者 |
| 查看修订/贡献者 | 公开 | 公开 |

## 错误

| 状态 | code | 场景 |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | 字段类型/长度/枚举错误、未知字段、平台不属于系列、删除已用平台、日期格式错、`note` 超长、`expectedUpdatedAt` 格式错 |
| 401 | `AUTH_REQUIRED` / `TOKEN_INVALID` / `TOKEN_EXPIRED` / `AUTH_INVALID` | 未登录或凭据失效 |
| 403 | `REQUEST_FORBIDDEN` | 写请求缺少 Origin 或 `X-App-Request` |
| 403 | `NOT_RESOURCE_OWNER` | 非创建者删除对象 |
| 404 | `SERIES_NOT_FOUND` / `VERSION_NOT_FOUND` / `REVISION_NOT_FOUND` | 对象不存在、已删除，或是他人草稿 |
| 409 | `SERIES_ALREADY_EXISTS` / `VERSION_ALREADY_EXISTS` | 改名或改版本号后冲突 |
| 409 | `SERIES_NOT_EMPTY` | 系列仍有版本时删除 |
| 409 | `CONCURRENT_MODIFICATION` | `expectedUpdatedAt` 不匹配 |

## 实施影响

- 新增 `PATCH`、`DELETE` 与只读修订/贡献者路径。P0 已统一 `ApiRequestPolicy`：所有 `/api` 非 GET/HEAD 请求要求 Origin 与 `X-App-Request`，CORS 放行全部方法，CSRF 仅豁免 `/api` 写请求，JWT 对所有 `/api` 尝试可选认证。编辑接口无需再改安全配置。
- 对象更新与修订写入在同一事务；`changes.field` 使用驼峰字段名，前端按字段名映射中文标签（`versionNumber` → 「版本号」等）。
- 版本删除涉及截图磁盘文件与多表级联：事务内删记录，提交后删文件。
- 修改/删除已发布对象沿用 V8-A；草稿仅属主可见可改，他人 404。所有公开读路径只返回 `PUBLISHED`，草稿在详情、列表、修订、贡献者、评论、截图中对非属主隐藏。

## 前端联调示例

```javascript
async function saveVersion(versionId, patch) {
  const response = await fetch(`/api/versions/${versionId}`, {
    method: 'PATCH', credentials: 'include',
    headers: { 'Content-Type': 'application/json', 'X-App-Request': 'museum-web' },
    body: JSON.stringify(patch)
  });
  if (response.status === 409) {
    const error = await response.json();
    if (error.code === 'CONCURRENT_MODIFICATION') {
      return { conflict: true }; // 提示「他人刚修改过，刷新后重试」
    }
    throw new Error(error.code);
  }
  return response.json();
}

const history = await fetch(`/api/versions/${versionId}/revisions?page=0&size=20`)
  .then(r => r.json());
```

编辑成功后用响应里的 `revision.revisionNo` 提示「已保存为第 N 次修改」，并刷新 `updatedAt`；`revision` 为 `null` 表示没有实际变化。

## 本次不包含

- 标签、资料来源、正文、版本图标（V12/V13）。
- 修订回滚/撤销、字段级 diff 高亮。
- 编辑审批、半保护页面、锁定。
- 编辑冲突三方合并。
- 管理员强制删除与批量操作。
- 对象别名、重定向（改名后旧名称不保留跳转）。
