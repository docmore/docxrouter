import type { ScenarioId } from "@/lib/scenarios";

/** 能力等级：2 官方明确且为强项 · 1 支持但未单列指标 · 0 未公开或未覆盖 */
export type CapabilityLevel = 0 | 1 | 2;

/** 识别能力：模型对文档元素的解析能力 */
export const CAPABILITIES = [
  { id: "layout", label: "版面检测", hint: "区域定位、阅读顺序、元素切分" },
  { id: "text", label: "文本识别", hint: "正文、标题、段落与多语种文字" },
  { id: "table", label: "表格识别", hint: "跨行跨列、无线表、合并单元格" },
  { id: "formula", label: "公式识别", hint: "行内与多行公式，输出 LaTeX" },
  { id: "chart", label: "图表解析", hint: "柱状、折线、饼图等数据读取" },
  { id: "handwriting", label: "手写体识别", hint: "笔记、批注、签名" },
  { id: "chemical", label: "化学公式识别", hint: "反应式、上下标、气体与沉淀符号" },
  { id: "checkbox", label: "复选框识别", hint: "勾选状态与表单控件" },
] as const;

export type CapabilityId = (typeof CAPABILITIES)[number]["id"];

/** 场景特性：与具体元素无关的附加表现 */
export const TRAITS = [
  { id: "vertical", label: "竖排文字", hint: "古籍、档案、竖排排版" },
  { id: "stamp", label: "印章与票据", hint: "红章、发票、证件" },
  { id: "distorted", label: "拍照畸变", hint: "弯曲、倾斜、翻拍、光照不均" },
  { id: "verifiable", label: "结果可判别", hint: "对解析结果给出质量判别" },
] as const;

export type TraitId = (typeof TRAITS)[number]["id"];

export interface ModelLink {
  label: string;
  href: string;
}

export interface LanguageGroup {
  name: string;
  items: string[];
}

export interface LanguageSupport {
  /** 官方公布或文档可核实的语言数量；未公布时为 null */
  count: number | null;
  /** 一句话口径，用于卡片与表格 */
  summary: string;
  /** 语系分组明细；官方未公布清单时为空数组 */
  groups: LanguageGroup[];
  note?: string;
}

export interface SizePart {
  name: string;
  params: string;
}

export interface ModelSize {
  /** 参数量口径，如 0.9B */
  total: string;
  /** 组成明细 */
  parts: SizePart[];
  note?: string;
}

export interface ModelFields {
  name: string;
  vendor: string;
  /** 平台当前接入的版本 */
  version: string;
  /** 该版本发布时间 */
  releasedAt: string;
  license: string;
  architecture: string;
  summary: string;
  highlights: string[];
  bestFor: ScenarioId[];
  size: ModelSize;
  languages: LanguageSupport;
  capabilities: Record<CapabilityId, CapabilityLevel>;
  /** 能力标注依据，缺省表示官方资料未声明 */
  capabilityNotes: Partial<Record<CapabilityId, string>>;
  traits: Record<TraitId, CapabilityLevel>;
  runtimes: string[];
  links: ModelLink[];
  /** 未显式配置 DOCXROUTER_*_MODEL 时使用的上游模型名 */
  defaultUpstreamModel: string;
}

/**
 * 模型注册表：新增模型只需在此追加一条，键即模型 id。
 * 环境变量前缀由 id 自动派生（DOCXROUTER_<ID 大写下划线>），
 * 模型广场、解析台、示例库、能力矩阵与 /api/models 都会自动跟随。
 */
const MODEL_DEFINITIONS = {
  "paddleocr-vl": {
    name: "PaddleOCR-VL",
    vendor: "百度 · PaddleOCR",
    version: "1.6",
    releasedAt: "2026-05",
    license: "开源（以官方仓库为准）",
    architecture: "NaViT 风格动态分辨率视觉编码器 + ERNIE-4.5-0.3B；管线为 PP-DocLayoutV3 版面分析 + VLM 区域识别",
    summary:
      "以 0.9B 的超紧凑规模覆盖文本、公式、表格、图表与印章识别，在 OmniDocBench v1.6 上以 96.33% 刷新纪录。",
    highlights: [
      "OmniDocBench v1.6 96.33%，并在 v1.5 与 Real5-OmniDocBench 同步达到 SOTA（官方公布）",
      "古籍与生僻字识别大幅提升；印章、文字检测识别、图表解析三项子任务领先 1.5",
      "1.5 起增强特殊符号、下划线与复选框识别，语言覆盖新增藏文与孟加拉语",
    ],
    bestFor: ["academic", "report", "textbook", "historical", "magazine"],
    size: {
      total: "0.9B",
      parts: [
        { name: "VLM · PaddleOCR-VL-1.6-0.9B", params: "0.9B" },
        { name: "版面模型 · PP-DocLayoutV3", params: "未公布" },
      ],
      note: "完整管线需版面检测 + VLM 两段；可关闭版面检测单独调用 0.9B VLM。",
    },
    languages: {
      count: 109,
      summary: "109 种语言",
      groups: [
        {
          name: "东亚、东南亚与其他文字",
          items: ["中文", "英语", "韩语", "日语", "泰语", "希腊语", "泰米尔语", "泰卢固语"],
        },
        {
          name: "阿拉伯字母（8 种）",
          items: ["阿拉伯语", "波斯语", "维吾尔语", "乌尔都语", "普什图语", "库尔德语", "信德语", "俾路支语"],
        },
        {
          name: "拉丁字母（47 种）",
          items: [
            "法语",
            "德语",
            "南非荷兰语",
            "意大利语",
            "西班牙语",
            "波斯尼亚语",
            "葡萄牙语",
            "捷克语",
            "威尔士语",
            "丹麦语",
            "爱沙尼亚语",
            "爱尔兰语",
            "克罗地亚语",
            "乌兹别克语",
            "匈牙利语",
            "塞尔维亚语",
            "印度尼西亚语",
            "奥克语",
            "冰岛语",
            "立陶宛语",
            "毛利语",
            "马来语",
            "荷兰语",
            "挪威语",
            "波兰语",
            "斯洛伐克语",
            "斯洛文尼亚语",
            "阿尔巴尼亚语",
            "瑞典语",
            "斯瓦希里语",
            "他加禄语",
            "土耳其语",
            "拉丁语",
            "阿塞拜疆语",
            "库尔德语",
            "拉脱维亚语",
            "马耳他语",
            "巴利语",
            "罗马尼亚语",
            "越南语",
            "芬兰语",
            "巴斯克语",
            "加利西亚语",
            "卢森堡语",
            "罗曼什语",
            "加泰罗尼亚语",
            "盖丘亚语",
          ],
        },
        {
          name: "西里尔字母（33 种）",
          items: [
            "俄语",
            "白俄罗斯语",
            "乌克兰语",
            "塞尔维亚语",
            "保加利亚语",
            "蒙古语",
            "阿布哈兹语",
            "阿迪杰语",
            "卡巴尔达语",
            "阿瓦尔语",
            "达尔金语",
            "印古什语",
            "车臣语",
            "拉克语",
            "列兹金语",
            "塔巴萨兰语",
            "哈萨克语",
            "吉尔吉斯语",
            "塔吉克语",
            "马其顿语",
            "鞑靼语",
            "楚瓦什语",
            "巴什基尔语",
            "马里语",
            "摩尔多瓦语",
            "乌德穆尔特语",
            "科米语",
            "奥塞梯语",
            "布里亚特语",
            "卡尔梅克语",
            "图瓦语",
            "萨哈语",
            "卡拉卡尔帕克语",
          ],
        },
        {
          name: "天城文（13 种）",
          items: [
            "印地语",
            "马拉地语",
            "尼泊尔语",
            "比哈里语",
            "迈蒂利语",
            "安吉卡语",
            "博杰普里语",
            "马基语",
            "桑塔利语",
            "纽瓦里语",
            "康卡尼语",
            "梵语",
            "哈里亚维语",
          ],
        },
      ],
      note: "官方 FAQ 列出上述 109 种；1.5 起语言覆盖新增中国藏文与孟加拉语。",
    },
    capabilities: {
      layout: 2,
      text: 2,
      table: 2,
      formula: 2,
      chart: 2,
      handwriting: 1,
      chemical: 0,
      checkbox: 1,
    },
    capabilityNotes: {
      layout: "两段式管线：PP-DocLayoutV3 做版面分析与阅读顺序，再逐区域送入 VLM。",
      text: "OmniDocBench v1.6 文本指标 SOTA；1.6 明显增强古籍与生僻字识别。",
      table: "1.6 大幅增强复杂表格识别，OmniDocBench 表格指标 SOTA。",
      formula: "公式识别 SOTA；官方自建评测覆盖简单印刷、复杂印刷、摄像扫描与手写公式。",
      chart: "覆盖 11 类图表（柱线混合、饼图、堆叠柱状、气泡、散点等），需开启 use_chart_recognition。",
      handwriting: "官方称适用于手写文本与历史文献，公式评测集含手写公式，但未单列手写体基准。",
      chemical: "官方资料未单独声明化学方程式识别能力。",
      checkbox: "1.5 起明确提升复选框、下划线与特殊符号识别。",
    },
    traits: { vertical: 1, stamp: 2, distorted: 2, verifiable: 0 },
    runtimes: ["PaddleOCR 管线", "vLLM", "Transformers"],
    links: [
      {
        label: "官方文档 · 1.6 简介",
        href: "https://www.paddleocr.ai/latest/version3.x/algorithm/PaddleOCR-VL/PaddleOCR-VL-1.6.html",
      },
      { label: "使用教程", href: "https://www.paddleocr.ai/latest/version3.x/pipeline_usage/PaddleOCR-VL.html" },
      { label: "技术报告", href: "https://arxiv.org/abs/2606.03264" },
    ],
    defaultUpstreamModel: "PaddleOCR-VL-1.6",
  },
  "minicpm-ocr": {
    name: "MiniCPM-OCR",
    vendor: "OpenBMB · 面壁智能",
    version: "1.0",
    releasedAt: "2026-10",
    license: "Apache-2.0",
    architecture: "解析模型 SigLIP + Qwen3.5（基于 MiniCPM-V 4.6 训练）；判别模型 Jev 为 Qwen3.5-2B + 二分类头",
    summary:
      "以 1.3B 参数同时刷新文档解析的质量与效率，配套的 Jev 决策模型可对文本、公式、表格的解析结果给出校准概率。",
    highlights: [
      "Real5-OmniDocBench 93.68、OCRBench v2 54.7 双 SOTA（官方公布）",
      "针对扫描、拍照、弯曲、倾斜、翻拍等复杂采集场景专门优化",
      "MiniCPM-OCR Jev：可对解析结果做质量判别并返回校准概率（JevOCRBench 93.5）",
    ],
    bestFor: ["newspaper", "magazine", "exam", "report"],
    size: {
      total: "1.3B",
      parts: [
        { name: "解析模型 · MiniCPM-OCR 1.0", params: "1.3B" },
        { name: "判别模型 · MiniCPM-OCR Jev", params: "2B" },
        { name: "版面模型 · PP-DocLayoutV3（SDK 集成）", params: "未公布" },
      ],
      note: "Jev 为可选的质量判别模型，不参与解析；版面检测由 minicpmvocr SDK 调用 PP-DocLayoutV3。",
    },
    languages: {
      count: 2,
      summary: "中文、英文",
      groups: [{ name: "官方声明", items: ["中文", "英文"] }],
      note: "官方文档仅声明中英文覆盖，未公布多语种数量。",
    },
    capabilities: {
      layout: 2,
      text: 2,
      table: 2,
      formula: 2,
      chart: 1,
      handwriting: 0,
      chemical: 0,
      checkbox: 0,
    },
    capabilityNotes: {
      layout: "minicpmvocr SDK 结合 PP-DocLayoutV3 版面检测，按阅读顺序组装 Markdown。",
      text: "官方声明覆盖中英文文字识别与关键信息抽取。",
      table: "OTSL 表格结构转为 HTML 输出。",
      formula: "解析结果保留 LaTeX 公式。",
      chart: "官方能力清单包含图表识别，但未给出专项指标。",
      handwriting: "官方资料未声明手写体识别能力。",
      chemical: "官方资料未声明化学方程式识别能力。",
      checkbox: "官方资料未声明复选框识别能力。",
    },
    traits: { vertical: 0, stamp: 1, distorted: 2, verifiable: 2 },
    runtimes: ["官方 SDK", "Transformers", "GGUF"],
    links: [
      { label: "官方文档", href: "https://openbmb.cn/docs/guides/minicpm-v/minicpm-ocr" },
      { label: "模型主页 · Hugging Face", href: "https://huggingface.co/openbmb/MiniCPM-OCR-1.0" },
    ],
    defaultUpstreamModel: "MiniCPM-OCR-1.0",
  },
  "glm-ocr": {
    name: "GLM-OCR",
    vendor: "智谱 AI",
    version: "1.0",
    releasedAt: "2026-01",
    license: "MIT（模型权重）",
    architecture: "0.4B CogViT 视觉编码器 + 0.5B GLM 解码器，多 Token 预测；管线为 PP-DocLayout-V3 版面分析 + 区域并行识别",
    summary: "轻量专业级 OCR 模型，以 94.62 分登顶 OmniDocBench V1.5，在手写体、表格、印章与票据场景表现稳定。",
    highlights: [
      "OmniDocBench V1.5 94.62 分，公式、表格、信息抽取多项基准 SOTA（官方公布）",
      "多 Token 预测解码，推理平均每步生成 5.2 个 token，吞吐约提升 50%",
      "真实场景评测：表格 91.5、印章 90.5、票据信息抽取 94.5",
    ],
    bestFor: ["handwritten", "exam", "report", "academic"],
    size: {
      total: "0.9B",
      parts: [
        { name: "视觉编码器 · CogViT", params: "0.4B" },
        { name: "语言解码器 · GLM", params: "0.5B" },
        { name: "版面模型 · PP-DocLayout-V3", params: "未公布" },
      ],
      note: "多 Token 预测的草稿头共享参数，额外显存开销很小。",
    },
    languages: {
      count: 8,
      summary: "8 种语言",
      groups: [
        { name: "官方评测覆盖", items: ["中文", "英语", "法语", "西班牙语", "俄语", "德语", "日语", "韩语"] },
      ],
      note: "技术报告在多语种 OCR 场景中评测这 8 种语言，未公布更完整的语种清单。",
    },
    capabilities: {
      layout: 2,
      text: 2,
      table: 2,
      formula: 2,
      chart: 0,
      handwriting: 2,
      chemical: 0,
      checkbox: 0,
    },
    capabilityNotes: {
      layout: "两段式：PP-DocLayout-V3 版面分析后按区域并行识别。",
      text: "OCRBench（Text）94.0；多语种 OCR 是官方真实场景评测项。",
      table: "PubTabNet 85.2、TEDS 86.0，真实场景表格识别 91.5。",
      formula: "UniMERNet 96.5。",
      chart: "官方资料未声明图表解析能力。",
      handwriting: "真实场景评测包含手写文本识别，Handwritten-Forms 信息抽取表现具竞争力。",
      chemical: "官方资料未声明化学方程式识别能力。",
      checkbox: "官方资料未声明复选框识别能力。",
    },
    traits: { vertical: 0, stamp: 2, distorted: 1, verifiable: 0 },
    runtimes: ["glmocr 管线", "Transformers", "vLLM"],
    links: [
      { label: "技术报告", href: "https://arxiv.org/abs/2603.10910" },
      { label: "代码仓库", href: "https://github.com/zai-org/GLM-OCR" },
      { label: "API 文档", href: "https://docs.z.ai/guides/vlm/glm-ocr" },
    ],
    defaultUpstreamModel: "glm-ocr",
  },
  "deepseek-ocr": {
    name: "DeepSeek-OCR",
    vendor: "DeepSeek",
    version: "2",
    releasedAt: "2026-01",
    license: "Apache-2.0",
    architecture: "DeepEncoder V2（80M 视觉 tokenizer + 紧凑 LLM 编码器，因果视觉流）+ DeepSeek-3B-MoE 解码器",
    summary:
      "以光学上下文压缩为核心思路，用更少的视觉 Token 承载高分辨率文档信息；二代引入因果视觉流，按语义顺序阅读复杂版面。",
    highlights: [
      "OmniDocBench v1.5 较初代提升 3.73%，视觉阅读顺序明显改善（论文数据）",
      "每张图 256–1120 个视觉 Token，DeepEncoder V2 以因果查询重排视觉片段",
      "3B MoE 解码器（激活 570M），可输出纯文本或带版式的 Markdown",
    ],
    bestFor: ["academic", "report", "newspaper", "textbook"],
    size: {
      total: "3B",
      parts: [
        { name: "解码器 · DeepSeek-3B-MoE", params: "3B（激活 570M）" },
        { name: "编码器 · DeepEncoder V2", params: "未公布" },
        { name: "其中视觉 tokenizer · SAM-base", params: "80M" },
      ],
      note: "官方未公布 v2 整体参数量；初代编码器约 380M（80M SAM + 300M CLIP-large）。",
    },
    languages: {
      count: 100,
      summary: "约 100 种语言",
      groups: [],
      note: "初代论文与模型卡口径，v2 沿用；官方未公布逐语种清单。自然场景 OCR 主要面向中英文。",
    },
    capabilities: {
      layout: 1,
      text: 2,
      table: 2,
      formula: 1,
      chart: 0,
      handwriting: 0,
      chemical: 0,
      checkbox: 0,
    },
    capabilityNotes: {
      layout: "端到端 VLM，无独立版面模型；使用 <|grounding|> 提示可输出带版式 Markdown 与检测框。",
      text: "端到端 OCR；OmniDocBench v1.5 较初代提升 3.73%。",
      table: "支持表格的 Markdown 输出；论文强调非线性版面与表格的阅读顺序改进。",
      formula: "可随文档转写输出公式，官方未给专项指标。",
      chart: "官方论文未给出图表解析的专项结论。",
      handwriting: "官方资料未声明手写体专项能力。",
      chemical: "官方资料未声明；第三方报道提及论文定性示例包含化学表达式。",
      checkbox: "官方资料未声明复选框识别能力。",
    },
    traits: { vertical: 0, stamp: 0, distorted: 0, verifiable: 0 },
    runtimes: ["Transformers", "vLLM"],
    links: [
      { label: "技术报告", href: "https://arxiv.org/abs/2601.20552" },
      { label: "代码仓库", href: "https://github.com/deepseek-ai/DeepSeek-OCR-2" },
      { label: "模型主页 · Hugging Face", href: "https://huggingface.co/deepseek-ai/DeepSeek-OCR-2" },
    ],
    defaultUpstreamModel: "deepseek-ocr-2",
  },
} satisfies Record<string, ModelFields>;

export type ModelId = keyof typeof MODEL_DEFINITIONS;

export const MODEL_IDS = Object.keys(MODEL_DEFINITIONS) as ModelId[];

export interface ModelSpec extends ModelFields {
  id: ModelId;
  /** 上游配置的环境变量前缀，由 id 派生，如 DOCXROUTER_PADDLEOCR_VL */
  envPrefix: string;
}

export const MODELS: ModelSpec[] = MODEL_IDS.map((id) => ({
  id,
  envPrefix: `DOCXROUTER_${id.replace(/-/g, "_").toUpperCase()}`,
  ...MODEL_DEFINITIONS[id],
}));

export const MODEL_MAP = Object.fromEntries(MODELS.map((model) => [model.id, model])) as Record<ModelId, ModelSpec>;

export function isModelId(value: unknown): value is ModelId {
  return typeof value === "string" && Object.hasOwn(MODEL_DEFINITIONS, value);
}

export function getModel(id: ModelId): ModelSpec {
  return MODEL_MAP[id];
}
