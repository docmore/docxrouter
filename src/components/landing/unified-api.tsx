"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { highlightJson } from "@/components/json-highlight";
import { Button } from "@/components/ui/button";
import { MODELS, type ModelId } from "@/lib/models";
import { cn } from "@/lib/utils";

const LANGUAGES = [
  { id: "curl", label: "cURL" },
  { id: "ts", label: "TypeScript" },
  { id: "python", label: "Python" },
] as const;

type LanguageId = (typeof LANGUAGES)[number]["id"];

function snippet(language: LanguageId, model: ModelId): string {
  switch (language) {
    case "curl":
      return `curl -X POST https://api.your-domain.com/v1/parse \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Content-Type: application/json" \\
  -H "Accept: application/json" \\
  -H "Idempotency-Key: 9b7a65f0-6d74-4f26-b4f6-3d0dc8a3d2fd" \\
  -d '{
    "model": "${model}",
    "content": [
      {"type": "text", "text": "识别这份文档的全部内容，保留排版结构"},
      {"type": "image", "source": {"type": "url", "url": "https://example.com/report.png"}}
    ],
    "options": {"output_format": "markdown", "include_bounding_boxes": true, "include_images": true}
  }'`;
    case "ts":
      return `const response = await fetch("https://api.your-domain.com/v1/parse", {
  method: "POST",
  headers: {
    "Authorization": \`Bearer \${API_KEY}\`,
    "Content-Type": "application/json",
    "Accept": "application/json",
  },
  body: JSON.stringify({
    model: "${model}",
    content: [
      { type: "text", text: "识别这份文档的全部内容，保留排版结构" },
      { type: "image", source: { type: "url", url: "https://example.com/report.png" } },
    ],
    options: { output_format: "markdown", include_bounding_boxes: true, include_images: true },
  }),
});

const result = await response.json();
console.log(result.content);        // 页面投影拼接的 Markdown
console.log(result.pages[0].blocks); // 结构主数据：type / bbox / content
console.log(result.assets);         // 图片等二进制资源引用`;
    case "python":
      return `import requests

response = requests.post(
    "https://api.your-domain.com/v1/parse",
    headers={"Authorization": f"Bearer {API_KEY}", "Accept": "application/json"},
    json={
        "model": "${model}",
        "content": [
            {"type": "text", "text": "识别这份文档的全部内容，保留排版结构"},
            {"type": "image", "source": {"type": "url", "url": "https://example.com/report.png"}},
        ],
        "options": {"output_format": "markdown", "include_bounding_boxes": True, "include_images": True},
    },
)

result = response.json()
print(result["content"])
print(result["pages"][0]["blocks"])`;
  }
}

function responseSample(model: ModelId): string {
  return `{
  "id": "ocr-a27f289af006",
  "object": "parse.result",
  "schema": "unified-parse/v2",
  "model": "${model}",
  "finish_reason": "stop",
  "complete": true,
  "truncation": null,
  "pages": [{
    "index": 0, "number": 1,
    "size": { "width": 1191, "height": 1684, "unit": "px", "dpi": 200 },
    "markdown": "# 第三季度经营业绩\\n\\n报告期内……",
    "blocks": [
      { "id": "p0-b0", "type": "title", "bbox": [110, 21, 1162, 75],
        "reading_order": 0, "content": { "text": "第三季度经营业绩" } },
      { "id": "p0-b1", "type": "table", "bbox": [110, 118, 880, 380],
        "reading_order": 1, "content": { "html": "<table>…</table>" },
        "asset_ids": [] }
    ]
  }],
  "assets": [],
  "content": "# 第三季度经营业绩\\n\\n报告期内……",
  "annotation": null,
  "usage": { "prompt_tokens": 1024, "completion_tokens": 2048, "pages_processed": 1 },
  "billing": { "billable": true, "units": 1, "unit": "document" },
  "warnings": []
}`;
}

export function UnifiedApi({ className }: { className?: string }) {
  const [language, setLanguage] = useState<LanguageId>("curl");
  const [modelId, setModelId] = useState<ModelId>("paddleocr-vl");
  const [copied, setCopied] = useState(false);

  const code = snippet(language, modelId);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      toast.success("已复制请求示例");
      setTimeout(() => setCopied(false), 1600);
    } catch {
      toast.error("复制失败，请手动选择文本");
    }
  }

  return (
    <div className={cn("grid gap-4 lg:grid-cols-12", className)}>
      <div className="border border-rule-strong bg-night text-ink lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule px-3 py-2">
          <div className="flex items-center gap-1" role="tablist" aria-label="请求示例语言">
            {LANGUAGES.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={language === item.id}
                onClick={() => setLanguage(item.id)}
                className={cn(
                  "rounded-[2px] px-2 py-1 font-mono text-[11px] transition-colors",
                  language === item.id ? "bg-paper-lo text-ink" : "text-ink-3 hover:text-ink",
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
          <Button
            variant="ghost"
            size="xs"
            onClick={copy}
            className="text-ink-3 hover:bg-paper-lo hover:text-ink"
          >
            {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
            复制
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 border-b border-rule px-3 py-2.5">
          <span className="mr-1 font-mono text-[11px] text-ink-3">model</span>
          {MODELS.map((model) => (
            <button
              key={model.id}
              type="button"
              onClick={() => setModelId(model.id)}
              aria-pressed={modelId === model.id}
              className={cn(
                "rounded-[2px] border px-2 py-0.5 font-mono text-[11px] transition-colors",
                modelId === model.id
                  ? "border-seal bg-seal text-white"
                  : "border-rule-strong text-ink-3 hover:border-ink-3 hover:text-ink",
              )}
            >
              {model.id}
            </button>
          ))}
        </div>

        <pre className="overflow-x-auto px-4 py-4 font-mono text-[12.5px] leading-[1.7]">
          <code>{code}</code>
        </pre>
      </div>

      <div className="border border-rule bg-paper-hi lg:col-span-5">
        <div className="flex items-center justify-between border-b border-rule px-3 py-2">
          <span className="eyebrow">响应 · unified-parse/v2</span>
          <span className="font-mono text-[11px] text-ink-3">application/json</span>
        </div>
        <pre className="overflow-x-auto bg-paper-hi px-4 py-4 font-mono text-[11.5px] leading-[1.7] text-ink-2">
          <code>{highlightJson(responseSample(modelId))}</code>
        </pre>
      </div>
    </div>
  );
}
