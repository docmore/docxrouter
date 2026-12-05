import type { DocBlock, DocTheme } from "@/lib/doc-spec";
import type { ModelId } from "@/lib/models";
import type { ScenarioId } from "@/lib/scenarios";

export interface ExampleDoc {
  slug: string;
  title: string;
  scenario: ScenarioId;
  summary: string;
  /** 1 常规 · 2 复杂 · 3 高难 */
  difficulty: 1 | 2 | 3;
  challenges: string[];
  recommended: { model: ModelId; reason: string }[];
  modelNotes: Partial<Record<ModelId, string>>;
  theme: DocTheme;
  spec: DocBlock[];
}

export const DIFFICULTY_LABEL: Record<ExampleDoc["difficulty"], string> = {
  1: "常规",
  2: "复杂",
  3: "高难",
};

export const EXAMPLES: ExampleDoc[] = [
  {
    slug: "academic-attention",
    title: "稀疏注意力在长文档版面分析中的应用",
    scenario: "academic",
    summary: "论文首页：摘要、多行公式、编号公式与三线表混排，中英文与上下标密集。",
    difficulty: 3,
    challenges: ["编号公式", "三线表", "中英混排", "上下标"],
    recommended: [
      { model: "paddleocr-vl", reason: "公式与三线表组合是其强项，元素级输出便于核对" },
      { model: "glm-ocr", reason: "公式识别基准表现突出，适合对公式精度要求高的场景" },
    ],
    modelNotes: {
      "paddleocr-vl": "公式建议核对 LaTeX 中的转义与上下标层级。",
      "minicpm-ocr": "对纯扫描页面与其他模型差异不大，拍照件更稳。",
      "glm-ocr": "多栏与段落衔接处需关注阅读顺序。",
      "deepseek-ocr": "密集版面下视觉 Token 压缩率高，长文档吞吐有优势。",
    },
    theme: "paper",
    spec: [
      { id: "a1", type: "header", text: "计 算 机 学 报　2026 年 11 月　第 49 卷　第 11 期" },
      { id: "a2", type: "title", text: "稀疏注意力在长文档版面分析中的应用" },
      { id: "a3", type: "authors", text: "林知远，周予安，陈墨白（清华大学 计算机科学与技术系）" },
      { id: "a4", type: "heading", text: "摘要" },
      {
        id: "a5",
        type: "text",
        text: "针对高分辨率文档图像中全局注意力计算开销随面积平方增长的问题，本文提出一种基于版面先验的稀疏注意力机制。该机制先以轻量检测器定位文本行、表格与公式区域，再仅在区域内部与区域之间计算注意力。实验表明，该方法在保持识别精度的同时，将视觉 Token 数量压缩至原来的 1/8。",
      },
      { id: "a6", type: "heading", text: "1　引言" },
      {
        id: "a7",
        type: "text",
        indent: true,
        text: "文档解析任务需要同时理解局部字符形态与全局版面结构。直接对整页图像做自注意力，会在空白区域与页边距上浪费大量计算。",
      },
      {
        id: "a8",
        type: "formula",
        latex: "\\mathrm{Attention}(Q,K,V)=\\mathrm{softmax}\\!\\left(\\frac{QK^{\\top}}{\\sqrt{d_k}}\\right)V",
        label: "(1)",
      },
      {
        id: "a9",
        type: "text",
        text: "其中 Q、K、V 分别表示查询、键与值矩阵，d_k 为键向量的维度。",
      },
      { id: "a10", type: "heading", text: "2　实验结果" },
      {
        id: "a11",
        type: "table",
        style: "three-line",
        caption: "表 1　不同注意力机制在文档解析基准上的对比",
        columns: ["方法", "参数量", "版面 F1", "峰值显存"],
        rows: [
          ["全量注意力", "0.9B", "91.2", "18.4 GB"],
          ["窗口注意力", "0.9B", "89.7", "9.6 GB"],
          ["本文方法", "0.9B", "92.5", "6.1 GB"],
        ],
        note: "显存为单张消费级显卡上处理 2480×3508 页面时的峰值占用。",
      },
      {
        id: "a12",
        type: "text",
        text: "结果表明，稀疏注意力在长文档上具有更优的精度—开销权衡。",
      },
      { id: "a13", type: "footer", text: "· 2147 ·" },
    ],
  },
  {
    slug: "report-quarterly",
    title: "2026 年第三季度经营业绩",
    scenario: "report",
    summary: "财报页：财务指标表、分季度柱状图、业务要点列表与脚注，数字与单位密集。",
    difficulty: 2,
    challenges: ["密集表格", "柱状图", "千分位与单位", "脚注"],
    recommended: [
      { model: "paddleocr-vl", reason: "图表与表格识别均衡，适合财报这类数字密集页面" },
      { model: "deepseek-ocr", reason: "多页密集版面下吞吐有优势" },
    ],
    modelNotes: {
      "paddleocr-vl": "图表数据可直接读成结构化表格，便于复核。",
      "minicpm-ocr": "表格结构稳定；脚注小字建议单独核对。",
      "glm-ocr": "表格与印章、票据类页面表现稳定。",
      "deepseek-ocr": "长文档多页场景下更适合批量处理。",
    },
    theme: "report",
    spec: [
      { id: "r1", type: "header", text: "星澜科技　2026 年第三季度报告" },
      { id: "r2", type: "title", text: "第三季度经营业绩" },
      {
        id: "r3",
        type: "text",
        text: "报告期内，公司实现营业收入 18.6 亿元，同比增长 21.4%；归母净利润 2.3 亿元，同比增长 9.8%。",
      },
      {
        id: "r4",
        type: "table",
        style: "grid",
        caption: "表 1　主要财务指标",
        columns: ["指标", "本报告期", "上年同期", "同比"],
        rows: [
          ["营业收入（亿元）", "18.6", "15.3", "+21.4%"],
          ["归母净利润（亿元）", "2.3", "2.1", "+9.8%"],
          ["毛利率", "41.2%", "40.5%", "+0.7pct"],
          ["研发费用（亿元）", "3.1", "2.6", "+19.2%"],
        ],
      },
      {
        id: "r5",
        type: "chart",
        kind: "bar",
        caption: "图 1　分季度营业收入",
        unit: "亿元",
        categories: ["25Q4", "26Q1", "26Q2", "26Q3"],
        series: [{ name: "营业收入", values: [16.2, 14.9, 17.1, 18.6] }],
      },
      { id: "r6", type: "heading", text: "业务进展" },
      {
        id: "r7",
        type: "list",
        items: [
          "智能文档业务收入占比提升至 46%",
          "海外市场新签合同额同比增长 63%",
          "发布新一代多模态文档理解平台",
        ],
      },
      { id: "r8", type: "text", text: "注：以上为示例公司的虚构数据，仅用于演示解析效果。" },
      { id: "r9", type: "footer", text: "第 12 页 / 共 86 页" },
    ],
  },
  {
    slug: "newspaper-bridge",
    title: "跨江大桥主线贯通",
    scenario: "newspaper",
    summary: "报纸版面：三栏密排、报头、大标题与图片说明，跨栏与栏间阅读顺序是主要难点。",
    difficulty: 3,
    challenges: ["三栏排版", "跨栏标题", "图注", "阅读顺序"],
    recommended: [
      { model: "deepseek-ocr", reason: "按语义顺序阅读版面，跨栏与分栏的衔接更自然" },
      { model: "minicpm-ocr", reason: "对折痕、倾斜的报纸拍摄件更稳" },
    ],
    modelNotes: {
      "paddleocr-vl": "元素级坐标完整，便于按栏重建阅读顺序。",
      "minicpm-ocr": "复杂采集场景下稳定性好。",
      "glm-ocr": "密排小字识别稳定，栏间顺序需复核。",
      "deepseek-ocr": "因果视觉流对跨栏标题的处理更接近人眼阅读顺序。",
    },
    theme: "news",
    spec: [
      { id: "n1", type: "header", text: "江城晚报　2026 年 12 月 4 日　星期五　第 A08 版" },
      { id: "n2", type: "title", text: "跨江大桥主线贯通　预计明年上半年通车" },
      {
        id: "n3",
        type: "columns",
        columns: [
          [
            {
              id: "n4",
              type: "text",
              indent: true,
              text: "本报讯（记者 沈知行）昨日上午，随着最后一段钢箱梁合龙，跨江大桥主线正式贯通。",
            },
            {
              id: "n5",
              type: "text",
              indent: true,
              text: "据市交通局介绍，大桥全长 3.8 公里，双向六车道，设计时速 60 公里。",
            },
          ],
          [
            { id: "n6", type: "figure", variant: "photo", caption: "图：合龙段吊装现场（本报记者 摄）" },
            {
              id: "n7",
              type: "text",
              text: "大桥通车后，两岸通勤时间将由目前的 40 分钟缩短至 12 分钟。",
            },
          ],
          [
            { id: "n8", type: "heading", text: "工程节点" },
            {
              id: "n9",
              type: "list",
              ordered: true,
              items: ["2024-03　开工", "2025-06　主塔封顶", "2026-12　主线贯通", "2027 上半年　通车"],
            },
          ],
        ],
      },
      { id: "n10", type: "footer", text: "编辑：周航　校对：李明" },
    ],
  },
  {
    slug: "textbook-pythagoras",
    title: "17.1 勾股定理",
    scenario: "textbook",
    summary: "教材页：定理叙述、公式、几何插图与例题练习，图文对应关系需要保留。",
    difficulty: 2,
    challenges: ["行内公式", "几何插图", "例题结构", "编号"],
    recommended: [
      { model: "paddleocr-vl", reason: "公式、插图与例题结构都能以元素级输出，便于还原教材版式" },
    ],
    modelNotes: {
      "paddleocr-vl": "插图与正文对应关系清晰。",
      "minicpm-ocr": "可借助 Jev 对公式与表格结果做可信判别。",
      "glm-ocr": "公式识别稳定，插图说明需注意编号。",
      "deepseek-ocr": "适合整章批量解析。",
    },
    theme: "paper",
    spec: [
      { id: "t1", type: "header", text: "第十七章　勾股定理" },
      { id: "t2", type: "title", text: "17.1　勾股定理" },
      {
        id: "t3",
        type: "text",
        text: "直角三角形两条直角边 a、b 的平方和，等于斜边 c 的平方。",
      },
      { id: "t4", type: "formula", latex: "a^{2}+b^{2}=c^{2}", label: "(17-1)" },
      {
        id: "t5",
        type: "figure",
        variant: "geometry",
        caption: "图 17.1-1　以 a、b 为边的正方形面积之和等于以 c 为边的正方形面积",
      },
      { id: "t6", type: "heading", text: "例 1" },
      { id: "t7", type: "text", text: "已知直角三角形的两条直角边分别为 3 和 4，求斜边的长。" },
      { id: "t8", type: "text", indent: true, text: "解：由勾股定理得 c² = 3² + 4² = 25，所以 c = 5。" },
      {
        id: "t9",
        type: "list",
        items: [
          "练习 1：直角边为 5、12 时，斜边是多少？",
          "练习 2：判断边长为 6、8、10 的三角形是否为直角三角形。",
        ],
      },
      { id: "t10", type: "footer", text: "第 63 页" },
    ],
  },
  {
    slug: "exam-chemistry",
    title: "2026 年高考化学模拟卷",
    scenario: "exam",
    summary: "试卷页：题干、选项、离子浓度表与带反应条件的化学方程式，上下标与符号密集。",
    difficulty: 3,
    challenges: ["化学方程式", "反应条件", "离子上下标", "选项对齐"],
    recommended: [
      { model: "glm-ocr", reason: "公式与表格基准表现突出，符号密集页面稳定" },
      { model: "minicpm-ocr", reason: "可对公式与表格结果做质量判别，适合批量阅卷场景" },
    ],
    modelNotes: {
      "paddleocr-vl": "离子符号与上下标识别稳定。",
      "minicpm-ocr": "Jev 可给出公式与表格结果的校准概率。",
      "glm-ocr": "反应条件（△、催化剂）建议逐题复核。",
      "deepseek-ocr": "整卷批量解析时吞吐更好。",
    },
    theme: "exam",
    spec: [
      { id: "e1", type: "header", text: "绝密 ★ 启用前" },
      { id: "e2", type: "title", text: "2026 年高考化学模拟卷" },
      {
        id: "e3",
        type: "text",
        text: "可能用到的相对原子质量：H 1　C 12　O 16　Na 23　Cl 35.5",
      },
      {
        id: "e4",
        type: "question",
        number: "1.",
        text: "下列关于钠及其化合物的说法正确的是",
        options: [
          "A. Na₂O₂ 中氧元素为 −2 价",
          "B. NaHCO₃ 受热易分解",
          "C. 钠着火时可用水扑灭",
          "D. NaCl 属于非电解质",
        ],
      },
      {
        id: "e5",
        type: "question",
        number: "2.",
        text: "实验室用 MnO₂ 与浓盐酸共热制取氯气，写出该反应的化学方程式：",
      },
      {
        id: "e6",
        type: "chemical",
        reactants: "MnO₂ + 4HCl(浓)",
        products: "MnCl₂ + Cl₂↑ + 2H₂O",
        above: "△",
      },
      {
        id: "e7",
        type: "question",
        number: "3.",
        text: "某溶液中含有 Na⁺、Mg²⁺、Cl⁻、SO₄²⁻，测得各离子浓度如下表，判断溶液中是否还含有 K⁺。",
      },
      {
        id: "e8",
        type: "table",
        style: "grid",
        caption: "表 1　离子浓度测定结果",
        columns: ["离子", "Na⁺", "Mg²⁺", "Cl⁻", "SO₄²⁻"],
        rows: [["c/(mol·L⁻¹)", "0.20", "0.15", "0.30", "0.10"]],
      },
      { id: "e9", type: "footer", text: "第 1 页（共 8 页）" },
    ],
  },
  {
    slug: "magazine-pollen",
    title: "一粒花粉里的十万年",
    scenario: "magazine",
    summary: "杂志跨页：引文、双栏图文混排与折线图，装饰性排版容易干扰阅读顺序。",
    difficulty: 3,
    challenges: ["图文混排", "引文块", "折线图", "装饰排版"],
    recommended: [
      { model: "paddleocr-vl", reason: "图表识别强，能把折线图读成可复核的数据表" },
      { model: "deepseek-ocr", reason: "语义阅读顺序对装饰性版式更友好" },
    ],
    modelNotes: {
      "paddleocr-vl": "折线图可输出为数据表，便于与原文比对。",
      "minicpm-ocr": "翻拍杂志的曲面与反光场景更稳。",
      "glm-ocr": "引文与正文的层级区分需复核。",
      "deepseek-ocr": "跨页阅读顺序更连贯。",
    },
    theme: "magazine",
    spec: [
      { id: "m1", type: "title", text: "一粒花粉里的十万年" },
      { id: "m2", type: "subtitle", text: "从湖底沉积物读出古气候的密码" },
      { id: "m3", type: "authors", text: "文 / 顾青　摄影 / 陆野" },
      {
        id: "m4",
        type: "columns",
        columns: [
          [
            { id: "m5", type: "quote", text: "每一层泥，都是一年。", source: "孢粉学者的田野笔记" },
            {
              id: "m6",
              type: "text",
              indent: true,
              text: "在高原东北缘的一座小湖边，研究团队取出了一根 12 米长的沉积岩芯。岩芯被一层层切开，每一厘米都对应着数百年的气候记录。",
            },
          ],
          [
            { id: "m7", type: "figure", variant: "photo", caption: "图：岩芯样本的层理清晰可见" },
            {
              id: "m8",
              type: "text",
              indent: true,
              text: "花粉外壁由孢粉素构成，耐腐蚀，能在沉积物中保存数十万年。",
            },
          ],
        ],
      },
      {
        id: "m9",
        type: "chart",
        kind: "line",
        caption: "图 2　岩芯顶部 10 万年的花粉属种丰度变化",
        unit: "%",
        categories: ["0", "2", "4", "6", "8", "10"],
        series: [
          { name: "针叶林花粉", values: [62, 48, 35, 58, 71, 66] },
          { name: "草本花粉", values: [18, 31, 44, 26, 12, 20] },
        ],
      },
      { id: "m10", type: "footer", text: "《博物》2026 年 12 月刊 · 78" },
    ],
  },
  {
    slug: "handwritten-organic",
    title: "有机化学课堂笔记",
    scenario: "handwritten",
    summary: "手写笔记：连笔手写体、反应式、手绘表格与批改印章，行线与倾斜会干扰版面分析。",
    difficulty: 3,
    challenges: ["手写体", "反应式", "手绘表格", "批改印章"],
    recommended: [
      { model: "glm-ocr", reason: "手写体与印章场景表现稳定" },
      { model: "minicpm-ocr", reason: "对倾斜、弯曲的拍摄笔记更稳" },
    ],
    modelNotes: {
      "paddleocr-vl": "手写体可用，建议对反应式做人工复核。",
      "minicpm-ocr": "翻拍笔记的倾斜与弯曲场景更稳。",
      "glm-ocr": "手写体与红章是官方强调的强项。",
      "deepseek-ocr": "手写连笔处建议降低压缩比以保留细节。",
    },
    theme: "notebook",
    spec: [
      { id: "h1", type: "header", text: "11 月 18 日　星期三　有机化学" },
      { id: "h2", type: "handwriting", text: "今天讲醇的氧化：伯醇 → 醛 → 羧酸" },
      {
        id: "h3",
        type: "chemical",
        reactants: "2CH₃CH₂OH + O₂",
        products: "2CH₃CHO + 2H₂O",
        above: "Cu",
        below: "△",
      },
      {
        id: "h4",
        type: "handwriting",
        text: "伯醇氧化到醛就要停：PCC 是温和氧化剂，不加水。",
      },
      {
        id: "h5",
        type: "formula",
        latex: "\\mathrm{R{-}CH_2OH \\xrightarrow[\\text{PCC}]{} R{-}CHO}",
      },
      { id: "h6", type: "handwriting", text: "叔醇：不反应（没有 α-H）" },
      {
        id: "h7",
        type: "table",
        style: "borderless",
        caption: "常见氧化剂对比",
        columns: ["氧化剂", "伯醇产物", "仲醇产物"],
        rows: [
          ["PCC", "醛", "酮"],
          ["KMnO₄", "羧酸", "酮"],
          ["O₂ / Cu", "醛", "酮"],
        ],
      },
      { id: "h8", type: "handwriting", text: "作业：P137 第 3、5 题" },
      { id: "h9", type: "stamp", text: "已订正" },
    ],
  },
  {
    slug: "historical-deed",
    title: "光绪年间杜卖田契",
    scenario: "historical",
    summary: "历史文献：竖排繁体、异体字、官印与骑缝章，纸张泛黄且墨色不均。",
    difficulty: 3,
    challenges: ["竖排文字", "繁体与异体字", "官印", "纸张老化"],
    recommended: [
      { model: "paddleocr-vl", reason: "古籍与生僻字识别在 1.6 版本大幅提升" },
      { model: "glm-ocr", reason: "竖排文字与印章是官方强调的强项" },
    ],
    modelNotes: {
      "paddleocr-vl": "古籍、生僻字与印章识别在 1.6 版本显著增强。",
      "minicpm-ocr": "泛黄纸张建议先做去背景处理。",
      "glm-ocr": "竖排与印章场景稳定，异体字建议人工校勘。",
      "deepseek-ocr": "竖排阅读顺序需重点复核。",
    },
    theme: "aged",
    spec: [
      {
        id: "d1",
        type: "vertical-text",
        text: "立杜卖田契人王德顺，今因正用，情愿将祖遗民田一段，坐落李家湾，计田三亩二分。",
      },
      {
        id: "d2",
        type: "vertical-text",
        text: "凭中人说合，卖与赵姓名下为业。三面议定时值价银肆拾捌两整，其银当日一并收足。",
      },
      { id: "d3", type: "vertical-text", text: "恐口无凭，立杜卖田契存照。" },
      { id: "d4", type: "vertical-text", text: "光绪二十六年冬月　立契人 王德顺（押）" },
      { id: "d5", type: "stamp", text: "江宁县印" },
      { id: "d6", type: "stamp", text: "契税" },
    ],
  },
];

export const EXAMPLE_MAP = Object.fromEntries(EXAMPLES.map((example) => [example.slug, example])) as Record<
  string,
  ExampleDoc
>;

export function isExampleSlug(value: unknown): value is string {
  return typeof value === "string" && value in EXAMPLE_MAP;
}

export function getExample(slug: string): ExampleDoc | undefined {
  return EXAMPLE_MAP[slug];
}

export function examplesByScenario(scenario: ScenarioId): ExampleDoc[] {
  return EXAMPLES.filter((example) => example.scenario === scenario);
}
