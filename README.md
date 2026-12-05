# DocxRouter

文档图像智能解析模型聚合平台。PaddleOCR-VL、MiniCPM-OCR、GLM-OCR、DeepSeek-OCR 收敛到同一个 `parse` 接口：同一份请求体、同一套返回结构。

## 页面

| 路由 | 说明 |
| --- | --- |
| `/` | 落地页：统一接口、模型矩阵、高难度元素、场景覆盖、路由架构 |
| `/models` | 模型广场：按场景与能力筛选、模型详情、2–3 个模型并排对比 |
| `/parse` | 文档解析：上传图片或使用示例文档，单模型 / 对比模式，查看正文、元素标注、表格、公式、JSON |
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

## 解析模式

未配置任何模型上游时，`POST /api/parse` 使用演示引擎：

- 上传图片：基于墨迹密度给出版面估计（文本行、分栏、表格线、图片区域），不识别文字；
- 示例文档：返回预置的参考结构，元素坐标在浏览器端按版式实测回填。

配置上游后，同一接口对上传图片调用真实模型。变量模板见 `.env.example`，说明见 `/about#deploy`。

## API

- `POST /api/parse` — `multipart/form-data`（`model`、`file`、`options`）或 `application/json`（`model`、`example`、`options`）
- `GET /api/models` — 模型列表：规模、语言覆盖、8 项识别能力等级与依据、场景特性、是否已接入上游
- `GET /api/examples`、`GET /api/examples/[slug]` — 示例文档与参考结果
- `GET /api/health` — 运行模式与已接入的模型

## 新增模型

模型注册表 `src/lib/models.ts` 的 `MODEL_DEFINITIONS` 是唯一数据源，追加一条即可：

1. 键即模型 id，填写名称、厂商、版本、许可、规模组成、语言覆盖、8 项识别能力与场景特性等级及依据；
2. 环境变量前缀自动派生为 `DOCXROUTER_<ID 大写下划线>`；
3. 上游默认复用 OpenAI 兼容的 `/chat/completions` 视觉接口，只有协议不兼容时才需要改 `src/lib/parse/upstream.ts`；
4. 模型广场、解析台、能力矩阵、对比弹窗与 `/api/models` 自动跟随，无需改页面代码。

## 技术栈

Next.js App Router · TypeScript · Tailwind CSS · shadcn/ui · KaTeX · sharp · Vercel
