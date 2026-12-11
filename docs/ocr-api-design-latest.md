# OCR 大模型统一文档解析接口设计

> 同步：`POST /v1/parse` · 异步：`POST /v1/async/parse`  
> 内容模型：`unified-parse/v2` · 任务模型：`parse-job/v1`
>
> 文档版本 5.0 · 2026-12-02 · 状态：合并设计稿，冻结前需完成契约文件与契约测试  

---

## 1. 文档目标与规范语言

本文定义同一套 OCR 文档解析能力的同步与异步 API。两种执行模式共用输入、模型路由、适配器、统一结果、错误、安全和计费语义，避免形成两套逐渐漂移的契约。

本文中的“必须 / 禁止 / 应当 / 可以”为规范性约束。文档描述的是目标契约，不代表仓库当前实现已经全部满足；实施差距见附录。

### 1.1 核心设计原则

1. **一次一个文档**：同步请求和异步任务均只处理一个文档，不以单文档 `pages[]` 冒充批量结果。
2. **同一内容模型**：所有引擎先归一到 `unified-parse/v2`，再按 Accept 投影为统一、OpenAI 或 Mistral 外形。
3. **结构单一数据源**：`blocks[]` 是结构与语义的权威来源，`assets[]` 是二进制资源的权威来源，Markdown/HTML/LaTeX 是页面投影。
4. **显式完成度**：任务执行成功不等于内容完整；截断必须通过 `finish_reason`、`complete` 和 `truncation` 显式表达。
5. **能力诚实**：引擎不能提供的结构不伪造；网关增强能力与模型原生能力分开声明。
6. **持久化优先**：异步 202 表示任务与投递记录已持久化，不表示已经入队成功或最终可解析。
7. **安全默认值**：文档、任务、结果和资产默认私有；URL、日志、缓存和 Webhook 均按敏感数据处理。

### 1.2 v5.0 的关键完善

- 内容模型升级为 `unified-parse/v2`，新增完成度、输入哈希、模型版本、结构化 warning 和计费摘要。
- 修复 asset 与 block 共用 ID、`content.uri` 重复数据源、`include_images` 同时控制提取与 Base64 的问题。
- SSE 增加 `result_start` 和连续 `sequence`，客户端可重建完整结果并检测丢事件。
- 明确同步幂等缓存、并发 single-flight、重放响应和输入快照规则。
- 异步幂等重放返回当前任务：非终态 202，终态 200。
- Webhook 每次投递刷新时间戳并重新签名，事件 ID 与 body 保持不变。
- 异步可靠性采用 Transactional Outbox、worker lease、heartbeat、fencing token 和条件发布。
- 统一 `parse_timeout`，细分 URL 安全、源站失败、下载超时与内容非法错误。
- 明确取消超时、进度重试、结果缓存、大结果传输、usage 与计费口径。

---

## 2. 总体架构与端点

### 2.1 架构

```mermaid
flowchart TB
    C["客户端"] --> S["POST /v1/parse<br/>同步 / SSE"]
    C --> A["POST /v1/async/parse<br/>异步任务"]
    C --> F["POST /v1/files"]
    C --> M["GET /v1/models"]

    S --> V["统一校验与输入归一化"]
    A --> V
    V --> R["Model Router"]
    R --> D["模型适配器层"]
    D --> I["UnifiedOCRResult<br/>unified-parse/v2"]
    I --> P["统一 / OpenAI / Mistral 序列化器"]
    P --> S

    A --> J["Job Store + Outbox<br/>同一事务"]
    J --> Q["持久化队列"]
    Q --> W["Worker<br/>lease + heartbeat + fencing"]
    W --> V
    I --> O["私有结果与资产存储"]
    O --> J
    J --> H["Webhook Dispatcher<br/>至少一次投递"]
```

### 2.2 端点总览

| 方法 | 路径 | 成功状态码 | 用途 |
|------|------|------------|------|
| `POST` | `/v1/parse` | 200 | 同步解析，支持非流式与 SSE |
| `POST` | `/v1/async/parse` | 202 / 重放终态 200 | 创建异步任务 |
| `GET` | `/v1/async/parse/{job_id}` | 200 | 查询任务状态与进度 |
| `GET` | `/v1/async/parse/{job_id}/result` | 200 | 获取完整解析结果 |
| `POST` | `/v1/async/parse/{job_id}/cancel` | 200 | 请求取消任务 |
| `POST` | `/v1/files` | 201 | 上传文件并返回 file_id |
| `GET` | `/v1/models` | 200 | 查询运行时模型与网关能力 |
| `POST` | `/v1/chat/completions` | 200 | OpenAI SDK 兼容别名 |
| `POST` | `/v1/ocr` | 200 | Mistral SDK 兼容别名 |

约束：

- 长文档、排队任务或预计超过同步时间预算的请求必须使用异步接口。
- 异步任务不支持 SSE；进度通过轮询获取，终态可通过 Webhook 通知。
- 本版本不定义批量任务、任务列表、任务优先级、任务删除和结果 PATCH。
- 官方 SDK 兼容别名只作用于同步接口，不代表第三方 SDK 原生支持自定义异步任务。

---

## 3. 通用协议约定

### 3.1 认证、租户与请求头

所有业务端点使用以下认证与协商头；`Content-Type` 仅在请求有 body 时发送：

```http
Authorization: Bearer {API_KEY}
Content-Type: application/json
Accept: application/json
X-API-Version: 2026-12-02
X-Request-ID: req_client_supplied_optional
```

- 文件、任务、结果与资产按租户隔离。跨租户与不存在资源统一返回 404，避免泄露资源存在性。
- 客户端可传入 `X-Request-ID`；合法时服务端可沿用，否则生成新值。每次 HTTP 调用都有独立 request ID。
- 解析结果 `id`、任务 `job_id`、HTTP `X-Request-ID` 是三个不同标识，禁止混用。
- 错误对象中的 `request_id` 必须与当次响应的 `X-Request-ID` 一致。
- 服务响应应携带 `X-API-Version: 2026-12-02`。新集成应在请求中显式携带同一版本；缺省时使用租户配置的默认版本，禁止在兼容窗口内无提示切换 Schema。请求版本不受支持时返回 `400 api_version_not_supported`。废弃能力使用 `Deprecation` 与 `Sunset` 响应头。

### 3.2 时间、编号与字符编码

- 任务、事件和过期时间使用 RFC 3339 UTC，例如 `2026-12-02T13:37:50Z`。
- 为兼容 OpenAI 结果信封，`parse.result.created` 保留 Unix 秒时间戳。
- 页码选择使用原文件的 1 基页码；结果同时提供绝对 0 基 `index` 与 1 基 `number`。
- JSON 使用 UTF-8。ID、幂等键和签名输入按 ASCII 规则处理。
- 请求中的未知字段必须拒绝，防止拼写错误被静默忽略；响应中的未知字段必须被客户端忽略，以便向后兼容扩展。

### 3.3 字段必填与空值规则

对 `unified-parse/v2` 与 `parse-job/v1`：

1. 本文列出的响应顶层字段均为必返回字段；不适用时使用 `null`、`[]` 或 `{}`，不因模型不同随意省略。
2. 对象内部的引擎扩展字段可以省略；`meta` 没有数据时返回 `{}`。
3. 请求可选字段可以省略，省略后使用本文默认值；显式 `null` 仅对标记为 nullable 的请求字段有效。
4. 请求对象使用 `additionalProperties=false`；响应对象允许新增可选字段，以及明确声明为可扩展的枚举值（当前仅 `progress.stage`），但删除字段、改变类型、改变坐标语义或新增必填字段必须升级 Schema 主版本。
5. OpenAPI 与 JSON Schema 必须显式声明 required、nullable、default、enum 和 additionalProperties，不能只靠示例推断。

### 3.4 媒体类型与投影

| Accept | 非流式响应 |
|--------|------------|
| `application/json`、`*/*` 或缺省 | 统一 `unified-parse/v2` |
| `application/vnd.openai+json` | OpenAI Chat Completion 投影 |
| `application/vnd.mistral+json` | Mistral OCR 投影 |

- 不支持的 Accept 返回 `406 not_acceptable`，不得静默回退。
- Accept 只改变序列化外形，不改变解析参数，不参与异步任务幂等指纹，不触发第二次 OCR。
- `options.output_format` 在解析时固定，与 Accept 相互独立。
- SSE 固定返回 `text/event-stream`，其 Profile 规则见第 7 节。

---

## 4. 统一输入 Schema

同步 `/v1/parse` 接受统一、OpenAI 和 Mistral 三种输入外形；异步 `/v1/async/parse` 只接受统一 `content + options` 外形。

### 4.1 统一请求示例

```json
{
  "model": "paddleocr-vl",
  "content": [
    {"type": "text", "text": "识别这份文档的全部内容，保留排版结构"},
    {"type": "file", "source": {"type": "url", "url": "https://example.com/report.pdf"}, "mime_type": "application/pdf"}
  ],
  "options": {
    "output_format": "markdown",
    "include_bounding_boxes": true,
    "include_lines": false,
    "include_images": true,
    "include_image_base64": false,
    "language": "auto",
    "pages": "1-5,7",
    "table_format": "html",
    "include_headers_footers": false
  },
  "response_schema": {
    "name": "invoice_extraction",
    "schema": {
      "type": "object",
      "properties": {
        "invoice_number": {"type": "string"},
        "total": {"type": "number"}
      },
      "required": ["invoice_number", "total"]
    }
  },
  "stream": false
}
```

异步请求复用上述 `model/content/options/response_schema`，但不允许 `stream=true`，并可增加 `result_ttl_seconds`、`client_reference` 和 `webhook`。

### 4.2 content 内容块

| 块类型 | 用途 | 必需字段 |
|--------|------|----------|
| `text` | 文本指令 | `text` |
| `image` | 图片输入 | `source`，可选 `detail=high/low/auto` |
| `file` | PDF、DOCX、PPTX 等文档 | `source`、`mime_type` |

`source` 是以下三种之一：

```json
[
  {"type": "url", "url": "https://example.com/report.pdf"},
  {"type": "base64", "data": "iVBORw0KG..."},
  {"type": "file_id", "file_id": "file-abc123"}
]
```

**请求不变量：**

1. 必须且只能包含一个 `image` 或 `file` 文档块，最多一个非空 `text` 指令块；多个文档返回 `400 multiple_documents_not_supported`。
2. `source` 只能包含与 `source.type` 对应的字段；未知块类型、缺失来源或冲突字段必须报错。
3. `content`、`messages`、`document` 三种输入外形不能混用，否则返回 `400 ambiguous_request`。
4. Base64 可为原始字符串或 data URI。服务端必须解码并 sniff 实际类型；声明 MIME、扩展名与内容不一致返回 `400 file_type_mismatch`。
5. 请求体限制、Base64 解码后大小、URL 实际下载大小和多页解压后大小分别校验。
6. `file_id` 只对上传它的租户可见；不存在或跨租户返回 `404 file_not_found`，已过期返回 `410 file_expired`。
7. 原始文件名仅用于展示，必须去除本地路径、控制字符和HTML 特殊字符；不能作为存储路径直接拼接。

### 4.3 options

| 参数 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| `output_format` | string | `"markdown"` | markdown / json / html / latex |
| `include_bounding_boxes` | boolean | false | 返回 block 与 asset 的 bbox/polygon |
| `include_lines` | boolean | false | 返回行级 lines/spans；行 bbox 是行结构的一部分 |
| `include_images` | boolean | false | 是否提取并在 `assets[]` 返回图片类资源 |
| `include_image_base64` | boolean | false | 为 true 时每个返回 asset 的 base64 必须非 null；要求 include_images=true |
| `language` | string | `"auto"` | 语言提示 |
| `pages` | string \| null | null | 1 基页码范围，如 `1-5,7,9-` |
| `table_format` | string | `"html"` | html / markdown；仅控制已有表格的表示 |
| `include_headers_footers` | boolean | false | 是否保留页眉页脚 block |

`include_images` 与 `include_image_base64` 职责不同：

- `include_images=false`：`assets=[]`，图片 block 仍保留 caption、OCR 文本和位置等结构信息。
- `include_images=true, include_image_base64=false`：asset 返回可下载 `uri`，`base64=null`。
- 两者均为 true：每个返回 asset 的 `base64` 必须非空，`uri` 可选（可以同时返回）。客户端可以把“显式请求 Base64 则必有 Base64”当作硬契约，不需要逐 asset 判断回退。
- `include_image_base64=true` 且 `include_images=false` 返回 `400 invalid_request_error`。

页码范围必须去重并保持原页顺序。非法表达式返回 `400 invalid_page_range`；范围有效但超出总页数返回 `422 page_range_error` 并提供 `total_pages`。

### 4.4 output_format 投影

| 取值 | 页面字段 | 顶层 content | 说明 |
|------|----------|--------------|------|
| `markdown` | `pages[].markdown` | 各页 Markdown 以 `\n\n---\n\n` 拼接 | 默认 |
| `json` | 不使用字符串投影 | null | 结构数据从 blocks 获取 |
| `html` | `pages[].html` | 各页 HTML 拼接 | 无渲染能力时返回 unsupported_capability |
| `latex` | `pages[].latex` | 各页 LaTeX 拼接 | 无渲染能力时返回 unsupported_capability |

`blocks[]` 始终是结构主数据，不因 output_format 改变而消失。`text` 始终为按阅读顺序拼接的纯文本。`table_format` 不代表强制表格提取，不得仅因默认值存在而拒绝纯文本模型。

### 4.5 response_schema 结构化提取

`response_schema` 使用服务端声明支持的 JSON Schema 版本与子集，禁止远程 `$ref` 和网络取回。结果位于 `annotation`。

- 未请求时 `annotation=null`。
- 模型不支持结构化提取返回 `400 unsupported_capability`，不得把普通 Markdown 伪装成符合 Schema 的 JSON。
- 返回前必须校验 annotation；失败时同步返回 `422 annotation_validation_failed`，异步任务进入 failed，禁止以 null 静默降级。
- Schema 中必填但不允许 null 的字段不能用 null 占位。

---

## 5. 统一输出 Schema：unified-parse/v2

### 5.1 完整示例

```json
{
  "id": "ocr-a27f289af006",
  "job_id": null,
  "object": "parse.result",
  "schema": "unified-parse/v2",
  "created": 1795072677,
  "requested_model": "paddleocr-vl-latest",
  "model": "paddleocr-vl",
  "model_version": "paddleocr-vl-2026-11-15",
  "adapter_version": "paddleocr-vl-adapter/1.4.0",
  "input_sha256": "4c2f7b3f4c0a40bfa8f37c982e54d5f23f35b40eb15a76b8f7b195c68f3a2a91",
  "finish_reason": "stop",
  "complete": true,
  "truncation": null,
  "file_name": "report.pdf",
  "pages": [
    {
      "index": 0,
      "number": 1,
      "complete": true,
      "size": {"width": 1191, "height": 1684, "unit": "px", "dpi": 200},
      "coordinate_system": "page",
      "angle": 0,
      "markdown": "# 采购订单\n\n供应商：示例科技",
      "html": null,
      "latex": null,
      "text": "采购订单\n供应商：示例科技",
      "blocks": [
        {
          "id": "p0-b0",
          "type": "title",
          "bbox": [110.0, 21.4, 1162.0, 75.4],
          "polygon": null,
          "reading_order": 0,
          "level": 1,
          "sub_type": null,
          "asset_ids": [],
          "content": {"text": "采购订单"},
          "lines": null,
          "meta": {"source_label": "doc_title", "score": 0.97}
        },
        {
          "id": "p0-b3",
          "type": "image",
          "bbox": [167.9, 486.9, 839.6, 712.6],
          "polygon": null,
          "reading_order": 3,
          "level": null,
          "sub_type": null,
          "asset_ids": ["asset-p0-b3-0"],
          "content": {"caption": "图 1 解析流程对比"},
          "lines": null,
          "meta": {}
        }
      ]
    }
  ],
  "assets": [
    {
      "id": "asset-p0-b3-0",
      "block_id": "p0-b3",
      "type": "image",
      "page_index": 0,
      "bbox": [167.9, 486.9, 839.6, 712.6],
      "polygon": null,
      "uri": "https://files.example.com/ocr-a27f289af006/fig1.jpg?signature=example",
      "base64": null,
      "mime_type": "image/jpeg",
      "size_bytes": 48210,
      "sha256": "9b2b5a70c2a248c49e2d9e1a4c8e25e5f9bbcb3caa62a09d0f34c90f50dd8f28a1"
    }
  ],
  "assets_expires_at": "2026-12-02T14:37:50Z",
  "content": "# 采购订单\n\n供应商：示例科技",
  "annotation": null,
  "usage": {
    "prompt_tokens": 1024,
    "completion_tokens": 2048,
    "total_tokens": 3072,
    "pages_requested": 1,
    "pages_processed": 1,
    "pages_returned": 1,
    "doc_size_bytes": 102400
  },
  "billing": {"billable": true, "units": 1, "unit": "document"},
  "warnings": []
}
```

异步结果的 `job_id` 为所属任务 ID，其余字段一致。读取结果时只允许刷新签名资产 URL 及其 `assets_expires_at`，其余规范化内容不变，也不重新执行 OCR。

签名 URL 的刷新规则对**同步幂等重放、SSE 缓存重流和异步结果读取**统一生效：

- 服务端可以复用仍在安全余量内的签名 URL；此时表示与 ETag 不变，可以使用 If-None-Match / 304。
- URL 已过期或临近过期时必须签发新 URL，并返回新的 `assets_expires_at` 和新的 ETag，不得让重放响应携带已失效的 URL。
- 绝对过期时间随 URL 固定，因此不会出现“复用旧 URL 但相对秒数变化”的表示漂移。

### 5.2 顶层字段

| 字段 | 类型 | 说明 |
|------|------|------|
| `id` | string | 解析结果 ID；幂等重放保持相同 |
| `job_id` | string \| null | 异步任务 ID；同步为 null |
| `object` | string | 固定 `parse.result` |
| `schema` | string | 固定 `unified-parse/v2` |
| `created` | integer | 结果创建 Unix 秒 |
| `requested_model` | string | 客户端原始模型 ID 或别名 |
| `model` | string | 路由后的规范模型 ID |
| `model_version` | string | 实际执行的不可变模型版本 |
| `adapter_version` | string | 适配器版本，用于复现映射行为 |
| `input_sha256` | string | 不可变输入快照的 SHA-256，小写十六进制 |
| `finish_reason` | string | stop / length |
| `complete` | boolean | 是否包含请求范围内的完整内容 |
| `truncation` | object \| null | 截断详情；complete=true 时必须为 null |
| `file_name` | string \| null | 清理后的原始文件名 |
| `pages[]` | array | 实际返回页面，按原页码升序 |
| `assets[]` | array | 二进制资源引用 |
| `assets_expires_at` | string \| null | 当前签名 URL 的绝对过期时间（RFC 3339 UTC）；随 URL 固定，不随每次读取变化 |
| `content` | string \| null | 页面投影拼接结果 |
| `annotation` | object \| null | 结构化提取结果 |
| `usage` | object | 实际资源用量 |
| `billing` | object | 本逻辑解析的计费摘要 |
| `warnings` | object[] | 非致命降级信息 |

### 5.3 完成度与截断

| finish_reason | complete | truncation | 含义 |
|---------------|----------|------------|------|
| `stop` | true | null | 请求范围内结果完整 |
| `length` | false | 非 null | 达到输出或内部内容预算，返回已发布但不完整的结果 |

`truncation` 字段：

| 字段 | 类型 | 说明 |
|------|------|------|
| `reason` | string | max_output_tokens / max_content_bytes / renderer_limit |
| `stage` | string | recognizing / extracting / rendering |
| `page_index` | integer \| null | 首个被截断页面；无法定位时为 null |
| `pages_omitted` | integer | 因截断完全未返回的已请求页面数 |
| `retryable` | boolean | 客户端调整预算或改用异步后是否可重试 |

规则：

1. `succeeded` 表示结果已原子发布，不再等同于“内容完整”。异步任务通过 `result_complete` 暴露同一完成度。
2. `complete=false` 的结果仍可计费，因为模型已经执行；客户端必须在展示和下游自动化前检查该字段。
3. 禁止把缺页、空 pages 或截断结果标记为 `stop/complete=true`。
4. 页面发生致命错误仍属于 failed，不发布部分业务结果；“显式截断”不等于允许任意页面失败。
5. `pages[].complete=false` 标识页内内容被截断；`usage.pages_returned=pages.length`。若引擎已处理页面但因输出预算未返回，`usage.pages_processed` 可以大于 `pages_returned`。
6. 异步 `progress.percent=100` 只表示执行流程结束，内容是否完整必须看 `result_complete` 或结果 `complete`。

### 5.4 pages、blocks 与 lines

`pages[]` 字段：

| 字段 | 类型 | 说明 |
|------|------|------|
| `index` / `number` | integer | 原文档绝对 0 基 / 1 基页码，不重编号 |
| `complete` | boolean | 本页内容是否完整 |
| `size` | object \| null | width、height、unit=px/pt、dpi |
| `coordinate_system` | string | page / normalized / unknown |
| `angle` | integer \| null | 从原图到结果坐标系的顺时针校正角 0/90/180/270 |
| `markdown/html/latex` | string \| null | 按 output_format 返回对应投影，其余为 null |
| `text` | string | 阅读顺序纯文本 |
| `blocks[]` | array | 页面结构主数据 |

`blocks[]` 字段：

| 字段 | 类型 | 说明 |
|------|------|------|
| `id` | string | `p{page}-b{sequence}`，结果内唯一 |
| `type` | string | 统一块类型 |
| `bbox` / `polygon` | array \| null | 与页面相同坐标系 |
| `reading_order` | integer \| null | 阅读顺序；未知块置后 |
| `level` | integer \| null | 标题层级 |
| `sub_type` | string \| null | 引擎子类型 |
| `asset_ids` | string[] | 关联 asset ID；不直接保存资源 URI |
| `content` | object | 语义载荷 |
| `lines` | array \| null | include_lines=true 时返回，否则 null |
| `meta` | object | source_label、score 等引擎信息 |

行结构：

```json
[
  {
    "bbox": [117.5, 118.8, 881.6, 155.0],
    "spans": [
      {"type": "text", "content": "供应商："},
      {"type": "inline_formula", "content": "E=mc^2"}
    ]
  }
]
```

### 5.5 content 载荷与 block 类型

| type | content 主要字段 |
|------|------------------|
| paragraph / title / caption / footnote 等 | text 或 markdown |
| table | html 或 markdown、caption、footnote、cells |
| image / chart / seal | caption、footnote、text；二进制通过 asset_ids 关联 |
| formula | latex、format；截图通过 asset_ids 关联 |
| code / algorithm | code、language、caption |
| list | items[]、list_type |

统一块类型：`paragraph`、`title`、`list`、`table`、`image`、`chart`、`seal`、`formula`、`formula_number`、`code`、`algorithm`、`caption`、`footnote`、`page_header`、`page_footer`、`page_number`、`aside_text`、`toc`、`reference`、`abstract`、`unknown`。原始标签保留在 `meta.source_label`。

**禁止**在 `block.content` 再返回 `uri` 或 Base64；资源位置只能来自 `assets[]`。

### 5.6 assets[]

| 字段 | 类型 | 说明 |
|------|------|------|
| `id` | string | 独立 asset ID，不与 block ID 共用 |
| `block_id` | string | 所属 block；一个 block 可关联多个 asset |
| `type` | string | image / chart / table / formula / seal |
| `page_index` | integer | 所在页 |
| `bbox/polygon` | array \| null | 与 block 同坐标系 |
| `uri` | string \| null | 可下载绝对 HTTPS URL，推荐短时签名 |
| `base64` | string \| null | include_image_base64=true 时可返回 |
| `mime_type` | string | 实际资源 MIME |
| `size_bytes` | integer | 资源字节数 |
| `sha256` | string | 资源内容 SHA-256 |

`uri` 与 `base64` 至少一个非 null；`include_image_base64=true` 时每个 asset 的 `base64` 必须非 null，服务端不得逐 asset 回退为仅 URI。签名 URL 可以在读取结果时刷新，并同步更新 `assets_expires_at`，但 asset ID、block_id、SHA-256 和内容不变。签名 URL 不得写入日志、Webhook 或公开缓存。

### 5.7 坐标规则

1. 坐标格式为 `[x0,y0,x1,y1]`，左上角原点，x 向右、y 向下，满足 `x0<=x1`、`y0<=y1`。
2. `coordinate_system=page` 时使用 `pages[].size` 描述的校正后原生像素或 PDF 磅，不做 0-1000 归一化。
3. 旋转校正后 size 与 bbox/polygon 必须处于同一坐标系；客户端不能再次应用 `angle`。
4. 只有可信页面尺寸时才能把 0-1 比例转换为 page；否则使用 `normalized`、`size=null`。
5. 坐标含义未知时使用 `unknown`、`size=null` 并返回 warning，禁止伪造尺寸或 DPI。
6. polygon 与 bbox 同坐标系，bbox 应为 polygon 的轴对齐外接框。

### 5.8 usage、billing 与 warnings

`usage`：

| 字段 | 说明 |
|------|------|
| prompt_tokens / completion_tokens / total_tokens | 引擎实际提供的 token 数；未计量时对应字段为 null，禁止以 0 冒充 |
| pages_requested | 解码并完成页码选择后的请求页数；未知为 null |
| pages_processed | 逻辑任务内至少完成处理一次的不同页数；重试重复处理不重复计数 |
| pages_returned | 实际返回的页数；成功结果中恒等于 pages.length，截断时可以小于 pages_processed |
| doc_size_bytes | 不可变输入快照字节数 |

`billing`：

| 字段 | 说明 |
|------|------|
| billable | 本逻辑任务是否计费 |
| units | 计费单位数量；billable=true 时为 1，billable=false 时固定为 0 |
| unit | 固定 `document` |

本版计费口径：`succeeded`（包括 complete=false）计费一次，`billing={"billable":true,"units":1,"unit":"document"}`；failed、cancelled、同步错误和超时本版不计费，终态任务返回 `billing={"billable":false,"units":0,"unit":"document"}`。failed/cancelled 仍可在任务对象返回非零 usage 供观测，但 `billing.billable=false`。内部重试、幂等重放和 Accept 投影不得重复计费。

`warnings[]` 元素：

```json
{
  "code": "coordinate_system_unknown",
  "message": "The engine did not provide reliable page dimensions.",
  "severity": "warning",
  "page_index": 0,
  "block_id": null,
  "retryable": false
}
```

- `code/message/severity/retryable` 必填，`page_index/block_id` 可空。
- severity 为 info / warning；致命问题必须走 error，不得降级成 warning。
- 客户端必须忽略未知 warning code，不应依赖 message 做程序判断。

---

## 6. 同步解析接口

### 6.1 请求与响应

```http
POST /v1/parse HTTP/1.1
Authorization: Bearer {API_KEY}
Content-Type: application/json
Accept: application/json
Idempotency-Key: 9b7a65f0-6d74-4f26-b4f6-3d0dc8a3d2fd
```

非流式成功返回 200 和 `unified-parse/v2`。请求失败使用统一错误响应，不使用 `200 + finish_reason=error`。

### 6.2 幂等与 single-flight

同步 `Idempotency-Key` 可选但生产环境强烈建议携带，长度 1-255 个 ASCII 可见字符。

- 作用域：租户 + API Key + `/v1/parse` + key。唯一索引与 fingerprint 都必须包含该作用域，不能只按 key 去重。
- 指纹覆盖归一化模型、输入来源、options、response_schema、stream，以及**生效的 X-API-Version 与响应 Schema 版本**；Accept/Profile 不参与指纹。相同 key 跨 API 版本重放视为不同请求，返回 409，不做跨版本隐式重投影。
- 相同键不同指纹返回 `409 idempotency_conflict`。
- 首次请求形成输入快照后，后续重试必须复用相同快照，不能重新下载已变化的 URL。
- 成功结果（包括 length）与输入快照默认缓存 24 小时。重放返回同一结果 ID、同一逻辑内容和相同计费记录，并增加 `Idempotent-Replayed: true`；当次 `X-Request-ID` 仍为新值。
- Accept 不同的重放从同一内部结果重新投影，不重新推理。
- 错误结果默认不缓存；429/5xx/timeout 重试只有在找到已缓存成功结果时才直接返回。
- 并发相同请求必须原子合并为 single-flight。非流式跟随者可以等待原调用；无法在短等待预算内获得结果时返回 `409 idempotency_in_progress`、`Retry-After` 和 `retryable=true`，不得启动第二次模型调用。
- SSE 正在进行时，同键第二次流式请求可以返回 `409 idempotency_in_progress`；原调用完成后可从缓存重新流式输出。
- 幂等记录过期后，相同键可能重新执行；客户端不能把它当永久去重机制。

### 6.3 同步超时与断连

- 默认端到端预算建议 120 秒，可按部署配置，必须覆盖下载、转换、排队、推理、提取和序列化。
- 超时返回 `504 parse_timeout`，并取消下游工作；不能仅设置模型 socket timeout。
- 客户端超时应略大于服务端预算。预计长任务直接改用异步接口。
- 客户端断连必须取消推理或隔离后台工作，避免无消费者任务继续占用 GPU。
- 同步超时与失败本版不计费；若已完成成功结果并写入幂等缓存，则按成功结果规则返回与计费。

---

## 7. SSE 流式协议

### 7.1 请求与 Profile

`stream=true` 且 `Accept: text/event-stream` 时返回 SSE。`X-Response-Profile: unified | openai` 默认 unified；`/v1/chat/completions` 默认 openai。Mistral Profile 本版不支持 SSE。

响应必须包含：

```http
Content-Type: text/event-stream
Cache-Control: no-cache
X-Accel-Buffering: no
```

### 7.2 事件序列

```text
data: {"event":"result_start","sequence":1,"id":"ocr-a27f289af006","job_id":null,"object":"parse.result","schema":"unified-parse/v2","created":1795072677,"requested_model":"paddleocr-vl-latest","model":"paddleocr-vl","model_version":"paddleocr-vl-2026-11-15","adapter_version":"paddleocr-vl-adapter/1.4.0","input_sha256":"4c2f7b3f4c0a40bfa8f37c982e54d5f23f35b40eb15a76b8f7b195c68f3a2a91","file_name":"report.pdf"}

data: {"event":"page_start","sequence":2,"index":0,"number":1,"size":{"width":1191,"height":1684,"unit":"px","dpi":200},"coordinate_system":"page","angle":0}

data: {"event":"content_delta","sequence":3,"index":0,"format":"markdown","delta":"# 采购订单\n\n"}

data: {"event":"content_delta","sequence":4,"index":0,"format":"markdown","delta":"供应商：示例科技"}

data: {"event":"block_delta","sequence":5,"index":0,"blocks":[{"id":"p0-b0","type":"title","bbox":[110.0,21.4,1162.0,75.4],"polygon":null,"reading_order":0,"level":1,"sub_type":null,"asset_ids":[],"content":{"text":"采购订单"},"lines":null,"meta":{"source_label":"doc_title","score":0.97}},{"id":"p0-b3","type":"image","bbox":[167.9,486.9,839.6,712.6],"polygon":null,"reading_order":3,"level":null,"sub_type":null,"asset_ids":["asset-p0-b3-0"],"content":{"caption":"图 1 解析流程对比"},"lines":null,"meta":{}}]}

data: {"event":"asset_delta","sequence":6,"index":0,"assets":[{"id":"asset-p0-b3-0","block_id":"p0-b3","type":"image","page_index":0,"bbox":[167.9,486.9,839.6,712.6],"polygon":null,"uri":"https://files.example.com/ocr-a27f289af006/fig1.jpg?signature=example","base64":null,"mime_type":"image/jpeg","size_bytes":48210,"sha256":"9b2b5a70c2a248c49e2d9e1a4c8e25e5f9bbcb3caa62a09d0f34c90f50dd8f28a1"}]}

data: {"event":"page_end","sequence":7,"index":0,"number":1,"complete":true,"text":"采购订单\n供应商：示例科技"}

data: {"event":"annotation","sequence":8,"annotation":null}

data: {"event":"done","sequence":9,"finish_reason":"stop","complete":true,"truncation":null,"assets_expires_at":"2026-12-02T14:37:50Z","usage":{"prompt_tokens":1024,"completion_tokens":2048,"total_tokens":3072,"pages_requested":1,"pages_processed":1,"pages_returned":1,"doc_size_bytes":102400},"billing":{"billable":true,"units":1,"unit":"document"},"warnings":[]}

data: [DONE]
```

> 本示例与第 5.1 节使用同一结果 ID、同一 requested_model 和同一份 canonical 内容；两份示例都只展示 `p0-b0` 与 `p0-b3`，`p0-b1`、`p0-b2` 是为缩短篇幅省略的中间 block。契约测试必须用完整 fixture 验证“SSE 重建结果与非流式结果深度相等”。

### 7.3 协议约束

1. 每条 JSON 事件都有从 1 开始、连续递增的 `sequence`；心跳注释不占序号。客户端发现断号必须丢弃已重建结果并按原幂等键重试。
2. 首个事件必须是 `result_start`，携带重建完整信封所需的元数据。
3. `page_start` 先于本页其他事件，`page_end` 最后出现；`page_end.text` 与该页所有 `content_delta` 的拼接用于重建页面字段。
4. `block_delta` 与 `asset_delta` 携带完整对象的增量批次，不是 JSON Patch；同一对象 ID 不得重复发送不同内容。
5. 顶层 content 按 output_format 规则由各页 content_delta 重建；annotation、usage、billing、warnings、complete、truncation 和 assets_expires_at 由后续事件补齐。
6. `done` 与 `error` 互斥；只有 done 后发送 `data: [DONE]`。
7. 开始推理前的失败返回普通非 2xx JSON；SSE 响应头发出后的失败发送 error 事件并关闭连接，不发送 [DONE]。

```text
data: {"event":"error","sequence":10,"error":{"message":"Model inference timed out.","type":"parse_timeout","param":null,"code":"parse_timeout","request_id":"req_7ee25328f30f4b3dbb1d6ce724fc90aa","retryable":true,"details":{"stage":"recognizing"}}}
```

8. 每 15 秒至少发送一次 `: ping\n\n` 心跳。
9. 本版不支持 Last-Event-ID 断点续传。重试使用相同幂等键；服务端可从缓存重新发送完整事件序列，sequence 从 1 重新开始，结果 ID 不变且不重复计费。
10. openai Profile 下，`content_delta` 的载荷包装为 `chat.completion.chunk`；`result_start/page_start/block_delta/asset_delta/page_end/annotation/done/error` 仍是 Docmore 扩展事件。客户端需要完整结构时必须使用 unified Profile。

---

## 8. 异步任务接口

### 8.1 生命周期

| 状态 | 含义 | 终态 |
|------|------|------|
| queued | 任务与 Outbox 已持久化，等待调度 | 否 |
| running | 正在下载、转换、识别、提取或发布 | 否 |
| succeeded | 结果已原子发布；complete 可为 true 或 false | 是 |
| failed | 不可重试错误或重试耗尽 | 是 |
| cancelled | 已取消，不发布业务结果 | 是 |

```mermaid
stateDiagram-v2
    [*] --> queued
    queued --> running: worker 获取有效 lease
    queued --> cancelled: 取消未开始任务
    queued --> failed: 持久化后调度不可恢复失败
    running --> succeeded: 条件发布结果
    running --> failed: 最终失败
    running --> cancelled: 取消确认或取消兜底
    running --> running: 重试 / 心跳 / 进度更新
    succeeded --> [*]
    failed --> [*]
    cancelled --> [*]
```

规则：

- 终态不可再迁移；迟到 worker 不得覆盖终态。
- 结果过期不是新状态。过期后仍为 succeeded，但 `result_available=false`。
- running 收到取消时先设置 `cancellation_requested=true`，worker 确认前仍为 running。
- 发布与取消竞争必须由同一条件状态迁移决定唯一获胜者。

### 8.2 创建任务

```http
POST /v1/async/parse HTTP/1.1
Authorization: Bearer {API_KEY}
Content-Type: application/json
Accept: application/json
Idempotency-Key: 9b7a65f0-6d74-4f26-b4f6-3d0dc8a3d2fd
```

异步 `Idempotency-Key` 必填，缺失返回 `400 idempotency_key_required`。

```json
{
  "model": "paddleocr-vl",
  "content": [
    {"type": "text", "text": "识别这份合同并提取关键字段"},
    {"type": "file", "source": {"type": "file_id", "file_id": "file-abc123"}, "mime_type": "application/pdf"}
  ],
  "options": {
    "output_format": "markdown",
    "include_bounding_boxes": true,
    "include_lines": true,
    "include_images": false,
    "include_image_base64": false,
    "pages": "1-20",
    "table_format": "html"
  },
  "response_schema": {
    "name": "contract_extraction",
    "schema": {
      "type": "object",
      "properties": {
        "contract_number": {"type": "string"},
        "party_a": {"type": "string"},
        "amount": {"type": "number"}
      },
      "required": ["contract_number"]
    }
  },
  "result_ttl_seconds": 86400,
  "client_reference": "contract-batch-20261202-0001",
  "webhook": {
    "url": "https://client.example.com/hooks/ocr",
    "secret": "replace-with-at-least-32-random-bytes"
  }
}
```

附加字段：

| 字段 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| result_ttl_seconds | integer | 86400 | 300-604800 秒，从 completed_at 起算 |
| client_reference | string \| null | null | 最长 128 字符，不唯一、不用于授权或幂等 |
| webhook | object \| null | null | 终态通知配置 |
| stream | boolean | false | true 返回 stream_not_supported |

**202 前必须完成：**认证、配额、JSON/Schema、单文档、模型与版本固定、静态能力、file_id 所有权、Webhook 安全、幂等记录、Job 与 Outbox 事务提交。

**worker 阶段可以完成：**URL 下载、MIME sniff、文档解码、页码范围、运行时能力二次确认、OCR、annotation 校验。202 不承诺最终可解析。

**输入固定：**

- file_id 在 202 前 pin，终态后解除；排队期间不受原上传 TTL 影响。
- Base64 在创建时解码并写入私有快照，队列消息只保存快照 ID。
- URL 在 worker 首次执行时下载；**成功形成不可变快照后不再下载**，重试复用同一快照。下载失败、超时或校验失败而尚未形成快照的 attempt 可以重新下载；部分下载与校验失败的临时文件不得视为有效快照。需要提交时即固定字节内容的客户端应先上传 `/v1/files`。
- 创建时解析并固定 requested_model、规范 model、model_version 和 adapter_version；版本不可用时失败为 `model_version_unavailable`，禁止静默升级。

### 8.3 创建响应与幂等重放

```http
HTTP/1.1 202 Accepted
Location: https://api.your-domain.com/v1/async/parse/job_01KBC3N7P7N0M9E5R8E6K8N7Q0
Retry-After: 2
X-Request-ID: req_7ee25328f30f4b3dbb1d6ce724fc90aa
```

```json
{
  "id": "job_01KBC3N7P7N0M9E5R8E6K8N7Q0",
  "object": "parse.job",
  "schema": "parse-job/v1",
  "status": "queued",
  "requested_model": "paddleocr-vl",
  "model": "paddleocr-vl",
  "model_version": "paddleocr-vl-2026-11-15",
  "adapter_version": "paddleocr-vl-adapter/1.4.0",
  "created_at": "2026-12-02T13:30:53Z",
  "updated_at": "2026-12-02T13:30:53Z",
  "started_at": null,
  "completed_at": null,
  "progress": {
    "stage": "queued",
    "percent": 0,
    "attempt_percent": 0,
    "pages_total": null,
    "pages_processed": 0,
    "updated_at": "2026-12-02T13:30:53Z"
  },
  "input": {
    "source_type": "file_id",
    "file_name": "contract.pdf",
    "mime_type": "application/pdf",
    "size_bytes": 102400,
    "sha256": null
  },
  "attempts": 0,
  "current_attempt": 0,
  "cancellation_requested": false,
  "result_id": null,
  "result_available": false,
  "result_complete": null,
  "result_url": null,
  "result_ttl_seconds": 86400,
  "result_expires_at": null,
  "client_reference": "contract-batch-20261202-0001",
  "usage": null,
  "billing": null,
  "error": null
}
```

幂等规则：

1. 作用域为“租户 + API Key + `/v1/async/parse` + Idempotency-Key”，唯一索引必须包含完整作用域。指纹覆盖全部解析参数、输入来源、result_ttl、client_reference、Webhook 配置，以及生效的 X-API-Version 与响应 Schema 版本；secret 只参与安全哈希且永不回显。
2. 相同键相同请求返回**当前 Job**，不是创建时的 queued 历史快照。
3. 当前任务为 queued/running 时返回 202；已终态时返回 200。两种重放都返回相同 Location 和 `Idempotent-Replayed: true`。
4. 相同键不同请求返回 `409 idempotency_conflict`，安全详情可包含原 job_id，但不泄露原输入。
5. 幂等记录至少保留到终态后 24 小时；客户端必须持久化 job_id，进程恢复后优先查询 job_id。
6. 创建通过数据库唯一约束与事务合并并发请求，只能产生一个 job_id、一个 Outbox 事件和一次计费。

### 8.4 任务对象与进度

任务对象字段以创建示例为完整字段集，运行中更新以下字段：

| 字段 | 说明 |
|------|------|
| updated_at | 任意状态、进度、用量或取消标记变化时更新 |
| started_at / completed_at | 首次 running / 首次终态时间 |
| attempts | 已开始 attempt 总数 |
| current_attempt | 当前 attempt 序号；queued 为 0 |
| result_id | 成功结果 ID，其他状态为 null |
| result_available | 当前能否读取结果 |
| result_complete | succeeded 时镜像结果 complete，其他状态为 null |
| result_url | succeeded 且 result_available=true 时为相对 `/v1/async/parse/{job_id}/result`，否则为 null |
| usage | 与结果 `usage` 同结构的完整对象；queued 或尚未产生用量时为 null。Webhook 中的 `job.usage` 是只含 pages_processed/doc_size_bytes 的安全摘要，不适用于此处 |
| billing | 终态时返回计费摘要，非终态为 null |
| error | failed 时为统一错误对象，其他状态为 null |

`progress`：

| 字段 | 说明 |
|------|------|
| stage | queued/downloading/converting/recognizing/extracting/publishing/succeeded/failed/cancelled。Schema 中声明为**可扩展字符串枚举** |
| percent | 生命周期历史最高进度 0-100，不倒退；无法估算为 null |
| attempt_percent | 当前 attempt 进度；新 attempt 可从 0 重新开始 |
| pages_total | 完成页码选择后的待处理页数 |
| pages_processed | 已持久化完成的不同页面数，重试重复处理不重复计数 |
| updated_at | 最近一次真实进度更新时间，不能用心跳伪造进度 |

只有 succeeded 时 percent=100；complete=false 也可以为 100。stage 仅用于展示，新增 stage 属于向后兼容变化：客户端必须把未知 stage 映射为自身的 `unknown` 展示态，不得因未知枚举值反序列化失败。

### 8.5 查询与轮询

```http
GET /v1/async/parse/job_01KBC3N7P7N0M9E5R8E6K8N7Q0 HTTP/1.1
Authorization: Bearer {API_KEY}
Accept: application/json
```

- queued/running 响应必须返回整数秒 `Retry-After`，客户端不得更频繁轮询。
- 无该头时采用 1、2、5、10 秒退避并加抖动，之后保持不高于每 10 秒一次；429 必须进一步退避。
- 支持 ETag/If-None-Match 时可返回 304；304 不是终态，沿用原轮询计划。
- 到终态停止轮询。succeeded 且 result_available=true 后另行请求 result_url；result_available=false 时按过期处理。
- failed 从 job.error 读取原因；cancelled 不请求结果。
- 每次查询有新的 X-Request-ID，job_id 是跨提交、轮询、结果和 Webhook 的主关联键。

### 8.6 获取结果

```http
GET /v1/async/parse/job_01KBC3N7P7N0M9E5R8E6K8N7Q0/result HTTP/1.1
Authorization: Bearer {API_KEY}
Accept: application/json
Accept-Encoding: gzip
```

仅 succeeded 且 result_available=true 返回 200：

| 当前状态 | /result 响应 |
|----------|--------------|
| queued / running | 409 job_not_completed |
| failed | 409 job_failed |
| cancelled | 409 job_cancelled |
| succeeded，结果可用 | 200 |
| succeeded，结果过期 | 410 result_expired |

传输与缓存：

- `Vary: Accept, Accept-Encoding`。每个“Accept 投影 × 内容编码”变体分别计算强 ETag；gzip 变体与 identity 变体的 ETag 可以不同。
- 响应必须 `Cache-Control: private, max-age=0, must-revalidate`，允许调用方私有缓存但每次复用前重新验证，禁止共享缓存保存敏感结果；高安全部署可以进一步使用 `private, no-store`。
- 规范化解析内容不可变。复用仍有效的签名 URL 时表示与 ETag 不变；URL 或 assets_expires_at 刷新后，实际表示和 ETag 必须改变。
- 客户端传入 If-None-Match 且当前表示（包括仍有效的签名 URL）未变化时可返回 304；需要刷新 URL 时返回 200 和新 ETag，不能对过期 URL 返回 304。
- 支持 gzip；大结果可以使用 chunked 传输。解压后的结果大小也必须受服务端与客户端上限保护，默认建议 100 MiB并可配置。
- 结果 GET 应返回 RFC 9530 的 `Repr-Digest: sha-256=:BASE64:`，摘要按**未做内容编码的所选表示**字节计算（即 gzip 解压后的 JSON），供下载完整性校验；更换 Accept 或签名 URL 后摘要随之改变。若同时返回 `Content-Digest`，它校验的是实际传输的消息内容，两者不得混用。
- 超过部署的结果大小上限且无法安全发布时任务 failed，错误为 `result_too_large`；不得返回静默截断的 JSON。内容截断只能走第 5.3 节的显式 complete=false。
- `X-Request-ID` 是本次读取 ID，`X-Job-ID` 是任务 ID，结果 `id` 是解析结果 ID。

### 8.7 结果与元数据保留

- result_ttl_seconds 从首次 succeeded 的 completed_at 起算，默认 24 小时，最大 7 天，不支持永久保存。
- 过期后删除结果 JSON 与资产，任务保持 succeeded，result_available=false、result_url=null。
- 任务元数据建议在结果过期后再保留 30 天；清理后查询返回 404。
- failed/cancelled 不保留业务结果，输入快照、临时页面和中间文件应尽快清理，只保留安全错误与审计元数据。
- 合规归档由客户端在自己的存储完成，不能依赖结果 TTL。

### 8.8 取消任务

`POST /v1/async/parse/{job_id}/cancel`，请求体为空，不需要 Content-Type。

| 调用时状态 | 行为 | 响应 |
|------------|------|------|
| queued | 条件迁移 cancelled，后续队列消息失效 | 200 cancelled |
| running | 设置 cancellation_requested 并通知 worker | 200 最新任务，可仍为 running |
| cancelled | 幂等成功 | 200 cancelled |
| succeeded / failed | 不可取消 | 409 invalid_job_state |

- worker 在下载、逐页转换、逐页识别和发布前检查取消。
- 默认协作取消宽限期建议 30 秒。超时后恢复器可撤销 lease、推进 fencing token 并将任务条件迁移 cancelled；旧 worker 此后不能发布结果。
- 若结果发布先获胜，任务 succeeded，后续取消返回 409；若取消先获胜，候选结果成为孤儿并由清理器删除。
- 取消不是删除，本版不提供 DELETE。

---

## 9. Webhook 终态通知

### 9.1 配置与事件

- 仅发送 `parse.job.succeeded`、`parse.job.failed`、`parse.job.cancelled`，不发送高频 progress。
- Webhook URL 只允许 HTTPS 并执行 SSRF 校验；secret 至少 32 个密码学随机字节，加密存储且永不回显。
- 采用至少一次投递，可能重复，不同任务不保证顺序。
- 消费方以 body 内的事件 ID 去重，并以 Job Store 中 job.status 为最终事实来源。
- Webhook 只包含安全任务摘要，不包含 OCR 正文、annotation、源 URL、Base64、资产签名 URL 或 secret。

### 9.2 投递示例

```http
POST /hooks/ocr HTTP/1.1
Host: client.example.com
Content-Type: application/json
User-Agent: Docmore-OCR-Webhook/1.0
X-OCR-Event-Id: evt_01KBC49Y8Q0N0F1M5N7Q3G7E3V
X-OCR-Event: parse.job.succeeded
X-OCR-Timestamp: 2026-12-02T13:53:20Z
X-OCR-Signature: v1=8db6b0c25846e8e65f41a0eb5a56ceef0ce8d8b34b36d5f7a79a6f97b6d1c6ef64
```

```json
{
  "id": "evt_01KBC49Y8Q0N0F1M5N7Q3G7E3V",
  "object": "parse.job.event",
  "schema": "parse-job-event/v1",
  "type": "parse.job.succeeded",
  "created_at": "2026-12-02T13:53:18Z",
  "job": {
    "id": "job_01KBC3N7P7N0M9E5R8E6K8N7Q0",
    "object": "parse.job",
    "status": "succeeded",
    "model": "paddleocr-vl",
    "model_version": "paddleocr-vl-2026-11-15",
    "created_at": "2026-12-02T13:30:53Z",
    "started_at": "2026-12-02T13:30:55Z",
    "completed_at": "2026-12-02T13:53:18Z",
    "result_id": "ocr-a27f289af006",
    "result_available": true,
    "result_complete": true,
    "result_url": "/v1/async/parse/job_01KBC3N7P7N0M9E5R8E6K8N7Q0/result",
    "result_ttl_seconds": 86400,
    "result_expires_at": "2026-12-03T13:53:18Z",
    "client_reference": "contract-batch-20261202-0001",
    "usage": {"pages_processed": 20, "doc_size_bytes": 102400},
    "billing": {"billable": true, "units": 1, "unit": "document"},
    "error": null
  }
}
```

示例签名是占位值，不是示例 body 的真实 HMAC。

### 9.3 签名、防重放与重试

1. 签名输入：`ASCII(X-OCR-Timestamp) + "." + raw_request_body`；使用 secret 计算 HMAC-SHA256，小写十六进制放在 `v1=` 后。
2. 消费方使用原始 body 字节和常量时间比较，不得解析后重新序列化。
3. 每次 HTTP 投递都生成**新的 X-OCR-Timestamp 并重新计算签名**；同一事件重试保持相同事件 ID、事件 created_at 和完全相同的 body。
4. 消费方拒绝时间戳超出允许时钟偏差（建议 5 分钟）的单次投递。这样后续重试使用新时间戳，不会被防重放窗口误拒。
5. 签名只覆盖 `X-OCR-Timestamp` 与 body，`X-OCR-Event-Id` / `X-OCR-Event` 请求头本身未被签名。消费方验签后必须以 **body 内的 `id` 和 `type`** 作为去重与分发依据，并要求对应请求头与 body 完全一致，否则拒绝；不得单独信任未签名的头部事件 ID。
6. 去重记录以 body 中的事件 `id` 为主键，至少覆盖最大投递周期，建议 7 天；重放同一事件应返回 2xx，避免无意义重试。
7. 单次 HTTP 超时 10 秒，仅 2xx 成功，不跟随 3xx。连接失败、408、409、423、429、5xx 可重试，其余 4xx 永久失败。
8. 默认最多 5 次，重试间隔 1、5、15、60 分钟并加抖动，遵循 Retry-After。
9. 最终投递失败不改变任务状态、不延长结果 TTL；必须保留投递状态、最后错误与告警，轮询仍是可靠兜底。

---

## 10. 输出兼容与输入归一化

### 10.1 官方 SDK 别名

只设置 Accept 不能保证官方 SDK 零改码，因为默认请求路径不同。承诺兼容时必须部署：

| 别名 | 默认 Profile | 说明 |
|------|--------------|------|
| `/v1/chat/completions` | openai | 与 /v1/parse 共用校验、适配器和序列化器 |
| `/v1/ocr` | mistral | 与 /v1/parse 共用同一管道 |

兼容范围只包含本文明确列出的字段。其他第三方高级参数必须拒绝或记录为显式忽略项，不能宣称完整兼容。SDK 兼容测试必须固定 SDK 版本和 base_url。

### 10.2 输入映射

| 客户端字段 | 统一字段 |
|------------|----------|
| messages[0].content[] | content[] |
| image_url / file_url | image / file + source |
| document.type=image_url/document_url | image / file |
| ocr_options | options |
| bbox_annotation | options.include_bounding_boxes |
| include_image_base64 | options.include_image_base64；兼容映射时同时设置 include_images=true |
| response_format.json_schema / document_annotation.schema | response_schema |

### 10.3 OpenAI 投影

```jsonc
{
  "id": "ocr-a27f289af006",
  "object": "chat.completion",
  "created": 1795072677,
  "model": "paddleocr-vl",
  "choices": [{
    "index": 0,
    "message": {
      "role": "assistant",
      "content": "# 采购订单\n\n供应商：示例科技",
      "ocr_result": {
        "schema": "unified-parse/v2",
        "job_id": null,
        "complete": true,
        "truncation": null,
        "pages": [],
        "assets": [],
        "warnings": []
      }
    },
    "finish_reason": "stop"
  }],
  "usage": {"prompt_tokens": 1024, "completion_tokens": 2048, "total_tokens": 3072},
  "docmore": {
    "model_version": "paddleocr-vl-2026-11-15",
    "adapter_version": "paddleocr-vl-adapter/1.4.0",
    "input_sha256": "4c2f7b3f4c0a40bfa8f37c982e54d5f23f35b40eb15a76b8f7b195c68f3a2a91",
    "billing": {"billable": true, "units": 1, "unit": "document"}
  }
}
```

实际 `ocr_result` 必须包含完整统一结果字段；示例为缩短篇幅将 pages/assets 置空，不作为有效解析样例。标准 choices.finish_reason 只能表达 stop/length，完整度必须同时读取 `ocr_result.complete`。

### 10.4 Mistral 投影

Mistral 投影包含 `model`、`pages[]`、`document_annotation` 和 `usage_info`。扩展元数据放入 `docmore`，至少包含 schema、job_id、complete、truncation、model_version、adapter_version、input_sha256、billing 和 warnings。页面仍保留原始 `index`，可增加 `number` 扩展字段。

---

## 11. 模型、文件与适配器

### 11.1 运行时能力发现

静态模型表只用于设计说明，客户端必须以 `GET /v1/models` 为准。响应至少包含：

```json
{
  "object": "list",
  "data": [
    {
      "id": "paddleocr-vl",
      "aliases": ["paddleocr-vl-latest"],
      "status": "available",
      "model_version": "paddleocr-vl-2026-11-15",
      "adapter_version": "paddleocr-vl-adapter/1.4.0",
      "native_capabilities": {
        "mime_types": ["application/pdf", "image/png", "image/jpeg"],
        "output_formats": ["markdown"],
        "bounding_boxes": true,
        "lines": true,
        "tables": true,
        "response_schema": false,
        "languages": ["zh", "en"]
      },
      "gateway_capabilities": {
        "mime_types": ["application/pdf", "image/png", "image/jpeg", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
        "output_formats": ["markdown", "json", "html"],
        "response_schema": true,
        "docx_to_pdf": true,
        "pptx_to_images": true
      },
      "limits": {
        "max_file_bytes": 52428800,
        "max_pages": 200,
        "max_pixels_per_page": 40000000
      }
    }
  ]
}
```

原生能力与网关增强能力分别判断；DOCX 转 PDF、HTML 渲染或独立 Schema 提取不能因为模型 ID 相同就被误认为引擎原生能力。

### 11.2 文件格式

| 类型 | content 块 | 处理方式 |
|------|------------|----------|
| PNG / JPEG / WebP / BMP / TIFF / AVIF | image | 解码、限制像素与页数，多页 TIFF 分页 |
| PDF | file | 默认 200 DPI 光栅化，限制页数与总像素 |
| DOCX | file | 网关转 PDF 后处理 |
| PPTX | file | 网关逐页转图片后处理 |

`POST /v1/files` 使用 multipart/form-data，字段名 `file`，成功返回 201：

```json
{
  "file_id": "file-abc123",
  "filename": "report.pdf",
  "mime_type": "application/pdf",
  "size_bytes": 102400,
  "sha256": "4c2f7b3f4c0a40bfa8f37c982e54d5f23f35b40eb15a76b8f7b195c68f3a2a91",
  "expires_in": 86400
}
```

### 11.3 适配器原则

- 适配器只与 UnifiedOCRRequest / UnifiedOCRResult 交互，不感知 SDK 来源。
- 标签映射到统一 block.type，原始标签保留在 meta.source_label。
- 坐标按第 5.7 节处理；无法确定时显式 normalized/unknown，不伪造。
- 纯 Markdown 引擎可输出单个 paragraph block，不伪造 bbox 或复杂切分。
- 表格优先保留 HTML 和 cells；Markdown 表格是有损投影。
- 每次结果必须记录 adapter_version，映射逻辑变化必须进入版本与契约测试。

典型映射：PaddleOCR-VL `block_label` → type；MinerU `para_blocks → lines → spans` → 对应层级；Chandra/dots JSON 布局 → blocks；olmOCR/DeepSeek 纯 Markdown → 页级投影与单 block。

---

## 12. 统一错误模型

### 12.1 错误对象

```json
{
  "error": {
    "message": "Model 'olmocr' does not support bounding box annotation.",
    "type": "unsupported_capability",
    "param": "options.include_bounding_boxes",
    "code": "unsupported_capability",
    "request_id": "req_7ee25328f30f4b3dbb1d6ce724fc90aa",
    "retryable": false,
    "details": {"supported": false, "stage": "validation"}
  }
}
```

- `code` 是稳定机器码，`type` 是错误类别，本版允许相同；程序判断使用 code。
- `param` 使用归一化统一字段路径。
- `retryable` 是客户端是否可重试的最终依据，不仅由 HTTP 状态码推断。
- `details.stage` 可区分 downloading/converting/recognizing/extracting/rendering/publishing。
- details 只能包含安全、可序列化信息，不含正文、签名 URL、secret、API Key 或堆栈。
- 429/503 必须返回整数秒 Retry-After；可附 X-RateLimit-Limit、Remaining、Reset。

### 12.2 通用错误码

| HTTP | code | retryable | 说明 |
|------|------|-----------|------|
| 400 | invalid_request_error / missing_content / multiple_documents_not_supported / ambiguous_request | false | 请求结构或参数错误 |
| 400 | unsupported_file_type / file_type_mismatch / unsupported_capability | false | 文件或能力不支持 |
| 400 | invalid_page_range / idempotency_key_required / stream_not_supported / api_version_not_supported | false | 参数或 API 版本约束失败 |
| 400 | source_url_blocked / webhook_invalid / invalid_result_ttl | false | 安全策略或配置不合法 |
| 401 / 403 | authentication_error / permission_error | false | 未认证或无权限 |
| 404 | model_not_found / file_not_found / job_not_found | false | 不存在或跨租户资源 |
| 406 | not_acceptable | false | Accept/Profile 不支持 |
| 409 | idempotency_conflict | false | 同键不同请求 |
| 409 | idempotency_in_progress | true | 同键请求正在执行，遵循 Retry-After |
| 409 | job_not_completed / job_failed / job_cancelled / invalid_job_state | false | 任务状态不允许操作 |
| 410 | file_expired / result_expired | false | 文件或结果过期，需重新上传/提交 |
| 413 | file_too_large / result_too_large | false | 文件或结果超过限制 |
| 415 | unsupported_media_type | false | 请求 Content-Type 不支持 |
| 422 | page_range_error / invalid_document / encrypted_document | false | 文档或页码问题 |
| 422 | source_content_invalid / annotation_validation_failed | false | 下载内容或 annotation 不合法 |
| 429 | rate_limit_error / queue_limit_exceeded | true | 频率、并发、队列或配额限制 |
| 500 | internal_error | true | 未分类服务端异常，不泄露堆栈 |
| 502 | upstream_error / source_fetch_failed | true | 模型上游或源站协议/网络失败 |
| 503 | model_unavailable / queue_unavailable | true | 模型运行时或持久化调度暂时不可用 |
| 503 | model_version_unavailable | false | 固定版本无法继续执行；新建任务并选择可用版本，不自动切换 |
| 504 | parse_timeout / source_fetch_timeout | true | 解析或源站下载超时 |

`model_version_unavailable` 在异步 worker 重试耗尽后位于 job.error；客户端重新创建任务时可选择新的可用版本。对于 job.error，`retryable=true` 表示可以按策略创建新任务，不表示反复 GET 会重试原任务。原异步 `execution_timeout` 统一改名为 `parse_timeout`，用 details.stage 区分阶段。

### 12.3 异步错误的位置

worker 执行失败后，任务查询本身仍返回 HTTP 200，错误位于 `job.error`。API 查询路径自身发生故障时才返回 5xx。客户端不能把 GET 成功等同于任务成功。

---

## 13. 异步可靠性与一致性

### 13.1 创建：Transactional Outbox

创建任务必须在同一数据库事务中写入：

1. Job（queued）与不可变配置；
2. 幂等键、请求指纹和 job_id 唯一映射；
3. file pin 或 Base64 快照引用；
4. 类型为 `dispatch_job` 的 Outbox 记录。

事务提交后才能返回 202。Outbox relay 至少一次发布到队列，并以唯一 job_id 去重。队列暂时不可用但数据库事务已提交时，任务保持 queued 并等待 relay 恢复，不算“假 202”；Job Store 不可用则创建失败并返回 503。Base64 快照先于事务写入对象存储时，必须使用候选快照 key 和过期清理机制，避免事务回滚后留下无引用输入。

### 13.2 执行：lease、heartbeat 与 fencing token

- worker 获取任务时原子创建 attempt，递增 attempts/current_attempt 和 fencing token，并记录 attempt_id、lease_owner、lease_expires_at。
- 执行期间定期 heartbeat 延长 lease；heartbeat 只表示存活，不伪造 progress.updated_at。
- 所有进度、取消确认、失败和结果发布更新都必须满足 `job_id + current_attempt + fencing_token` 条件。
- lease 过期后恢复器可以重新投递并推进 fencing token；旧 worker 即使恢复也无法再写入。
- 队列消息只包含 job_id 和不可变配置引用，不包含 Base64、正文或 Webhook secret。

### 13.3 发布：候选结果与条件状态迁移

1. worker 将候选结果与资产写入不可变私有对象 key，校验字节数、SHA-256、Schema 和完成度；数据库发布前，API 不得访问这些候选对象。
2. 发布事务检查结果对象唯一键 `(job_id, result_version=1)`、当前 fencing token 和 running 状态。
3. 同一事务写入不可变结果指针对应的对象 key、result_id、result_complete、usage/billing、succeeded 终态和 Webhook Outbox 事件。
4. 事务提交后结果立即可读，不依赖“暂存区改名”等第二步操作；迟到或重复 worker 发现终态后放弃发布。
5. 若对象存储成功但数据库提交失败，候选对象成为孤儿；清理器按候选对象 TTL 和 job 状态删除，不得把孤儿当可访问结果。
6. 计费记录以 job_id 建唯一约束，在终态事务中写入，确保重试和崩溃恢复不重复扣费。

**其他终态遵循同一规则。** API 取消 queued 任务、恢复器兜底取消、worker 最终失败，以及 queued 任务的不可恢复调度失败，都必须在同一个条件事务中写入：终态状态、最终 usage/billing、error（如有）、cancellation_requested 等终态字段，以及对应 `parse.job.cancelled` / `parse.job.failed` 的 Webhook Outbox 事件。禁止先提交终态、再由进程内存异步补写事件；否则进程崩溃会导致轮询已终态而 Webhook 永不投递。

### 13.4 重试与恢复

- 仅连接中断、可重试 429/500/502/503/504、worker 崩溃等瞬时故障自动重试。
- 默认最多 3 次（首次 + 2 次重试），指数退避加随机抖动；每次执行有独立超时。
- 重试复用同一输入快照、模型版本、适配器版本和 job_id。
- 恢复器定期扫描无心跳 running、过期 lease、未发布 Outbox、staging 孤儿和清理失败对象。
- failed 后如需再次解析，客户端创建新任务并使用新的 Idempotency-Key；反复 GET 不触发重试。

---

## 14. 安全、限流与可观测性

### 14.1 URL、文档与数据安全

1. 生产环境源 URL 与 Webhook URL 默认仅 HTTPS；内网 HTTP 必须显式 allowlist。禁止 URL userinfo。
2. 每次 DNS 解析与重定向都重新校验目标，拒绝环回、链路本地、组播、私有 IP、云元数据地址与 DNS rebinding；源下载最多 3 次重定向，Webhook 不跟随 3xx。
3. 下载分别限制连接超时、总时间、重定向次数与实际字节数；Content-Length 不能作为唯一限制。
4. sniff 实际 MIME，限制页数、像素、TIFF 页数与解压尺寸，防 decompression bomb。
5. 输入、结果和资产私有加密；签名 URL、Base64、正文、annotation、完整提示词和 secret 默认不进入日志。
6. 所有清理任务必须可重试并告警，不能只依赖进程退出删除临时文件。
7. client_reference 不是授权凭据；跨租户资源统一 404。

### 14.2 限流与配额

至少限制：每 API Key 请求速率、每租户 queued+running 数、每模型并发、单文件字节/页数/像素、结果存储总量、单结果解压大小和 Webhook 目标数量。

- 队列或租户容量满返回 429 queue_limit_exceeded 与 Retry-After。
- 无法在 Job Store 持久化任务时返回 503 queue_unavailable，不得返回未持久化的 202。
- 指标标签使用模型、错误码和内部租户维度，不使用 request_id/job_id 等高基数字段。

### 14.3 日志、指标与追踪

每个请求贯通 X-Request-ID、job_id（如有）和内部 trace，记录模型与版本、适配器版本、输入 SHA-256、页数、文件大小、各阶段耗时、队列等待、attempts、finish_reason、complete 和错误码。

至少监控：请求量、成功率、P50/P95/P99、队列深度、最老任务等待时间、GPU 利用率、lease 超时数、Outbox 积压、结果过期量、孤儿对象数、Webhook 失败率和按模型/错误码分类的失败率。

---

## 15. 完整调用示例

### 15.1 同步 cURL

```bash
curl -X POST https://api.your-domain.com/v1/parse \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $API_KEY" \
  -H "Accept: application/json" \
  -H "Idempotency-Key: 9b7a65f0-6d74-4f26-b4f6-3d0dc8a3d2fd" \
  -d '{
    "model": "paddleocr-vl",
    "content": [
      {"type": "text", "text": "识别图片中的文字"},
      {"type": "image", "source": {"type": "url", "url": "https://example.com/doc.png"}}
    ],
    "options": {
      "include_bounding_boxes": true,
      "include_images": true,
      "include_image_base64": false,
      "output_format": "markdown"
    }
  }'
```

### 15.2 同步 Python

```python
import requests

response = requests.post(
    "https://api.your-domain.com/v1/parse",
    headers={
        "Authorization": "Bearer your-api-key",
        "Idempotency-Key": "persist-this-key-before-retry",
    },
    json={
        "model": "paddleocr-vl",
        "content": [{
            "type": "file",
            "source": {"type": "url", "url": "https://example.com/contract.pdf"},
            "mime_type": "application/pdf",
        }],
        "options": {"output_format": "markdown", "include_bounding_boxes": True},
    },
    timeout=(10, 130),
)
response.raise_for_status()
data = response.json()

if not data["complete"]:
    print("Result truncated:", data["truncation"])

assets_by_block = {}
for asset in data["assets"]:
    assets_by_block.setdefault(asset["block_id"], []).append(asset)

for page in data["pages"]:
    print(f"=== Page {page['number']} ===")
    for block in sorted(
        page["blocks"],
        key=lambda item: (item["reading_order"] is None, item["reading_order"] or 0),
    ):
        print(block["type"], block["content"])
        for asset in assets_by_block.get(block["id"], []):
            print("asset:", asset["uri"], asset["sha256"])
```

生产代码必须在首次请求前持久化幂等键，重试复用同一键，而不是每次生成新键。

### 15.3 OpenAI Python SDK

```python
from openai import OpenAI

client = OpenAI(base_url="https://api.your-domain.com/v1", api_key="your-api-key")
response = client.chat.completions.create(
    model="dots.ocr",
    messages=[{
        "role": "user",
        "content": [
            {"type": "text", "text": "识别这份文档"},
            {"type": "image_url", "image_url": {"url": "https://example.com/invoice.png"}},
        ],
    }],
    extra_body={"ocr_options": {"include_bounding_boxes": True}},
)

print(response.choices[0].message.content)
ocr_result = response.choices[0].message.model_extra["ocr_result"]
for page in ocr_result["pages"]:
    print(f"--- Page {page.get('number', page['index'] + 1)} ---")
```

该示例要求部署 `/v1/chat/completions` 别名，并通过指定 SDK 版本的兼容测试。

### 15.4 Mistral 外形 HTTP 调用

```python
import requests

response = requests.post(
    "https://api.your-domain.com/v1/parse",
    headers={
        "Authorization": "Bearer your-api-key",
        "Accept": "application/vnd.mistral+json",
    },
    json={
        "model": "chandra2-ocr",
        "document": {
            "type": "document_url",
            "document_url": "https://example.com/report.pdf",
        },
        "bbox_annotation": True,
    },
    timeout=(10, 130),
)
response.raise_for_status()
data = response.json()
for page in data["pages"]:
    print(page["index"], page["markdown"])
```

这是 Mistral **响应外形的 HTTP 示例**，不是 Mistral 官方 SDK 示例。

### 15.5 异步创建、轮询与结果恢复

```python
import time
import uuid

import requests

BASE_URL = "https://api.your-domain.com"
HEADERS = {"Authorization": "Bearer your-api-key"}


def request(method, path, **kwargs):
    response = requests.request(
        method,
        BASE_URL + path,
        headers={**HEADERS, **kwargs.pop("headers", {})},
        timeout=(10, 30),
        **kwargs,
    )
    response.raise_for_status()
    return response


def submit(file_id, idempotency_key):
    response = request(
        "POST",
        "/v1/async/parse",
        headers={"Idempotency-Key": idempotency_key},
        json={
            "model": "paddleocr-vl",
            "content": [{
                "type": "file",
                "source": {"type": "file_id", "file_id": file_id},
                "mime_type": "application/pdf",
            }],
            "options": {"output_format": "markdown"},
        },
    )
    job = response.json()
    # 在同一持久化事务中保存业务记录、idempotency_key 和 job["id"]。
    return job


def wait_for_result(job, deadline):
    job_path = f"/v1/async/parse/{job['id']}"
    retry_after = 2
    while job["status"] in ("queued", "running"):
        if time.monotonic() >= deadline:
            raise TimeoutError(f"business deadline exceeded: {job['id']}")
        time.sleep(retry_after)
        response = request("GET", job_path)
        retry_after = max(1, int(response.headers.get("Retry-After", "2")))
        job = response.json()

    if job["status"] == "failed":
        raise RuntimeError(f"{job['id']}: {job['error']['code']}")
    if job["status"] == "cancelled":
        raise RuntimeError(f"{job['id']} was cancelled")
    if not job["result_available"]:
        raise RuntimeError(f"result expired: {job['id']}")

    result = request("GET", job["result_url"]).json()
    if not result["complete"]:
        print("Result truncated:", result["truncation"])
    return result


# 首次提交前生成并持久化；网络重试和进程恢复必须复用原键与原 job_id。
key = str(uuid.uuid4())
job = submit("file-abc123", key)
result = wait_for_result(job, time.monotonic() + 1800)
```

生产实现还应处理 429/5xx、随机抖动、持久化轮询状态和进程恢复；示例中的 `key` 不能在每次重试时重新生成。

---

## 16. Docling 与现有服务对接

### 16.1 DoclingDocument 映射

| DoclingDocument | unified-parse/v2 |
|-----------------|------------------|
| pages[page_no] | pages[index=page_no-1, number=page_no] |
| texts[].label/text/prov | blocks.type/content.text/bbox |
| tables[].data | table block 的 html/cells |
| pictures[] | image block + 独立 asset |
| body 树 children | reading_order |
| key_value_items/form_items | annotation 或受版本控制的扩展 |
| origin | file_name、doc_size_bytes 等安全元数据 |

转换器必须通过统一 envelope 构造器补齐 id、schema、created、requested_model、model_version、adapter_version、input_sha256、complete、truncation、assets、usage、billing 和 warnings，不能只返回 pages/content 片段就声称符合 v2。

表格优先保留 HTML/Grid；标题层级使用 level；阅读顺序从 body 树生成；坐标按 Docling provenance 与页面坐标系转换并验证。

---

## 17. 契约交付与验收清单

### 17.1 冻结前必须交付的机器契约

以下文件是实施交付物名称约定，**本文不宣称它们当前已经存在**：

- `unified-parse-v2.schema.json`：统一结果、warning、usage、billing、truncation。
- `parse-job-v1.schema.json`：任务对象、progress、状态和输入摘要。
- `parse-job-event-v1.schema.json`：Webhook 事件。
- `error-v1.schema.json`：统一错误对象。
- `openapi.yaml`：同步、SSE、异步、文件、模型和兼容别名。
- 共用 fixtures：stop、length、failed、cancelled、expired、幂等重放和三种 Accept 投影。

JSON Schema 使用 draft 2020-12，OpenAPI 使用 3.1。所有文档示例必须自动对 Schema 校验；OpenAPI、Pydantic/Rust 类型和文档字段表之间必须做 CI 差异检查。若机器契约与本文冲突，在冻结前必须显式裁决，禁止各端独立修改。

### 17.2 协议与一致性

- [ ] 同步与异步共用输入、结果、错误、坐标、usage 和 billing fixtures。
- [ ] stop/length、complete、truncation、result_complete 在所有投影中一致。
- [ ] 所有响应必填字段、null 规则和 unknown 字段行为有测试。
- [ ] asset.id 独立，block_id 与 asset_ids 双向一致，content 中无 URI/Base64。
- [ ] Accept 只改变投影，不重新执行 OCR；异步拒绝 stream=true。
- [ ] SSE 可重建非流式结果，sequence 断号、中途 error 和缓存重流均有测试。

### 17.3 幂等、状态与可靠性

- [ ] 100 个并发相同异步幂等请求只产生一个 Job、一个 Outbox 和一次计费。
- [ ] 同步并发相同键满足 single-flight；重放不重复推理或计费。
- [ ] 异步重放非终态 202、终态 200，返回当前 Job 和原 Location。
- [ ] worker 在下载、执行、staging、发布、终态写入前后崩溃均可恢复。
- [ ] lease 过期后的旧 worker 被 fencing token 阻止写入。
- [ ] 取消与成功竞争只有一个获胜者；取消超时兜底有效。
- [ ] 重试复用输入快照和模型版本，attempt_percent 与总进度语义正确。

### 17.4 结果、安全与运维

- [ ] queued/running/failed/cancelled/expired 的 /result 状态码正确。
- [ ] TTL 清理、元数据清理、孤儿 staging 和清理失败告警相互独立。
- [ ] gzip、chunked、Repr-Digest、各变体 ETag、Vary、私有缓存重新验证和签名 URL 刷新有测试。
- [ ] URL 重定向、DNS rebinding、内网地址、超大下载、加密/损坏文档有测试。
- [ ] Webhook 同事件重试 body 不变、时间戳刷新、签名更新、事件 ID 去重正确。
- [ ] 日志、错误、Webhook 和共享缓存不包含正文、签名 URL 或 secret。
- [ ] Outbox 积压、无心跳任务、孤儿对象和 Webhook 死信有人工处置流程。

---

---

## 附录 A：类型速查

| 类别 | 取值 |
|------|------|
| finish_reason | stop, length |
| job.status | queued, running, succeeded, failed, cancelled |
| coordinate_system | page, normalized, unknown |
| size.unit | px, pt |
| asset.type | image, chart, table, formula, seal |
| span.type | text, inline_formula, link, image |
| warning.severity | info, warning |
| SSE event | result_start, page_start, content_delta, block_delta, asset_delta, page_end, annotation, done, error |
| progress.stage | queued, downloading, converting, recognizing, extracting, publishing, succeeded, failed, cancelled |

## 附录 B：当前参考实现与实施差距

当前可运行同步实现位于 `../docmore_server`，技术栈为 FastAPI + Pydantic：

| 文件 | 作用 |
|------|------|
| `../docmore_server/app/models/schemas.py` | 请求、结果、文件和 SSE 模型 |
| `../docmore_server/app/core/loose_parser.py` | 输入归一化与校验 |
| `../docmore_server/app/core/serializer.py` | 输出投影 |
| `../docmore_server/app/routes/parse.py` | 同步与 SSE 入口 |
| `../docmore_server/app/routes/files.py` | 文件上传 |
| `../docmore_server/app/adapters/` | 模型适配器 |

异步实现位于 `../docmore_server/app/asyncjobs/`（待实现）；原 SCNet 兼容服务已删除，设计见 `docmore_one_ocr-async-architecture.md` 与 `docmore_one_ocr-async-technical-design.md`。

**截至 2026-12-02，本文仍是目标设计。** 上线前需重点实现：v2 Schema 与 OpenAPI、完成度与结构化 warning、独立 asset 模型、SDK 别名、同步幂等 single-flight、异步原生 Job Store/Outbox、lease/fencing、URL SSRF、TTL、SSE 完整事件与心跳、json/html/latex 渲染、结果传输保护和契约测试。不得仅凭本文存在即对外宣称这些能力已经上线。

## 参考资料

1. OpenAI, Chat Completions API & Vision Guide. <https://platform.openai.com/docs/guides/vision>
2. Mistral AI, OCR API Endpoint. <https://docs.mistral.ai/api/endpoint/ocr>
3. Hugging Face Blog, OCR Open Models. <https://huggingface.co/blog/ocr-open-models>
4. dots.ocr GitHub Repository. <https://github.com/studio-dots-ai/dots.ocr>
5. RootLayer-Labs, Chandra OCR GitHub. <https://github.com/RootLayer-Labs/chandra>
6. PaddleOCR Documentation, PaddleOCR-VL Pipeline. <https://www.paddleocr.ai/latest/version3.x/pipeline_usage/PaddleOCR-VL.html>
7. PaddleX Documentation, PaddleOCR-VL 结果字段说明. <https://paddlepaddle.github.io/PaddleX/latest/pipeline_usage/tutorials/ocr_pipelines/PaddleOCR-VL.html>
8. MinerU Documentation, Output Files. <https://opendatalab.github.io/MinerU/reference/output_files/>
9. Docling Project, DoclingDocument Concept. <https://docling-project.github.io/docling/concepts/docling_document/>
10. Docling Core, TableItem & TableData. <https://github.com/docling-project/docling-core/blob/main/docling_core/types/doc/document.py>
11. 本仓库 `docmore_server/app/models/schemas.py`、`docmore_server/app/core/loose_parser.py` 与 `docmore_one_ocr-async-architecture.md`。
