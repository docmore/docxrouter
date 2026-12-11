import { ArrowRight } from "lucide-react";

import { MODELS } from "@/lib/models";
import { cn } from "@/lib/utils";

const REQUEST_FIELDS = [
  { name: "model", desc: "模型 ID 或别名，决定路由到哪个引擎" },
  { name: "content", desc: "一个 image / file 文档块，可附一条 text 指令" },
  { name: "options", desc: "输出格式、坐标、行级、图片与页码范围" },
  { name: "response_schema", desc: "可选：结构化提取的 JSON Schema" },
  { name: "stream", desc: "true 且 Accept: text/event-stream 时走 SSE" },
];

const RESPONSE_FIELDS = [
  { name: "content", desc: "按 output_format 拼接的页面投影" },
  { name: "pages[]", desc: "页码、尺寸、投影文本与 blocks[]" },
  { name: "blocks[]", desc: "结构主数据：type · bbox · content · asset_ids" },
  { name: "assets[]", desc: "图片等二进制资源的 uri / base64" },
  { name: "usage / billing", desc: "token、页数、字节数与计费摘要" },
];

export function Architecture({ className }: { className?: string }) {
  return (
    <div className={cn("grid gap-4 lg:grid-cols-12", className)}>
      <div className="border border-rule bg-paper-hi p-5 lg:col-span-3">
        <div className="eyebrow flex items-center gap-2">
          <span className="text-seal">01</span>
          <span>请求</span>
        </div>
        <p className="mt-3 font-mono text-sm">POST /v1/parse</p>
        <ul className="mt-4 space-y-2.5">
          {REQUEST_FIELDS.map((field) => (
            <li key={field.name} className="text-sm">
              <span className="font-mono text-xs text-ink">{field.name}</span>
              <span className="mt-0.5 block text-xs leading-relaxed text-ink-3">{field.desc}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="flex items-center justify-center lg:col-span-1" aria-hidden>
        <ArrowRight className="size-5 rotate-90 text-ink-3 lg:rotate-0" />
      </div>

      <div className="border border-rule-strong bg-night p-5 text-ink lg:col-span-4">
        <div className="eyebrow flex items-center gap-2 text-ink-3">
          <span className="text-seal">02</span>
          <span>路由</span>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-ink-2">
          按 <code className="font-mono text-xs text-ink">model</code> 分发到对应适配器，提示词与返回结构完全一致。
        </p>
        <ul className="mt-4 divide-y divide-rule border-y border-rule">
          {MODELS.map((model) => (
            <li key={model.id} className="flex items-center justify-between gap-3 py-2">
              <span className="text-sm">{model.name}</span>
              <span className="font-mono text-[10px] text-ink-3">{model.envPrefix}_*</span>
            </li>
          ))}
        </ul>
        <p className="mt-4 font-mono text-[11px] leading-relaxed text-ink-3">
          统一 parse 网关 · 默认同步预算 120 秒 · 长文档建议改用异步接口
        </p>
      </div>

      <div className="flex items-center justify-center lg:col-span-1" aria-hidden>
        <ArrowRight className="size-5 rotate-90 text-ink-3 lg:rotate-0" />
      </div>

      <div className="border border-rule bg-paper-hi p-5 lg:col-span-3">
        <div className="eyebrow flex items-center gap-2">
          <span className="text-seal">03</span>
          <span>返回</span>
        </div>
        <p className="mt-3 font-mono text-sm">UnifiedParseResult</p>
        <ul className="mt-4 space-y-2.5">
          {RESPONSE_FIELDS.map((field) => (
            <li key={field.name} className="text-sm">
              <span className="font-mono text-xs text-ink">{field.name}</span>
              <span className="mt-0.5 block text-xs leading-relaxed text-ink-3">{field.desc}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
