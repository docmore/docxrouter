import { ArrowDown } from "lucide-react";

import { DocSpecRenderer } from "@/components/doc/doc-spec-renderer";
import { LatexView } from "@/components/latex-view";
import { chartToTable, tableToHtml, type DocBlock } from "@/lib/doc-spec";

interface Showcase {
  id: string;
  title: string;
  note: string;
  blocks: DocBlock[];
  output: React.ReactNode;
}

const SHOWCASES: Showcase[] = [
  {
    id: "table",
    title: "复杂表格",
    note: "表头、单位与合并语义保留为结构化表格，可直接入库",
    blocks: [
      {
        id: "s-table",
        type: "table",
        style: "three-line",
        caption: "表 2　分季度经营指标",
        columns: ["季度", "收入（亿元）", "同比", "毛利率"],
        rows: [
          ["26Q1", "14.9", "+12.1%", "40.8%"],
          ["26Q2", "17.1", "+18.6%", "41.0%"],
          ["26Q3", "18.6", "+21.4%", "41.2%"],
        ],
      },
    ],
    output: (
      <div
        className="md"
        dangerouslySetInnerHTML={{
          __html: tableToHtml(
            ["季度", "收入（亿元）", "同比", "毛利率"],
            [
              ["26Q1", "14.9", "+12.1%", "40.8%"],
              ["26Q2", "17.1", "+18.6%", "41.0%"],
              ["26Q3", "18.6", "+21.4%", "41.2%"],
            ],
          ),
        }}
      />
    ),
  },
  {
    id: "formula",
    title: "数学公式",
    note: "多行、分式与积分号转为 LaTeX，可在任意编辑器中复现",
    blocks: [
      {
        id: "s-formula",
        type: "formula",
        latex: "\\int_{0}^{\\infty} e^{-x^{2}}\\,\\mathrm{d}x=\\frac{\\sqrt{\\pi}}{2}",
        label: "(3)",
      },
    ],
    output: (
      <div className="md">
        <LatexView latex="\int_{0}^{\infty} e^{-x^{2}}\,\mathrm{d}x=\frac{\sqrt{\pi}}{2}" />
        <pre className="mt-2">
          <code>{`$$\n\\int_{0}^{\\infty} e^{-x^{2}}\\,\\mathrm{d}x=\\frac{\\sqrt{\\pi}}{2}\n$$`}</code>
        </pre>
      </div>
    ),
  },
  {
    id: "chemical",
    title: "化学方程式",
    note: "反应条件、气体与沉淀符号不丢失，上下标层级保持原样",
    blocks: [
      {
        id: "s-chemical",
        type: "chemical",
        reactants: "2KMnO₄",
        products: "K₂MnO₄ + MnO₂ + O₂↑",
        above: "△",
      },
    ],
    output: (
      <div className="md">
        <p className="font-mono text-sm">2KMnO₄ —(△)→ K₂MnO₄ + MnO₂ + O₂↑</p>
        <p className="text-xs text-ink-3">
          条件 <code>△</code> 与 <code>↑</code> 保留在同一条记录中，便于按反应式检索。
        </p>
      </div>
    ),
  },
  {
    id: "chart",
    title: "图表",
    note: "柱状图与折线图读成数据表，数字可被复核、被引用",
    blocks: [
      {
        id: "s-chart",
        type: "chart",
        kind: "bar",
        caption: "图 3　分季度营业收入",
        unit: "亿元",
        categories: ["26Q1", "26Q2", "26Q3"],
        series: [{ name: "营业收入", values: [14.9, 17.1, 18.6] }],
      },
    ],
    output: (() => {
      const table = chartToTable({
        id: "s-chart-out",
        type: "chart",
        kind: "bar",
        caption: "图 3　分季度营业收入",
        unit: "亿元",
        categories: ["26Q1", "26Q2", "26Q3"],
        series: [{ name: "营业收入", values: [14.9, 17.1, 18.6] }],
      });
      return (
        <div className="md" dangerouslySetInnerHTML={{ __html: tableToHtml(table.columns, table.rows) }} />
      );
    })(),
  },
];

export function HardElements() {
  return (
    <div className="grid gap-px bg-rule md:grid-cols-2">
      {SHOWCASES.map((showcase) => (
        <article key={showcase.id} className="flex flex-col bg-paper p-5 sm:p-7">
          <header className="flex items-baseline justify-between gap-4">
            <h3 className="display-sm">{showcase.title}</h3>
            <span className="eyebrow">原文 → 结构</span>
          </header>
          <p className="mt-2 text-sm leading-relaxed text-ink-2">{showcase.note}</p>

          <div className="mt-5 bg-paper-lo/60 p-4">
            <DocSpecRenderer blocks={showcase.blocks} theme="paper" compact />
          </div>

          <div className="my-3 flex items-center gap-2 font-mono text-[11px] text-ink-3">
            <ArrowDown className="size-3.5 text-seal" />
            <span>parse</span>
            <span aria-hidden className="h-px flex-1 bg-rule" />
          </div>

          <div className="border border-rule bg-paper-hi p-4">{showcase.output}</div>
        </article>
      ))}
    </div>
  );
}
