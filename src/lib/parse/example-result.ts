import { docSpecToElements, docSpecToMarkdown } from "@/lib/doc-spec";
import type { ExampleDoc } from "@/lib/examples";
import { MODEL_MAP, type ModelId } from "@/lib/models";
import { computeStats, type ParseOptions, type UnifiedParseResult } from "@/lib/parse/types";

/**
 * 示例文档的参考解析结果。
 * 示例文档由版式描述渲染而成，因此「解析结果」就是这份描述本身——
 * 不依赖任何模型，也不会随模型变化。
 */
export function buildExampleResult(
  example: ExampleDoc,
  model: ModelId,
  options: ParseOptions,
): Omit<UnifiedParseResult, "requestId" | "createdAt" | "durationMs"> {
  const markdown = docSpecToMarkdown(example.spec, options);
  const elements = docSpecToElements(example.spec, options);

  return {
    model,
    modelName: MODEL_MAP[model].name,
    mode: "demo",
    source: "example",
    exampleSlug: example.slug,
    document: {
      filename: `${example.slug}.html`,
      mimeType: "text/html",
      page: 1,
      pages: 1,
    },
    markdown,
    elements,
    stats: computeStats(elements, markdown),
    warnings: [
      "示例文档返回预置的参考结构，元素坐标在浏览器端按版式实测回填。",
      "配置模型上游密钥后，可上传真实图片对比各模型的差异。",
    ],
  };
}
