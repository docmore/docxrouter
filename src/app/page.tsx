import { ArrowRight } from "lucide-react";
import Link from "next/link";

import { CapabilityMatrix } from "@/components/capability-matrix";
import { Architecture } from "@/components/landing/architecture";
import { HardElements } from "@/components/landing/hard-elements";
import { Hero } from "@/components/landing/hero";
import { ScenarioGrid } from "@/components/landing/scenario-grid";
import { UnifiedApi } from "@/components/landing/unified-api";
import { SectionHead } from "@/components/section-head";
import { Button } from "@/components/ui/button";
import { MODELS } from "@/lib/models";

export default function HomePage() {
  return (
    <>
      <Hero />

      <section className="border-b border-rule py-16 lg:py-24">
        <div className="shell">
          <SectionHead
            index="§ 01"
            eyebrow="统一接口"
            title="三个模型，一份请求体"
            description="不必为每个模型维护一套 SDK、一套提示词、一套返回结构。接入一次，剩下的只是换一个 model 字段。"
          />
          <UnifiedApi className="mt-10" />
        </div>
      </section>

      <section className="border-b border-rule py-16 lg:py-24">
        <div className="shell">
          <SectionHead
            index="§ 02"
            eyebrow="模型矩阵"
            title="按需选择，不必重新接入"
            description="三个模型各有侧重：有的在公式与三线表上更稳，有的擅长手写与印章，有的适合密集多页版面。"
          />

          <div className="mt-10 grid gap-px bg-rule sm:grid-cols-2 lg:grid-cols-3">
            {MODELS.map((model) => (
              <Link
                key={model.id}
                href={`/models#${model.id}`}
                className="group flex flex-col bg-paper p-5 transition-colors hover:bg-paper-hi"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="display-sm">{model.name}</h3>
                  <span className="font-mono text-[11px] text-ink-3">v{model.version}</span>
                </div>
                <p className="mt-1 font-mono text-[11px] text-ink-3">{model.vendor}</p>
                <p className="mt-4 flex-1 text-sm leading-relaxed text-ink-2">{model.summary}</p>
                <dl className="mt-5 grid grid-cols-2 gap-3 border-t border-rule pt-3">
                  <div>
                    <dt className="eyebrow">模型大小</dt>
                    <dd className="mt-0.5 font-mono text-sm">{model.size.total}</dd>
                  </div>
                  <div>
                    <dt className="eyebrow">识别语言</dt>
                    <dd className="mt-0.5 font-mono text-sm">{model.languages.summary}</dd>
                  </div>
                </dl>
                <span className="mt-4 font-mono text-[11px] text-seal-hi group-hover:underline">
                  查看能力详情 →
                </span>
              </Link>
            ))}
          </div>

          <CapabilityMatrix className="mt-12" />
        </div>
      </section>

      <section className="border-b border-rule py-16 lg:py-24">
        <div className="shell">
          <SectionHead
            index="§ 03"
            eyebrow="高难度元素"
            title="表格、公式、化学式与图表"
            description="这些元素决定了文档能不能被真正「读懂」。DocxRouter 把它们统一成可检索、可复用的结构，而不是一段无法编辑的文字。"
          />
          <HardElements />
        </div>
      </section>

      <section className="border-b border-rule py-16 lg:py-24">
        <div className="shell">
          <SectionHead
            index="§ 04"
            eyebrow="场景覆盖"
            title="从学术论文到历史档案"
            description="版式杂乱的扫描件与照片，都会被还原成同一套结构化内容。点击任一场景，查看对应的示例文档与参考解析结果。"
          />
          <ScenarioGrid />
        </div>
      </section>

      <section className="border-b border-rule py-16 lg:py-24">
        <div className="shell">
          <SectionHead
            index="§ 05"
            eyebrow="路由架构"
            title="请求进，结构出"
            description="路由层负责参数校验、模型分发、超时控制与降级；模型之间的差异被限制在一个适配器文件里。"
          />
          <Architecture className="mt-10" />
        </div>
      </section>

      <section className="py-16 lg:py-24">
        <div className="shell">
          <div className="frame-corners border border-rule-strong bg-paper-hi px-6 py-12 text-center sm:px-12 lg:py-16">
            <p className="eyebrow">开始使用</p>
            <h2 className="display-lg mx-auto mt-4 max-w-3xl text-balance">
              把扫描件还原为可检索、可复用的结构化内容
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-ink-2">
              解析台内置 8 类场景的合成示例文档，无需密钥即可体验完整流程；配置模型上游后，同一接口即可返回真实解析结果。
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Button render={<Link href="/parse" />} size="lg" className="h-11 px-5 text-sm" nativeButton={false}>
                进入解析台
                <ArrowRight className="size-4" />
              </Button>
              <Button
                render={<Link href="/examples" />}
                variant="outline"
                size="lg"
                className="h-11 px-5 text-sm"
                nativeButton={false}
              >
                浏览示例库
              </Button>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
