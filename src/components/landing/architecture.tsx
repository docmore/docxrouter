import { ArrowRight } from "lucide-react";

import { MODELS } from "@/lib/models";
import { cn } from "@/lib/utils";

const REQUEST_FIELDS = [
  { name: "model", desc: "模型 ID，三个模型共用同一套参数" },
  { name: "file", desc: "PNG / JPEG / WebP / GIF，单张不超过 4 MB" },
  { name: "options", desc: "elements · formulas · tables 三个开关" },
  { name: "example", desc: "或直接传示例文档 slug，使用参考结构" },
];

const RESPONSE_FIELDS = [
  { name: "markdown", desc: "按阅读顺序组织的结构化正文" },
  { name: "elements[]", desc: "type · bbox · text · latex · html · data" },
  { name: "stats", desc: "元素、表格、公式、图表与字符计数" },
  { name: "usage / warnings", desc: "上游用量与降级说明" },
];

export function Architecture({ className }: { className?: string }) {
  return (
    <div className={cn("grid gap-4 lg:grid-cols-12", className)}>
      <div className="border border-rule bg-paper-hi p-5 lg:col-span-3">
        <div className="eyebrow flex items-center gap-2">
          <span className="text-seal">01</span>
          <span>请求</span>
        </div>
        <p className="mt-3 font-mono text-sm">POST /innerapi/parse</p>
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
          上游为 OpenAI 兼容视觉接口 · 55 秒超时 · 未配置密钥时回退到演示引擎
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
