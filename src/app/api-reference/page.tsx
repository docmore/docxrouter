import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import Link from "next/link";

import { highlightJson } from "@/components/json-highlight";
import { SectionHead } from "@/components/section-head";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "API 接口",
  description:
    "POST /v1/parse 统一文档解析接口：统一请求、unified-parse/v2 结果、SSE 流式、异步任务与统一错误模型。",
};

function DataTable({ columns, rows }: { columns: string[]; rows: string[][] }) {
  return (
    <div className="mt-4 overflow-x-auto">
      <table className="w-full min-w-[560px] border-collapse text-sm">
        <thead>
          <tr className="border-b border-rule-strong bg-paper-lo text-left">
            {columns.map((column) => (
              <th key={column} className="px-3 py-2 font-mono text-[11px] font-medium text-ink-3">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-rule">
          {rows.map((row) => (
            <tr key={row[0]}>
              {row.map((cell, index) => (
                <td
                  key={index}
                  className={`px-3 py-2.5 align-top text-xs leading-relaxed ${
                    index === 0 ? "font-mono font-medium text-ink" : "text-ink-2"
                  }`}
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CodeBlock({ code, json = false }: { code: string; json?: boolean }) {
  return (
    <pre className="mt-4 overflow-x-auto border border-rule bg-night p-4 font-mono text-[11.5px] leading-[1.75] text-ink">
      <code>{json ? highlightJson(code) : code}</code>
    </pre>
  );
}

const ENDPOINTS = [
  ["POST", "/v1/parse", "200", "同步解析，支持非流式与 SSE"],
  ["POST", "/v1/async/parse", "202 / 200", "创建异步任务；重放终态返回 200"],
  ["GET", "/v1/async/parse/{job_id}", "200", "查询任务状态与进度"],
  ["GET", "/v1/async/parse/{job_id}/result", "200", "获取完整解析结果"],
  ["POST", "/v1/async/parse/{job_id}/cancel", "200", "请求取消任务"],
  ["POST", "/v1/files", "201", "上传文件并返回 file_id"],
  ["GET", "/v1/models", "200", "查询运行时模型与网关能力"],
  ["POST", "/v1/chat/completions", "200", "OpenAI SDK 兼容别名"],
  ["POST", "/v1/ocr", "200", "Mistral SDK 兼容别名"],
];

const HEADERS = [
  ["Authorization", "Bearer {API_KEY}", "租户认证"],
  ["Content-Type", "application/json", "仅请求有 body 时发送"],
  ["Accept", "application/json", "统一外形；可用 vnd.openai / vnd.mistral 投影"],
  ["X-API-Version", "2026-12-02", "显式锁定 Schema 版本"],
  ["Idempotency-Key", "可选，1–255 个 ASCII 可见字符", "同步幂等与 single-flight 的键"],
];

const CONTENT_BLOCKS = [
  ["text", "文本指令", "text；最多一个非空指令块"],
  ["image", "图片输入", "source；可选 detail=high/low/auto"],
  ["file", "PDF / DOCX / PPTX 等文档", "source、mime_type"],
];

const SOURCE_TYPES = [
  ["url", "{ type: url, url }", "远程 URL，服务端按安全策略下载"],
  ["base64", "{ type: base64, data }", "原始 Base64 或 data URI"],
  ["file_id", "{ type: file_id, file_id }", "引用 /v1/files 上传的文件"],
];

const OPTIONS = [
  ["output_format", "string", "markdown", "markdown / json / html / latex"],
  ["include_bounding_boxes", "boolean", "false", "返回 block 与 asset 的 bbox / polygon"],
  ["include_lines", "boolean", "false", "返回行级 lines / spans"],
  ["include_images", "boolean", "false", "在 assets[] 返回图片类资源"],
  ["include_image_base64", "boolean", "false", "每个 asset 必须带 base64，要求上一项为 true"],
  ["language", "string", "auto", "语言提示"],
  ["pages", "string | null", "null", "1 基页码范围，如 1-5,7,9-"],
  ["table_format", "string", "html", "html / markdown；仅控制已有表格的表示"],
  ["include_headers_footers", "boolean", "false", "是否保留页眉页脚 block"],
];

const OUTPUT_FORMATS = [
  ["markdown", "pages[].markdown", "各页以 \\n\\n---\\n\\n 拼接", "默认"],
  ["json", "不使用字符串投影", "content=null，结构从 blocks 获取", "—"],
  ["html", "pages[].html", "各页 HTML 拼接", "无渲染能力时报错"],
  ["latex", "pages[].latex", "各页 LaTeX 拼接", "无渲染能力时报错"],
];

const RESULT_FIELDS = [
  ["id / object / schema", "结果 ID / parse.result / unified-parse/v2", "幂等重放保持相同 ID"],
  ["model / requested_model", "路由后的规范模型 / 客户端原始 ID", "版本见 model_version 与 adapter_version"],
  ["finish_reason / complete", "stop | length / 内容是否完整", "length 时 truncation 非 null，仍可计费"],
  ["pages[]", "index、number、size、markdown/html/latex、text、blocks[]", "按原页码升序，不重编号"],
  ["blocks[]", "id、type、bbox/polygon、reading_order、content、asset_ids", "结构与语义的权威来源"],
  ["assets[]", "id、block_id、uri、base64、mime_type、sha256", "二进制资源唯一来源，uri 为短时签名"],
  ["content / annotation", "页面投影拼接 / 结构化提取", "未请求 response_schema 时 annotation=null"],
  ["usage / billing", "token、页数、文档字节 / 计费摘要", "未计量字段为 null，不以 0 冒充"],
  ["warnings", "object[]", "非致命降级信息"],
];

const COMPLETION = [
  ["stop", "true", "null", "请求范围内结果完整"],
  ["length", "false", "非 null", "达到输出或内容预算，结果已发布但不完整"],
];

const ERROR_CODES = [
  ["400", "invalid_request_error / missing_content / ambiguous_request", "否", "请求结构或参数错误"],
  ["400", "unsupported_file_type / unsupported_capability", "否", "文件或能力不支持"],
  ["401 / 403", "authentication_error / permission_error", "否", "未认证或无权限"],
  ["404", "model_not_found / file_not_found / job_not_found", "否", "不存在或跨租户资源"],
  ["406", "not_acceptable", "否", "Accept / Profile 不支持"],
  ["409", "idempotency_conflict / idempotency_in_progress", "部分", "幂等键冲突或同键正在执行"],
  ["422", "page_range_error / invalid_document", "否", "文档或页码问题"],
  ["429", "rate_limit_error / queue_limit_exceeded", "是", "限流、并发或配额限制"],
  ["502 / 503", "upstream_error / model_unavailable", "是", "上游或模型运行时不可用"],
  ["504", "parse_timeout / source_fetch_timeout", "是", "解析或源站下载超时"],
];

const SSE_EVENTS = [
  ["result_start", "首个事件，携带完整结果信封元数据"],
  ["page_start / page_end", "页面边界与页级 text"],
  ["content_delta", "按 output_format 的 Markdown / HTML / LaTeX 增量"],
  ["block_delta / asset_delta", "完整对象批次的增量，不是 JSON Patch"],
  ["annotation / done", "结构化提取结果 / 完成度、usage、billing"],
  ["error", "与 done 互斥；发出后关闭连接，不发送 [DONE]"],
];

const REQUEST_EXAMPLE = `{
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
}`;

const RESULT_EXAMPLE = `{
  "id": "ocr-a27f289af006",
  "object": "parse.result",
  "schema": "unified-parse/v2",
  "model": "paddleocr-vl",
  "finish_reason": "stop",
  "complete": true,
  "truncation": null,
  "pages": [{
    "index": 0, "number": 1,
    "size": {"width": 1191, "height": 1684, "unit": "px", "dpi": 200},
    "markdown": "# 采购订单\\n\\n供应商：示例科技",
    "blocks": [{
      "id": "p0-b0", "type": "title",
      "bbox": [110.0, 21.4, 1162.0, 75.4],
      "reading_order": 0, "level": 1,
      "content": {"text": "采购订单"}
    }]
  }],
  "assets": [],
  "content": "# 采购订单\\n\\n供应商：示例科技",
  "annotation": null,
  "usage": {
    "prompt_tokens": 1024, "completion_tokens": 2048, "total_tokens": 3072,
    "pages_requested": 1, "pages_processed": 1, "pages_returned": 1,
    "doc_size_bytes": 102400
  },
  "billing": {"billable": true, "units": 1, "unit": "document"},
  "warnings": []
}`;

const CURL_EXAMPLE = `curl -X POST https://api.your-domain.com/v1/parse \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Accept: application/json" \\
  -H "Idempotency-Key: 9b7a65f0-6d74-4f26-b4f6-3d0dc8a3d2fd" \\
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
  }'`;

export default function ApiReferencePage() {
  return (
    <>
      <section className="border-b border-rule py-12 lg:py-16">
        <div className="shell">
          <SectionHead
            as="h1"
            index="API"
            eyebrow="API Reference"
            title="POST /v1/parse"
            description="统一的文档解析接口：一份 JSON 请求，返回 unified-parse/v2 结构；同步、SSE 与异步任务共用同一套输入与结果契约。"
          />
          <div className="mt-6 flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="font-mono">unified-parse/v2</Badge>
            <Badge variant="outline" className="font-mono">X-API-Version: 2026-12-02</Badge>
            <Badge variant="outline" className="font-mono">文档版本 5.0</Badge>
          </div>
        </div>
      </section>

      <section className="border-b border-rule py-12 lg:py-16">
        <div className="shell">
          <h2 className="display-sm">端点总览</h2>
          <p className="mt-3 text-sm leading-relaxed text-ink-2">
            同步解析返回 200；长文档、排队任务或预计超出同步时间预算的请求应使用异步接口。异步不支持 SSE，进度通过轮询获取。
          </p>
          <DataTable columns={["方法", "路径", "成功码", "用途"]} rows={ENDPOINTS} />
        </div>
      </section>

      <section className="border-b border-rule py-12 lg:py-16">
        <div className="shell">
          <h2 className="display-sm">通用协议约定</h2>
          <p className="mt-3 text-sm leading-relaxed text-ink-2">
            所有业务端点使用同一套认证与协商头。结果、任务、文件与资产按租户隔离，跨租户或不存在资源统一返回 404。
          </p>
          <DataTable columns={["请求头", "取值", "说明"]} rows={HEADERS} />
          <p className="mt-4 text-xs leading-relaxed text-ink-2">
            Accept 只改变序列化外形，不改变解析参数：缺省返回 unified-parse/v2，
            <code className="font-mono">application/vnd.openai+json</code> 与
            <code className="font-mono">application/vnd.mistral+json</code> 分别投影为 SDK 兼容外形，不支持的 Accept 返回 406。
          </p>
        </div>
      </section>

      <section className="border-b border-rule py-12 lg:py-16">
        <div className="shell">
          <h2 className="display-sm">统一请求</h2>
          <p className="mt-3 text-sm leading-relaxed text-ink-2">
            同步接口接受统一、OpenAI 与 Mistral 三种输入外形；异步接口只接受统一 <code className="font-mono">content + options</code> 外形。
          </p>
          <CodeBlock code={REQUEST_EXAMPLE} json />
          <h3 className="eyebrow mt-8">content 内容块</h3>
          <DataTable columns={["type", "用途", "必需字段"]} rows={CONTENT_BLOCKS} />
          <h3 className="eyebrow mt-8">source 来源</h3>
          <DataTable columns={["type", "形态", "说明"]} rows={SOURCE_TYPES} />
          <p className="mt-4 text-xs leading-relaxed text-ink-2">
            必须且只能包含一个 image 或 file 文档块，最多一个非空 text 指令块；三种输入外形不能混用，否则返回 400。
          </p>
          <h3 className="eyebrow mt-8">options</h3>
          <DataTable columns={["参数", "类型", "默认", "说明"]} rows={OPTIONS} />
          <h3 className="eyebrow mt-8">output_format 投影</h3>
          <DataTable columns={["取值", "页面字段", "顶层 content", "说明"]} rows={OUTPUT_FORMATS} />
        </div>
      </section>

      <section className="border-b border-rule py-12 lg:py-16">
        <div className="shell">
          <h2 className="display-sm">统一结果：unified-parse/v2</h2>
          <p className="mt-3 text-sm leading-relaxed text-ink-2">
            <code className="font-mono">blocks[]</code> 是结构与语义的唯一权威来源，
            <code className="font-mono">assets[]</code> 是二进制资源的唯一权威来源，Markdown / HTML / LaTeX 都是页面投影。
          </p>
          <CodeBlock code={RESULT_EXAMPLE} json />
          <h3 className="eyebrow mt-8">顶层字段</h3>
          <DataTable columns={["字段", "含义", "约束"]} rows={RESULT_FIELDS} />
          <h3 className="eyebrow mt-8">完成度与截断</h3>
          <DataTable columns={["finish_reason", "complete", "truncation", "含义"]} rows={COMPLETION} />
          <p className="mt-4 text-xs leading-relaxed text-ink-2">
            任务执行成功不等于内容完整；<code className="font-mono">complete=false</code> 的结果仍可计费，客户端应在展示或下游自动化前检查该字段。
          </p>
        </div>
      </section>

      <section className="border-b border-rule py-12 lg:py-16">
        <div className="shell">
          <h2 className="display-sm">SSE 流式协议</h2>
          <p className="mt-3 text-sm leading-relaxed text-ink-2">
            <code className="font-mono">stream=true</code> 且 <code className="font-mono">Accept: text/event-stream</code> 时返回事件流，
            默认 Profile 为 unified。每条 JSON 事件带从 1 开始连续的 <code className="font-mono">sequence</code>，断号必须丢弃重建结果并重试。
          </p>
          <DataTable columns={["事件", "作用"]} rows={SSE_EVENTS} />
          <p className="mt-4 text-xs leading-relaxed text-ink-2">
            首个事件必须是 result_start；done 与 error 互斥，只有 done 后才发送 <code className="font-mono">data: [DONE]</code>；每 15 秒至少一次心跳。
          </p>
        </div>
      </section>

      <section className="border-b border-rule py-12 lg:py-16">
        <div className="shell">
          <h2 className="display-sm">统一错误模型</h2>
          <CodeBlock
            code={`{
  "error": {
    "message": "Model does not support bounding box annotation.",
    "type": "unsupported_capability",
    "param": "options.include_bounding_boxes",
    "code": "unsupported_capability",
    "request_id": "req_7ee25328f30f4b3dbb1d6ce724fc90aa",
    "retryable": false,
    "details": {"stage": "validation"}
  }
}`}
            json
          />
          <DataTable columns={["HTTP", "code", "可重试", "说明"]} rows={ERROR_CODES} />
          <p className="mt-4 text-xs leading-relaxed text-ink-2">
            <code className="font-mono">retryable</code> 是客户端是否可重试的最终依据，不只由 HTTP 状态码推断；429 / 503 必须返回整数秒 Retry-After。
          </p>
        </div>
      </section>

      <section className="border-b border-rule py-12 lg:py-16">
        <div className="shell">
          <h2 className="display-sm">同步调用示例</h2>
          <CodeBlock code={CURL_EXAMPLE} />
          <p className="mt-4 text-xs leading-relaxed text-ink-2">
            模型能力以 <code className="font-mono">GET /v1/models</code> 为准；原生能力与网关增强能力分开声明，不能仅凭模型 ID 推断。
          </p>
        </div>
      </section>

      <section className="border-b border-rule py-12 lg:py-16">
        <div className="shell border border-rule bg-paper-hi p-6">
          <h2 className="display-sm">设计稿与实现状态</h2>
          <p className="mt-3 text-sm leading-relaxed text-ink-2">
            本文定义的是目标契约，不代表当前部署已经全部满足。截至 2026-12-02，v2 Schema 与 OpenAPI、完成度、独立 asset 模型、
            SDK 别名、同步幂等 single-flight、异步 Job Store / Outbox、SSE 完整事件、json/html/latex 渲染与契约测试仍需上线前实现。
            不应仅凭文档存在就对外宣称这些能力可用。
          </p>
        </div>
      </section>

      <section className="py-14 lg:py-20">
        <div className="shell flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
          <div>
            <h2 className="display-md">用真实文档试一次</h2>
            <p className="mt-2 text-sm text-ink-2">在解析台上传图片，查看按统一结构返回的正文、元素坐标与资源引用。</p>
          </div>
          <Button render={<Link href="/parse" />} size="lg" className="h-11 px-5 text-sm" nativeButton={false}>
            进入解析台
            <ArrowRight className="size-4" />
          </Button>
        </div>
      </section>
    </>
  );
}
