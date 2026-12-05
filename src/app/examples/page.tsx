import type { Metadata } from "next";

import { ExampleGallery } from "@/components/examples/example-gallery";
import { SectionHead } from "@/components/section-head";
import { isScenarioId } from "@/lib/scenarios";

export const metadata: Metadata = {
  title: "示例库",
  description: "学术文献、研报与财报、报纸、教材、试卷、杂志、手写笔记与历史文献的合成示例文档及参考解析结果。",
};

export default async function ExamplesPage({ searchParams }: PageProps<"/examples">) {
  const params = await searchParams;
  const scenarioParam = typeof params.scenario === "string" ? params.scenario : undefined;
  const initialScenario = isScenarioId(scenarioParam) ? scenarioParam : undefined;

  return (
    <>
      <section className="border-b border-rule py-12 lg:py-16">
        <div className="shell">
          <SectionHead
            as="h1"
            index="示例库"
            eyebrow="Examples"
            title="八类场景，一套结构"
            description="下面的文档都是按真实版式合成的示例页面，用来展示 DocxRouter 的统一返回结构：正文、元素坐标、表格与公式。示例文档的解析结果为预置的参考结构，不依赖任何模型。"
          />
        </div>
      </section>

      <section className="py-10 lg:py-14">
        <div className="shell">
          <ExampleGallery initialScenario={initialScenario} />
        </div>
      </section>
    </>
  );
}
