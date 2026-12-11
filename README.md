# DocXRouter

统一的文档智能解析平台。PaddleOCR-VL、MiniCPM-OCR、GLM-OCR 收敛到同一个 `parse` 接口：同一份请求体、同一套返回结构。

## 页面

| 路由 | 说明 |
| --- | --- |
| `/` | 落地页：统一接口、模型矩阵、高难度元素、场景覆盖、路由架构 |
| `/models` | 模型广场：按场景与能力筛选、模型详情、2–3 个模型并排对比 |
| `/parse` | 文档解析工作台：文档列表、预览与逐区块结果三栏联动，支持上传、模型切换、模型参数配置，查看元素标注、表格、公式与 JSON（`/parse?classic=1` 保留经典视图） |
| `/examples` | 示例库：8 类场景的合成示例文档与参考解析结果 |
| `/about` | 关于：设计原则、接口说明、模型上游配置与部署 |

## 本地运行

```bash
pnpm install
pnpm dev        # 会先按站内字符生成宋体子集，再启动开发服务器
```

构建与检查：

```bash
pnpm build      # 字体子集 + Next.js 生产构建
pnpm typecheck
pnpm lint
```

## 路由与部署架构

本应用（docxrouter）与独立的 OCR 网关 **docmore-server** 分工如下：

- **docxrouter**：Next.js 站点 + 站内 BFF。页面挂在 `/docxrouter/*`，自带的 Route Handlers 挂在 `/docxrouter/innerapi/*`，供站内前端调用（返回本仓库统一的 `UnifiedParseResult` 结构）。
- **docmore-server**：独立的 OCR 聚合网关，对外的统一 API 挂在 `/docxrouter/api/v1/*`（`/parse`、`/models`、`/files` 等，返回 `unified-parse` 结构；`API_PREFIX=/docxrouter/api/v1`）。站内 BFF 通过 `DOCXROUTER_*_BASE_URL` 指向它。

nginx 按最长前缀分流：`/docxrouter/api/` → docmore-server，其余 `/docxrouter/` → docxrouter。详见 `阿里云服务器部署说明.md`。

## 容器构建与部署

镜像由多阶段 `Dockerfile` 构建，产出 Next.js standalone 自包含服务（运行阶段不需要 `node_modules`）。

```bash
# 部署到子路径（如 https://beeocr.com/docxrouter/）：必须注入 basePath
docker build --build-arg NEXT_PUBLIC_BASE_PATH=/docxrouter -t docxrouter:latest .

# 部署在根路径：显式传空
docker build --build-arg NEXT_PUBLIC_BASE_PATH= -t docxrouter:latest .
```

用 Compose 起（推荐，配置全在 `.env` 里）：

```bash
cp .env.example .env        # 按需改上游地址、模型名、basePath
docker compose config       # 校验配置
docker compose up -d --build
docker compose ps           # STATUS 显示 healthy 表示探活通过
curl http://127.0.0.1:3000/docxrouter/innerapi/health
docker compose down
```

> WSL（Ubuntu-24.04）里构建与运行需要 root 权限：
> `wsl -d Ubuntu-24.04 -u root -- docker compose up -d --build`。
> 另外 WSL 空闲一段时间会自动关闭、连带停掉所有容器，部署前先在 WSL 里跑
> `setsid nohup sleep infinity &` 把它撑住（或用 `docmore_deploy/scripts/wsl.ps1`）。

```bash
# 只重建 docxrouter（改了 basePath 后必须重建）
docker compose build docxrouter && docker compose up -d docxrouter
```

### 环境变量

| 变量 | 说明 |
| --- | --- |
| `NEXT_PUBLIC_BASE_PATH` | 子路径前缀，默认 `/docxrouter`；**仅构建期生效** |
| `NEXT_PUBLIC_SITE_URL` | 对外访问地址，构建期内联 |
| `DOCXROUTER_MODE` | `auto`（默认，有上游走真实识别，否则演示）/ `live` / `demo` |
| `DOCXROUTER_<MODEL>_BASE_URL` | 该模型的上游地址（docmore-server） |
| `DOCXROUTER_<MODEL>_API_KEY` | 上游密钥；**不能留空**，留空会被视为未配置上游 |
| `DOCXROUTER_<MODEL>_MODEL` | 上游模型名（docmore-server 侧的模型 ID） |

### 模型名映射

docxrouter 的模型 id 与 docmore-server 的模型 ID 不完全同名，需显式配置：

| docxrouter 模型 | 环境变量前缀 | docmore-server 模型 |
| --- | --- | --- |
| `paddleocr-vl-1.8` | `DOCXROUTER_PADDLEOCR_VL_1_8` | `paddleocr-vl-1.8` |
| `paddleocr-vl` | `DOCXROUTER_PADDLEOCR_VL` | `paddleocr-vl-1.6` |
| `minicpm-ocr` | `DOCXROUTER_MINICPM_OCR` | `minicpm-ocr` |
| `glm-ocr` | `DOCXROUTER_GLM_OCR` | `glmocr` |

环境变量前缀由模型 id 自动派生（连字符与点都换成下划线），新增模型无需额外配置。

> ⚠️ 构建注意事项
>
> 1. **`NEXT_PUBLIC_BASE_PATH` 只在构建时生效**：`NEXT_PUBLIC_*` 变量会被内联进产物，运行时再设环境变量无效。忘记传这个参数会导致 `/docxrouter` 返回 404、静态资源退回根路径 `/_next/...`，页面 CSS/JS 全部失效。部署到 `beeocr.com/docxrouter` 时务必带上。
> 2. **前端 API 请求走 `src/lib/paths.ts` 的 `PARSE_API`**（已带 basePath 前缀，指向 `/innerapi/parse`），不要硬编码 `fetch("/innerapi/parse")`。`next/link` 会自动加前缀；但 `<Image>` 在 `unoptimized` 模式下**不会**自动加 basePath，站内图片（如 `brand.tsx` 的 logo）必须用 `${BASE_PATH}/...` 拼接，否则子路径部署时图片 404。原生 `fetch` 和 `<img src>` 同理需手动加前缀。
> 3. **反向代理要保留前缀**：docxrouter 挂在 `/docxrouter/`，nginx 的 `proxy_pass` 指向它时**不带结尾 `/`**（如 `proxy_pass http://127.0.0.1:3001;`），把完整 `/docxrouter/...` 路径交给 Next.js 按 basePath 解析；若剥掉前缀会 404。对外的 `/docxrouter/api/`（实际端点带版本段 `/docxrouter/api/v1/*`）用更长的 `location ^~` 前缀单独转发到 docmore-server。
> 4. **BFF 上游在运行期注入**：站内 BFF 调用 docmore-server 的地址通过 `DOCXROUTER_<模型>_BASE_URL` 配置（部署时指向 docmore 的 `/docxrouter/api/v1`），模板见 `.env.example`。

## 解析模式

未配置任何模型上游时，`POST /innerapi/parse` 使用演示引擎：

- 上传图片：基于墨迹密度给出版面估计（文本行、分栏、表格线、图片区域），不识别文字；
- 示例文档：返回预置的参考结构，元素坐标在浏览器端按版式实测回填。

配置上游后，同一接口对上传图片调用真实模型。变量模板见 `.env.example`。

## API

站内 BFF（Next.js Route Handlers，挂在 `/innerapi/*`）：

- `POST /innerapi/parse` — `multipart/form-data`（`model`、`file`、`params`）或 `application/json`（`model`、`example`、`params`）
  - `params`：`elements`、`formulas`、`tables`、`tableFormat`（`html` / `markdown`）、`prompt`、`temperature`（0–1）、`maxOutputTokens`（256–8192），非法值会回退或被裁剪
  - 旧请求中的 `options` 仍然兼容；同时提供时以 `params` 为准
- `GET /innerapi/models` — 模型列表：规模、语言覆盖、8 项识别能力等级与依据、场景特性、是否已接入上游
- `GET /innerapi/examples`、`GET /innerapi/examples/[slug]` — 示例文档与参考结果
- `GET /innerapi/health` — 运行模式与已接入的模型

> 对外统一 OCR API 由 docmore-server 提供，挂在 `/docxrouter/api/v1/*`（`/parse`、`/models`、`/files`），返回 `unified-parse` 结构，与站内 BFF 的 `/innerapi/*` 区分。

## 新增模型

模型注册表 `src/lib/models.ts` 的 `MODEL_DEFINITIONS` 是唯一数据源，追加一条即可：

1. 键即模型 id，填写名称、厂商、版本、许可、规模组成、语言覆盖、8 项识别能力与场景特性等级及依据；
2. 环境变量前缀自动派生为 `DOCXROUTER_<ID 大写下划线>`；
3. 上游默认复用 OpenAI 兼容的 `/chat/completions` 视觉接口，只有协议不兼容时才需要改 `src/lib/parse/upstream.ts`；
4. 模型广场、解析台、能力矩阵、对比弹窗与 `/innerapi/models` 自动跟随，无需改页面代码。

## 技术栈

Next.js App Router · TypeScript · Tailwind CSS · shadcn/ui · KaTeX · sharp · Vercel
