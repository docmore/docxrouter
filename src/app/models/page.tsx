import type { Metadata } from "next";

import { CapabilityMatrix } from "@/components/capability-matrix";
import { ModelPlaza } from "@/components/models/model-plaza";
import { SectionHead } from "@/components/section-head";
import { getLiveModelIds, getParseMode } from "@/lib/parse/config";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "模型广场",
  description: "PaddleOCR-VL、MiniCPM-OCR、GLM-OCR、DeepSeek-OCR 的能力覆盖、适合场景与并排对比。",
};

export default function ModelsPage() {
  const liveIds = getParseMode() === "demo" ? [] : getLiveModelIds();

  return (
    <>
      <section className="border-b border-rule py-12 lg:py-16">
        <div className="shell">
          <SectionHead
            as="h1"
            index="模型广场"
            eyebrow="Model Plaza"
            title="按场景挑模型，一次接入全部可用"
            description="每个模型都接在同一个 parse 接口后面。按场景或能力筛选，选中 2–3 个即可并排对比；拿不准时，直接到解析台用同一份文档实测。"
          />
        </div>
      </section>

      <section className="border-b border-rule py-10 lg:py-14">
        <div className="shell">
          <ModelPlaza liveIds={liveIds} />
        </div>
      </section>

      <section className="py-12 lg:py-16">
        <div className="shell">
          <SectionHead
            index="§ 矩阵"
            eyebrow="能力覆盖"
            title="四个模型的能力对照"
            description="同一套能力维度，方便横向比较。标注为定性归纳，落到具体文档上仍以实测为准。"
          />
          <CapabilityMatrix className="mt-8" />
        </div>
      </section>
    </>
  );
}
