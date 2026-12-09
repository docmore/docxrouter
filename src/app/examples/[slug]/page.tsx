import { ArrowLeft, ArrowUpRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ExampleViewer } from "@/components/examples/example-viewer";
import { Button } from "@/components/ui/button";
import { docSpecToElements, docSpecToMarkdown } from "@/lib/doc-spec";
import { DIFFICULTY_LABEL, EXAMPLES, getExample } from "@/lib/examples";
import { MODEL_MAP, MODELS } from "@/lib/models";
import { SCENARIO_MAP } from "@/lib/scenarios";
import { cn } from "@/lib/utils";

export function generateStaticParams() {
  return EXAMPLES.map((example) => ({ slug: example.slug }));
}

export async function generateMetadata({ params }: PageProps<"/examples/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const example = getExample(slug);
  if (!example) return { title: "示例不存在" };
  return {
    title: example.title,
    description: example.summary,
  };
}

export default async function ExampleDetailPage({ params }: PageProps<"/examples/[slug]">) {
  const { slug } = await params;
  const example = getExample(slug);
  if (!example) notFound();

  const elements = docSpecToElements(example.spec);
  const markdown = docSpecToMarkdown(example.spec);
  const scenario = SCENARIO_MAP[example.scenario];
  const recommendedIds = example.recommended.map((item) => item.model);

  return (
    <>
      <section className="border-b border-rule py-10 lg:py-12">
        <div className="shell">
          <Link
            href="/examples"
            className="inline-flex items-center gap-1.5 font-mono text-[11px] text-ink-3 hover:text-seal-hi"
          >
            <ArrowLeft className="size-3.5" />
            返回示例库
          </Link>

          <div className="mt-6 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <div className="eyebrow flex flex-wrap items-center gap-2">
                <span className="text-seal">{scenario.label}</span>
                <span aria-hidden className="h-px w-6 bg-rule-strong" />
                <span>难度 · {DIFFICULTY_LABEL[example.difficulty]}</span>
              </div>
              <h1 className="display-lg mt-4 text-balance">{example.title}</h1>
              <p className="mt-4 text-base leading-relaxed text-ink-2 sm:text-lg">{example.summary}</p>
              <ul className="mt-5 flex flex-wrap gap-1.5">
                {example.challenges.map((challenge) => (
                  <li key={challenge} className="border border-rule px-2 py-0.5 font-mono text-[11px] text-ink-2">
                    {challenge}
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-wrap gap-3">
              <Button
                render={<Link href={`/parse?example=${example.slug}`} />}
                size="lg"
                className="h-11 px-5 text-sm"
                nativeButton={false}
              >
                在解析台打开
                <ArrowUpRight className="size-4" />
              </Button>
              <Button
                render={<Link href={`/parse?example=${example.slug}&model=minicpm-ocr`} />}
                variant="outline"
                size="lg"
                className="h-11 px-5 text-sm"
                nativeButton={false}
              >
                换个模型再解析
              </Button>
            </div>
          </div>
        </div>
      </section>

      <section className="border-b border-rule py-10 lg:py-14">
        <div className="shell">
          <ExampleViewer example={example} elements={elements} markdown={markdown} />
        </div>
      </section>

      <section className="py-12 lg:py-16">
        <div className="shell">
          <h2 className="eyebrow">模型建议</h2>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-2">
            以下为依据各模型公开资料给出的定性建议，用于缩小试用范围；同一份文档在不同模型上的实际差异，请在解析台实测。
          </p>

          <div className="mt-6 grid gap-px bg-rule sm:grid-cols-2 lg:grid-cols-3">
            {MODELS.map((model) => {
              const recommended = recommendedIds.includes(model.id);
              const reason = example.recommended.find((item) => item.model === model.id)?.reason;
              return (
                <article key={model.id} className="flex flex-col bg-paper p-5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="display-sm">{model.name}</h3>
                    {recommended ? (
                      <span className="border border-seal/40 bg-seal-soft px-1.5 py-0.5 font-mono text-[10px] text-seal-hi">
                        推荐
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-3 flex-1 text-sm leading-relaxed text-ink-2">
                    {reason ?? example.modelNotes[model.id] ?? "可作为对照基线。"}
                  </p>
                  {reason && example.modelNotes[model.id] ? (
                    <p className="mt-3 border-t border-rule pt-3 text-xs leading-relaxed text-ink-3">
                      {example.modelNotes[model.id]}
                    </p>
                  ) : null}
                  <Link
                    href={`/parse?example=${example.slug}&model=${model.id}`}
                    className={cn("mt-4 font-mono text-[11px] text-seal-hi hover:underline")}
                  >
                    用 {MODEL_MAP[model.id].name} 解析 →
                  </Link>
                </article>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}
