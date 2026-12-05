/** 平台覆盖的文档场景 */
export const SCENARIOS = [
  {
    id: "academic",
    label: "学术文献",
    blurb: "论文、预印本、技术报告",
    elements: ["数学公式", "三线表", "多栏排版"],
  },
  {
    id: "report",
    label: "研报与财报",
    blurb: "上市公司财报、行业研究报告",
    elements: ["密集表格", "统计图表", "脚注"],
  },
  {
    id: "newspaper",
    label: "报纸",
    blurb: "多栏密排、标题层级复杂",
    elements: ["多栏", "图注", "报头"],
  },
  {
    id: "textbook",
    label: "教材",
    blurb: "课本、习题册、参考书",
    elements: ["公式", "插图", "例题"],
  },
  {
    id: "exam",
    label: "试卷",
    blurb: "高考、考研、竞赛试卷",
    elements: ["题干", "选项", "化学式"],
  },
  {
    id: "magazine",
    label: "杂志",
    blurb: "彩色排版、图文混排",
    elements: ["图文混排", "引文", "图表"],
  },
  {
    id: "handwritten",
    label: "手写笔记",
    blurb: "课堂笔记、实验记录",
    elements: ["手写体", "涂改", "草图"],
  },
  {
    id: "historical",
    label: "历史文献",
    blurb: "古籍、档案、契约",
    elements: ["竖排", "印章", "生僻字"],
  },
] as const;

export type ScenarioId = (typeof SCENARIOS)[number]["id"];

export const SCENARIO_MAP = Object.fromEntries(SCENARIOS.map((s) => [s.id, s])) as Record<
  ScenarioId,
  (typeof SCENARIOS)[number]
>;

export function isScenarioId(value: unknown): value is ScenarioId {
  return typeof value === "string" && value in SCENARIO_MAP;
}
