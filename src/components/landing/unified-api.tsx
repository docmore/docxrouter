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
      return `curl -X POST https://your-app.vercel.app/innerapi/parse \\
  -F "model=${model}" \\
  -F "file=@report-page-01.png" \\
  -F 'options={"elements":true,"formulas":true,"tables":true}'`;
    case "ts":
      return `const form = new FormData();
form.append("model", "${model}");
form.append("file", file);
form.append("options", JSON.stringify({ elements: true, formulas: true, tables: true }));

const response = await fetch("/innerapi/parse", { method: "POST", body: form });
const result = await response.json();

console.log(result.markdown);   // 结构化正文
console.log(result.elements);   // 元素级坐标与内容`;
    case "python":
      return `import requests

with open("report-page-01.png", "rb") as file:
    response = requests.post(
        "https://your-app.vercel.app/innerapi/parse",
        data={
            "model": "${model}",
            "options": '{"elements":true,"formulas":true,"tables":true}',
        },
        files={"file": file},
    )

result = response.json()
print(result["markdown"])`;
  }
}

function responseSample(model: ModelId): string {
  return `{
  "model": "${model}",
  "mode": "live",
  "durationMs": 1820,
  "document": { "filename": "report-page-01.png", "width": 2480, "height": 3508, "page": 1, "pages": 1 },
  "markdown": "# 第三季度经营业绩\\n\\n报告期内……",
  "elements": [
    { "id": "el-1", "type": "title", "order": 1, "bbox": [0.09, 0.06, 0.82, 0.05], "text": "第三季度经营业绩" },
    { "id": "el-2", "type": "table", "order": 2, "bbox": [0.09, 0.18, 0.82, 0.24], "html": "<table>…</table>" },
    { "id": "el-3", "type": "formula", "order": 3, "bbox": [0.20, 0.50, 0.60, 0.08], "latex": "a^{2}+b^{2}=c^{2}" }
  ],
  "stats": { "elements": 9, "tables": 1, "formulas": 1, "figures": 1, "characters": 412 },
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
          <span className="eyebrow">响应 · 统一结构</span>
          <span className="font-mono text-[11px] text-ink-3">application/json</span>
        </div>
        <pre className="overflow-x-auto bg-paper-hi px-4 py-4 font-mono text-[11.5px] leading-[1.7] text-ink-2">
          <code>{highlightJson(responseSample(modelId))}</code>
        </pre>
      </div>
    </div>
  );
}
