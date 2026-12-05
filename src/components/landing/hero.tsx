"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { DocSpecRenderer } from "@/components/doc/doc-spec-renderer";
import { MarkdownView } from "@/components/markdown-view";
import { Button } from "@/components/ui/button";
import { docSpecToElements, docSpecToMarkdown } from "@/lib/doc-spec";
import { EXAMPLES } from "@/lib/examples";
import { MODEL_MAP, MODELS, type ModelId } from "@/lib/models";
import { cn } from "@/lib/utils";

const HERO_EXAMPLE = EXAMPLES[0];

function HeroConsole() {
  const [modelId, setModelId] = useState<ModelId>("paddleocr-vl");
  const model = MODEL_MAP[modelId];
  const markdown = useMemo(() => docSpecToMarkdown(HERO_EXAMPLE.spec), []);
  const elementCount = useMemo(() => docSpecToElements(HERO_EXAMPLE.spec).length, []);

  return (
    <div className="frame-corners border border-rule-strong bg-paper-hi">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule px-3 py-2 font-mono text-[11px]">
        <span className="flex items-center gap-2">
          <span className="bg-seal px-1.5 py-0.5 text-[10px] font-medium text-white">POST</span>
          <span className="text-ink">/api/parse</span>
        </span>
        <span className="text-ink-3">
          model=<span className="text-ink">{modelId}</span>
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5 border-b border-rule px-3 py-2.5" role="group" aria-label="切换模型">
        {MODELS.map((item) => {
          const active = item.id === modelId;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setModelId(item.id)}
              aria-pressed={active}
              className={cn(
                "rounded-[2px] border px-2 py-1 text-xs transition-colors",
                active
                  ? "border-seal bg-seal text-white"
                  : "border-rule text-ink-2 hover:border-rule-strong hover:text-ink",
              )}
            >
              {item.name}
            </button>
          );
        })}
      </div>

      <div className="grid sm:grid-cols-12">
        <div className="relative overflow-hidden border-b border-rule bg-paper-lo/55 p-4 sm:col-span-6 sm:border-r sm:border-b-0">
          <div className="scan-beam" />
          <DocSpecRenderer blocks={HERO_EXAMPLE.spec} theme={HERO_EXAMPLE.theme} />
        </div>

        <div className="flex flex-col p-4 sm:col-span-6">
          <div className="flex items-center justify-between gap-2 pb-2">
            <span className="eyebrow">统一返回 · markdown</span>
            <span className="font-mono text-[10px] text-ink-3">
              {model.size.total} · v{model.version}
            </span>
          </div>
          <div className="relative max-h-[360px] overflow-hidden">
            <MarkdownView>{markdown}</MarkdownView>
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-paper-hi to-transparent" />
          </div>
          <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 border-t border-rule pt-2 font-mono text-[10px] text-ink-3">
            <span>elements {elementCount}</span>
            <span>tables 1</span>
            <span>formulas 1</span>
            <span className="text-ink">返回结构不随模型变化</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function Hero() {
  return (
    <section className="relative overflow-hidden border-b border-rule">
      <div
        aria-hidden
        className="blueprint pointer-events-none absolute inset-0 opacity-55 [mask-image:linear-gradient(to_bottom,black,transparent_88%)]"
      />
      <div className="shell relative grid gap-10 py-14 lg:grid-cols-12 lg:gap-10 lg:py-20">
        <div className="flex flex-col justify-center lg:col-span-5">
          <div className="eyebrow flex items-center gap-2.5">
            <span className="text-seal">DocxRouter</span>
            <span aria-hidden className="h-px w-6 bg-rule-strong" />
            <span>文档图像智能解析</span>
          </div>
          <h1 className="display-xl mt-5">
            一次接入，
            <br />
            按需切换。
          </h1>
          <p className="mt-6 max-w-xl text-base leading-relaxed text-ink-2 sm:text-lg">
            把 PaddleOCR-VL、MiniCPM-OCR、GLM-OCR、DeepSeek-OCR 收敛到同一个 parse
            接口：同一份请求体、同一套返回结构。切换模型只改一个字段，对比结果只需一次调用。
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Button render={<Link href="/parse" />} size="lg" className="h-11 px-5 text-sm" nativeButton={false}>
              进入解析台
              <ArrowRight className="size-4" />
            </Button>
            <Button
              render={<Link href="/models" />}
              variant="outline"
              size="lg"
              className="h-11 px-5 text-sm"
              nativeButton={false}
            >
              浏览模型广场
            </Button>
          </div>
          <dl className="mt-10 grid grid-cols-3 gap-4 border-t border-rule pt-6">
            <div>
              <dt className="eyebrow">已接入模型</dt>
              <dd className="mt-1 font-serif text-2xl font-black sm:text-3xl">4</dd>
            </div>
            <div>
              <dt className="eyebrow">覆盖场景</dt>
              <dd className="mt-1 font-serif text-2xl font-black sm:text-3xl">8 类</dd>
            </div>
            <div>
              <dt className="eyebrow">统一接口</dt>
              <dd className="mt-1 font-mono text-base font-medium sm:text-lg">/api/parse</dd>
            </div>
          </dl>
        </div>

        <div className="lg:col-span-7">
          <HeroConsole />
        </div>
      </div>
    </section>
  );
}
