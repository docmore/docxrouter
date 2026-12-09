import type { Metadata } from "next";

import { ParseWorkbench } from "@/components/parse/parse-workbench";
import { ParsePrototype } from "@/components/parse/prototype/parse-prototype";
import { SectionHead } from "@/components/section-head";
import { getExample, isExampleSlug } from "@/lib/examples";
import { isModelId } from "@/lib/models";
import { getLiveModelIds, getParseMode } from "@/lib/parse/config";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "文档解析",
  description: "上传文档图像，按需选择 PaddleOCR-VL、MiniCPM-OCR、GLM-OCR，查看结构化正文、元素坐标、表格与公式。",
};

export default async function ParsePage({ searchParams }: PageProps<"/parse">) {
  const params = await searchParams;
  const modelParam = typeof params.model === "string" ? params.model : undefined;
  const exampleParam = typeof params.example === "string" ? params.example : undefined;
  const classic = params.classic === "1";

  const initialModel = isModelId(modelParam) ? modelParam : "paddleocr-vl";
  const initialExample = isExampleSlug(exampleParam) ? getExample(exampleParam) : undefined;
  const liveIds = getParseMode() === "demo" ? [] : getLiveModelIds();

  if (!classic) {
    return <ParsePrototype initialModel={initialModel} initialExample={initialExample} liveIds={liveIds} />;
  }

  return (
    <>
      <section className="border-b border-rule py-10 lg:py-12">
        <div className="shell">
          <SectionHead
            as="h1"
            index="文档解析"
            eyebrow="Parse Workbench"
            title="上传一张图，选一个模型"
            description="同一份文档可以分别交给多个模型解析，再并排比较结构化正文、元素坐标、表格与公式。"
          />
        </div>
      </section>

      <ParseWorkbench initialModel={initialModel} initialExample={initialExample} liveIds={liveIds} />
    </>
  );
}
