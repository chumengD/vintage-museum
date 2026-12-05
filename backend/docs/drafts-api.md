# 草稿与发布接口

原型中「创建系列」「添加内容」「发布版本」三个页面都有「保存草稿 / 预览 / 发布」三个按钮，个人主页有「草稿箱（2）」子 tab 和「继续编辑 / 删除」操作。草稿的价值是：资料一时查不全也能先存下来，之后再补。

设计上草稿不是独立实体，而是**系列与版本的 `status` 状态**：`DRAFT` 或 `PUBLISHED`。草稿复用同一套字段、同一套图标/截图/标签上传能力，发布只是补齐校验并改状态。这样不需要维护两套表，也不会出现「草稿转发布时字段对不上」的问题。

相关文档：[总览与约定](api-overview.md)、[编辑接口](editing-api.md)、[标签与来源接口](tags-source-icon-api.md)、[系列接口](series-api.md)、[版本接口](version-api.md)。

## 数据模型

V9 迁移给 `software_series`、`software_versions` 增加：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `status` | VARCHAR(16) | `DRAFT` / `PUBLISHED`，默认 `PUBLISHED`（保证历史数据已发布） |
| `published_at` | TIMESTAMP NULL | 首次发布时间；草稿为 `null`，历史数据回填为 `created_at` |

同时新增“仅发布时非空”的影子唯一键（H2 不支持部分唯一索引，用影子列兼容 H2/PostgreSQL）：

- 系列：新增 `published_normalized_name`，唯一约束 `uk_series_published_name(published_normalized_name)`；草稿该列为 `null`，因此草稿之间、草稿与已发布之间可以同名；发布时写入小写名称，冲突返回 409。
- 版本：新增 `published_normalized_number`，唯一约束 `uk_versions_published_number(series_id, platform, published_normalized_number)`；草稿该列为 `null`，发布时写入小写版本号，冲突返回 409。

草稿还要表达「五项必须显式选择」中的版本号/时间/图标/截图，V9 同时落地后续来源字段所需的最小子集（版本表）：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `number_status` | VARCHAR(16) | `EXACT` / `RANGE` / `UNKNOWN`，默认 `EXACT` |
| `number_text` | VARCHAR(100) | 版本号范围或补充文本 |
| `date_status` | VARCHAR(16) | `EXACT` / `RANGE` / `UNKNOWN`，默认按 `release_date` 推导 |
| `release_date_text` | VARCHAR(100) | 日期范围或补充文本 |
| `icon_choice` | VARCHAR(16) | `INHERIT` / `UPLOAD` / `NONE`，默认 `INHERIT` |
| `screenshots_omitted` | BOOLEAN | 是否明确选择「截图暂缺」，默认 `false` |

`icon_choice` 与 `icon_storage_key` 的关系：`INHERIT` 时不存版本图标、沿用系列图标；`NONE` 时明确显示占位图；`UPLOAD` 需要版本图标，但当前接口尚未开放上传，传 `UPLOAD` 返回 400「版本自定义图标暂未开放」。

## 接口

### 创建草稿

沿用现有创建接口，在 `metadata` / 请求体中加 `status`：

`POST /api/series`（multipart，`metadata.status = "DRAFT"`）

`POST /api/series/{seriesId}/versions`（JSON，`"status": "DRAFT"`）

草稿的校验比发布宽松：

- 系列：`name` 仍必填（去空白 1～100 字符，用于草稿箱展示）；`description`、`category`、`platforms` 可缺省；`platforms` 可传空数组。
- 版本：`platform` 仍必填；若父系列已选平台则必须属于其一，若父系列尚未选择平台则允许任意合法平台代码，发布时再收紧；`versionNumber` 可缺省，其余字段均可缺省。草稿版本可建在本人草稿系列或任一已发布系列下，仅属主可见。
- 直接创建 `status=PUBLISHED`（省略 `status` 的默认值）要求父系列已发布；对草稿系列直接创建已发布版本返回 409 `SERIES_NOT_PUBLISHED`。
- 草稿创建成功返回 `201`，`status` 为 `"DRAFT"`，`publishedAt` 为 `null`。
- 草稿不能被其他人看到：`GET /api/series/{id}`、`GET /api/versions/{id}` 对非属主返回 404 `SERIES_NOT_FOUND` / `VERSION_NOT_FOUND`；图标、修订、贡献者、截图、评论接口同样按草稿属主过滤；列表、搜索、统计、收藏一律不返回草稿。

### 修改草稿

`PATCH /api/series/{id}`、`PATCH /api/versions/{id}`，字段与规则见 [编辑接口](editing-api.md)，唯一区别是草稿的校验按上面的宽松规则执行，且只有属主可以调用。

草稿也写修订记录，但修订列表对非属主 404，避免通过修订反推草稿内容。

### 发布

`POST /api/series/{id}/publish`
`POST /api/versions/{id}/publish`

需要登录 Cookie、白名单 `Origin`、`X-App-Request: museum-web`。无请求体。只有草稿属主可以发布；对象不存在、已删除或属于他人一律 404，不暴露草稿存在性。

版本发布还要求父系列已发布，否则 409 `SERIES_NOT_PUBLISHED`。

发布前置校验（不满足返回 400 `DRAFT_INCOMPLETE`，`fieldErrors` 逐项列出）：

系列：

- `name` 1～100 字符；
- `description` 1～1000 字符；
- `category` 为四个分类代码之一；
- `platforms` 非空、不重复、≤6；
- 名称在该状态下的已发布系列中不冲突（按 NFKC、去空白与不可见字符、转小写比较），冲突返回 409 `SERIES_ALREADY_EXISTS`，`details` 带已有系列 `existingSeriesId`、`existingSeriesName`。

版本（原型「以下五项都必须设置：提供资料、设置范围，或明确选择暂缺」）：

| 项目 | 满足条件 |
| --- | --- |
| 版本号 | `numberStatus=EXACT` 且有 `versionNumber`；或 `RANGE` 且有 `numberText`；或 `UNKNOWN`（明确暂缺） |
| 版本时间 | `dateStatus=EXACT` 且有 `releaseDate`（YYYY-MM-DD）；或 `RANGE` 且有 `releaseDateText`；或 `UNKNOWN` |
| 平台 | `platform` 已设置且属于系列平台 |
| 图标 | `iconChoice` 为 `INHERIT`、`NONE`；`UPLOAD` 当前不支持 |
| 截图 | 至少一张截图，或 `screenshotsOmitted=true` |

发布动作：

- 把 `status` 改为 `PUBLISHED`，首次发布写入 `published_at=now`；
- 写入影子唯一键 `published_normalized_name` / `published_normalized_number`，并重新执行发布态唯一性校验；
- 写一条修订，`note` 为 `发布`；
- 更新所属系列 `updatedAt`；
- 返回 `200`，响应为完整的对象（同详情），`status` 为 `PUBLISHED`。

```json
{
  "series": {
    "id": "系列 UUID",
    "name": "QQ 软件系列",
    "status": "PUBLISHED",
    "publishedAt": "2026-10-30T08:00:00Z",
    "updatedAt": "2026-10-30T08:00:00Z"
  }
}
```

已发布对象再次调用发布返回 409 `ALREADY_PUBLISHED`。发布不可逆：不提供「撤回为草稿」；需要隐藏内容时由创建者删除。

### 草稿箱

`GET /api/me/drafts?target=ALL&page=0&size=20`

需要登录 Cookie。只返回当前用户自己的草稿，按 `updatedAt` 倒序。

- `target`：`ALL`（默认）、`SERIES`、`VERSION`。
- 响应项统一为：

```json
{
  "items": [
    {
      "targetType": "VERSION",
      "id": "版本 UUID",
      "title": "未完成的资料整理",
      "series": { "id": "系列 UUID", "name": "QQ" },
      "category": "INSTANT_MESSAGING",
      "updatedAt": "2026-10-27T08:00:00Z",
      "missingFields": ["versionNumber", "screenshots"]
    }
  ],
  "page": 0,
  "size": 20,
  "totalElements": 2,
  "totalPages": 1
}
```

- `title`：系列用 `name`；版本用 `versionNumber`，没有时用「未命名版本」。
- `missingFields`：发布前仍缺的项目，取值 `name`、`description`、`category`、`platforms`（系列）与 `versionNumber`、`releaseDate`、`platform`、`icon`、`screenshots`（版本），供草稿箱显示「还差几项」。
- `series`：版本项返回 `{id,name}`；系列草稿该项为 `null`。
- 草稿箱数量即 `totalElements`（原型「草稿箱（2）」）。

### 删除草稿

`DELETE /api/series/{id}`、`DELETE /api/versions/{id}`，仅属主，规则见 [编辑接口](editing-api.md)。草稿删除不触发 `SERIES_NOT_EMPTY`（草稿系列下的草稿版本一并删除）。

## 权限与可见性

- 草稿的可见范围只有属主：详情、修订、贡献者、草稿箱全部按登录用户过滤，其他人一律 404。
- 草稿不进入系列列表、版本列表、搜索结果、统计计数、收藏、公开档案贡献数。
- 发布是单向的；发布后按已发布对象规则参与所有公开查询。
- 属主删除已发布对象走编辑接口的删除规则，与草稿删除共用端点，区别只在状态。

## 错误

| 状态 | code | 场景 |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | 字段格式错误、分页/UUID 错误、草稿字段类型错误 |
| 400 | `DRAFT_INCOMPLETE` | 发布时必填项缺失，`fieldErrors` 列出缺失项 |
| 401 | `AUTH_REQUIRED` / `TOKEN_INVALID` / `TOKEN_EXPIRED` / `AUTH_INVALID` | 未登录或凭据失效 |
| 403 | `REQUEST_FORBIDDEN` | 写请求缺少 Origin 或 `X-App-Request` |
| 403 | `NOT_RESOURCE_OWNER` | 修改/删除他人**已发布**对象 |
| 404 | `SERIES_NOT_FOUND` / `VERSION_NOT_FOUND` | 对象不存在、已删除，或为他人草稿 |
| 409 | `SERIES_NOT_PUBLISHED` | 在草稿系列下直接创建已发布版本，或发布其下版本 |
| 409 | `SERIES_ALREADY_EXISTS` / `VERSION_ALREADY_EXISTS` | 发布时与已发布对象重名 |
| 409 | `ALREADY_PUBLISHED` | 对已发布对象重复发布 |
| 409 | `CONCURRENT_MODIFICATION` | `expectedUpdatedAt` 不匹配，或并发发布 |

## 实现结果

- V9 已落地：`status`、`published_at`、影子唯一键与版本三态/图标/截图字段；Flyway 在 H2 与 PostgreSQL 上均可重放。
- `SeriesService` / `VersionService` 已按状态分支：创建、编辑、发布、删除、详情、列表、计数、图标、修订、贡献者、截图、评论、收藏均已接入 `ContentVisibility` 与 `PublishValidator`。
- `GET /api/me/drafts` 已实现，`missingFields` 与发布校验共用 `PublishValidator`，避免前端重复实现规则。
- 公开列表、统计、收藏、贡献只计入 `PUBLISHED`；本人贡献列表保留草稿并用 `draft` 标记。
- 仍有后续项：版本自定义图标 `UPLOAD` 未开放；V12 标签/来源字段未落地；搜索与统计接口仍为设计。

## 前端联调示例

```javascript
// 保存草稿（版本），再续编辑
async function saveDraft(seriesId, draft) {
  const response = await fetch(`/api/series/${seriesId}/versions`, {
    method: 'POST', credentials: 'include',
    headers: { 'Content-Type': 'application/json', 'X-App-Request': 'museum-web' },
    body: JSON.stringify({ ...draft, status: 'DRAFT' })
  });
  return response.json(); // version.id、status=DRAFT
}

async function publishVersion(versionId) {
  const response = await fetch(`/api/versions/${versionId}/publish`, {
    method: 'POST', credentials: 'include',
    headers: { 'X-App-Request': 'museum-web' }
  });
  if (response.status === 400) {
    const error = await response.json();
    if (error.code === 'DRAFT_INCOMPLETE') {
      return { missing: Object.keys(error.fieldErrors) };
    }
  }
  return response.json(); // version.status=PUBLISHED
}

// 草稿箱
const drafts = await fetch('/api/me/drafts?target=ALL&page=0&size=20', {
  credentials: 'include'
}).then(r => r.json());
```

「预览」直接调用已发布详情接口 `GET /api/versions/{id}`（属主可读草稿），无需单独接口。

## 本次不包含

- 自动保存草稿（前端定时 PATCH 即可，无需专门接口）。
- 草稿预览的公开分享链接。
- 定时发布、发布审批。
- 撤回发布、版本回收站。
- 截图、评论的草稿状态。
