import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { SectionHead } from "@/components/section-head";
import { Button } from "@/components/ui/button";
import { CAPABILITIES, MODEL_IDS, MODELS } from "@/lib/models";

export const metadata: Metadata = {
  title: "关于",
  description: "DocxRouter 的设计原则、统一 parse 接口说明、模型上游配置与 Vercel 部署方式。",
};

const PRINCIPLES = [
  {
    index: "01",
    title: "结构先行",
    body: "先把返回结构定下来，再去适配模型。markdown、elements、stats 对所有模型保持一致，模型差异不外泄到调用方。",
  },
  {
    index: "02",
    title: "切换零成本",
    body: "模型只是请求里的一个字段。同一份图片、同一套选项，换模型不需要改代码，也不需要重新处理结果。",
  },
  {
    index: "03",
    title: "诚实的降级",
    body: "没有配置密钥时，接口不会假装成功：演示引擎只给出版面估计，并明确标注「未识别文字」。",
  },
  {
    index: "04",
    title: "可对比",
    body: "对比是常态而不是特例。同一份文档交给多个模型，统计口径一致，差异才有意义。",
  },
];

const REQUEST_PARAMS = [
  { name: "model", where: "form / JSON", desc: `模型 ID：${MODEL_IDS.join("、")}（以 /api/models 为准）` },
  { name: "file", where: "form", desc: "图片文件，PNG / JPEG / WebP / GIF，不超过 4 MB" },
  { name: "options", where: "form / JSON", desc: "elements、formulas、tables 三个布尔开关" },
  { name: "example", where: "JSON", desc: "改用内置示例文档 slug，返回预置的参考结构" },
];

const RESPONSE_FIELDS = [
  { name: "requestId / createdAt", desc: "请求标识与时间" },
  { name: "model / mode / source", desc: "模型、运行模式（live / demo）与来源（upload / example）" },
  { name: "durationMs", desc: "路由侧耗时，不含客户端网络时间" },
  { name: "document", desc: "文件名、MIME、像素尺寸、页码" },
  { name: "markdown", desc: "按阅读顺序组织的结构化正文" },
  { name: "elements[]", desc: "type、order、bbox、text、latex、data" },
  { name: "stats", desc: "元素、表格、公式、图表与字符计数" },
  { name: "usage / warnings", desc: "上游用量与降级说明" },
];

const ERRORS = [
  { status: "400", code: "invalid_model / missing_file", desc: "参数不合法" },
  { status: "404", code: "example_not_found", desc: "示例不存在" },
  { status: "413", code: "file_too_large", desc: "图片超过 4 MB" },
  { status: "415", code: "unsupported_media_type", desc: "文件类型或请求类型不支持" },
  { status: "502", code: "upstream_error", desc: "上游返回错误，或返回结构不符合约定" },
  { status: "503", code: "upstream_not_configured", desc: "live 模式下该模型未配置密钥；或上游限流" },
  { status: "504", code: "upstream_timeout", desc: "上游推理超过 55 秒" },
];

const EXTEND_STEPS = [
  {
    index: "01",
    title: "在注册表追加一条",
    body: "编辑 src/lib/models.ts 的 MODEL_DEFINITIONS，键即模型 id。填写名称、厂商、版本、许可、规模组成、语言覆盖，以及 8 项识别能力与场景特性的等级，并给每项能力写一句依据。",
  },
  {
    index: "02",
    title: "环境变量前缀自动派生",
    body: "无需新增配置项：id 会自动转成 DOCXROUTER_<ID 大写下划线>，例如 paddleocr-vl → DOCXROUTER_PADDLEOCR_VL，填好 _BASE_URL / _API_KEY / _MODEL 即可。",
  },
  {
    index: "03",
    title: "上游协议默认复用",
    body: "所有模型共用 OpenAI 兼容的 /chat/completions 视觉接口与同一套提示词。只有上游协议不兼容时，才需要在 src/lib/parse/upstream.ts 增加一个适配分支。",
  },
  {
    index: "04",
    title: "页面与接口自动跟随",
    body: "模型广场、解析台的模型选择、能力矩阵、对比弹窗与 /api/models 都从注册表生成，不需要再改任何页面代码。",
  },
];

const STACK = [
  { name: "Next.js App Router", desc: "页面、Route Handlers 与元数据" },
  { name: "TypeScript", desc: "统一返回结构的类型约束" },
  { name: "Tailwind CSS + shadcn/ui", desc: "版式与交互组件" },
  { name: "KaTeX", desc: "公式渲染" },
  { name: "sharp", desc: "图片元信息与演示引擎的版面估计" },
  { name: "Vercel", desc: "部署、函数运行时与 Analytics" },
];

const ROADMAP = [
  { title: "PDF 多页解析", desc: "按页拆分、合并阅读顺序" },
  { title: "批量任务", desc: "异步队列与结果回调" },
  { title: "结果缓存", desc: "相同图片与模型复用历史结果" },
  { title: "更多模型", desc: "按同一套结构继续接入新模型" },
];

const LIMITS = [
  "当前只接受单张图片，不解析 PDF 多页文档。",
  "请求体上限 4 MB（Vercel Functions 的限制），长边超过 2048 像素的图片会在上游推理前等比缩小。",
  "演示引擎只做版面估计，不识别文字；真实结果需要在环境变量中配置模型上游。",
  "示例库中的文档为合成页面，解析结果为预置的参考结构，不代表任何模型的真实输出。",
];

export default function AboutPage() {
  return (
    <>
      <section className="border-b border-rule py-12 lg:py-16">
        <div className="shell">
          <SectionHead
            as="h1"
            index="关于"
            eyebrow="About"
            title="把模型之间的差异，收敛到一个字段"
            description="文档解析模型每隔几个月就会刷新一轮：精度更高、速度更快、对公式和表格更友好。但对使用方来说，每换一个模型就意味着重写一遍接入、提示词和结果处理。DocxRouter 做的就是把这一层固定下来。"
          />
        </div>
      </section>

      <section className="border-b border-rule py-12 lg:py-16">
        <div className="shell">
          <h2 className="eyebrow">设计原则</h2>
          <div className="mt-6 grid gap-px bg-rule sm:grid-cols-2 lg:grid-cols-4">
            {PRINCIPLES.map((principle) => (
              <article key={principle.index} className="bg-paper p-6">
                <span className="font-mono text-xs text-seal">{principle.index}</span>
                <h3 className="display-sm mt-3">{principle.title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-ink-2">{principle.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="api" className="scroll-mt-20 border-b border-rule py-12 lg:py-16">
        <div className="shell">
          <SectionHead
            index="§ 接口"
            eyebrow="Unified API"
            title="POST /api/parse"
            description="一个端点，两种请求体：multipart/form-data 用于上传图片，application/json 用于内置示例文档。"
          />

          <div className="mt-8 grid gap-6 lg:grid-cols-2">
            <div className="border border-rule bg-paper-hi p-5">
              <h3 className="eyebrow">请求参数</h3>
              <table className="mt-4 w-full border-collapse text-sm">
                <tbody className="divide-y divide-rule">
                  {REQUEST_PARAMS.map((param) => (
                    <tr key={param.name}>
                      <th scope="row" className="w-28 py-2.5 pr-3 text-left align-top font-mono text-xs font-medium">
                        {param.name}
                      </th>
                      <td className="w-24 py-2.5 pr-3 align-top font-mono text-[11px] text-ink-3">{param.where}</td>
                      <td className="py-2.5 text-xs leading-relaxed text-ink-2">{param.desc}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="border border-rule bg-paper-hi p-5">
              <h3 className="eyebrow">响应字段</h3>
              <table className="mt-4 w-full border-collapse text-sm">
                <tbody className="divide-y divide-rule">
                  {RESPONSE_FIELDS.map((field) => (
                    <tr key={field.name}>
                      <th scope="row" className="w-48 py-2 pr-3 text-left align-top font-mono text-xs font-medium">
                        {field.name}
                      </th>
                      <td className="py-2 text-xs leading-relaxed text-ink-2">{field.desc}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="mt-6 border border-rule bg-paper-hi p-5">
            <h3 className="eyebrow">错误码</h3>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[560px] border-collapse text-sm">
                <tbody className="divide-y divide-rule">
                  {ERRORS.map((error) => (
                    <tr key={error.status + error.code}>
                      <th scope="row" className="w-20 py-2 pr-3 text-left font-mono text-xs font-medium">
                        {error.status}
                      </th>
                      <td className="w-64 py-2 pr-3 font-mono text-xs text-ink-2">{error.code}</td>
                      <td className="py-2 text-xs leading-relaxed text-ink-2">{error.desc}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-4 font-mono text-[11px] text-ink-3">
              错误响应体：{"{ \"error\": { \"code\": \"...\", \"message\": \"...\" } }"}
            </p>
          </div>
        </div>
      </section>

      <section id="deploy" className="scroll-mt-20 border-b border-rule py-12 lg:py-16">
        <div className="shell">
          <SectionHead
            index="§ 接入"
            eyebrow="Deploy"
            title="配置模型上游，部署到 Vercel"
            description="模型上游使用 OpenAI 兼容的视觉接口（/chat/completions）。所有模型共用同一套提示词，差异只在环境变量。"
          />

          <div className="mt-8 grid gap-6 lg:grid-cols-12">
            <div className="border border-rule bg-paper-hi p-5 lg:col-span-7">
              <h3 className="eyebrow">环境变量</h3>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[520px] border-collapse text-sm">
                  <tbody className="divide-y divide-rule">
                    <tr>
                      <th scope="row" className="py-2.5 pr-3 text-left font-mono text-xs font-medium">
                        DOCXROUTER_MODE
                      </th>
                      <td className="py-2.5 text-xs leading-relaxed text-ink-2">
                        auto（默认，未配置密钥的模型回退演示引擎）、live（必须命中真实上游）、demo（强制演示）
                      </td>
                    </tr>
                    {MODELS.map((model) => (
                      <tr key={model.id}>
                        <th scope="row" className="py-2.5 pr-3 text-left font-mono text-xs font-medium">
                          {model.envPrefix}_BASE_URL
                          <span className="mt-1 block text-[11px] font-normal text-ink-3">
                            _API_KEY · _MODEL
                          </span>
                        </th>
                        <td className="py-2.5 text-xs leading-relaxed text-ink-2">
                          {model.name} 的接口根地址、密钥与上游模型名；未设置 _MODEL 时使用{" "}
                          <code className="font-mono">{model.defaultUpstreamModel}</code>
                        </td>
                      </tr>
                    ))}
                    <tr>
                      <th scope="row" className="py-2.5 pr-3 text-left font-mono text-xs font-medium">
                        NEXT_PUBLIC_SITE_URL
                      </th>
                      <td className="py-2.5 text-xs leading-relaxed text-ink-2">站点地址，用于生成绝对链接</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p className="mt-4 font-mono text-[11px] leading-relaxed text-ink-3">
                完整模板见仓库根目录的 .env.example。部署后访问 /api/health 可确认哪些模型已命中真实上游。
              </p>
            </div>

            <div className="border border-rule-strong bg-night p-5 text-ink lg:col-span-5">
              <h3 className="eyebrow text-ink-3">部署步骤</h3>
              <ol className="mt-4 space-y-4 text-sm">
                <li>
                  <span className="font-mono text-xs text-seal">01</span>
                  <p className="mt-1 leading-relaxed text-ink-2">安装依赖并生成字体子集</p>
                  <pre className="mt-2 overflow-x-auto font-mono text-xs text-ink">
                    <code>pnpm install{"\n"}pnpm dev</code>
                  </pre>
                </li>
                <li>
                  <span className="font-mono text-xs text-seal">02</span>
                  <p className="mt-1 leading-relaxed text-ink-2">
                    复制 .env.example 为 .env.local，填入需要接入的模型上游
                  </p>
                </li>
                <li>
                  <span className="font-mono text-xs text-seal">03</span>
                  <p className="mt-1 leading-relaxed text-ink-2">
                    推送到 Git 仓库，在 Vercel 导入项目，并在 Project Settings → Environment Variables 中填入同名变量
                  </p>
                </li>
                <li>
                  <span className="font-mono text-xs text-seal">04</span>
                  <p className="mt-1 leading-relaxed text-ink-2">
                    vercel.json 已为 /api/parse 配置 60 秒的函数时长上限
                  </p>
                </li>
              </ol>
            </div>
          </div>
        </div>
      </section>

      <section id="extend" className="scroll-mt-20 border-b border-rule py-12 lg:py-16">
        <div className="shell">
          <SectionHead
            index="§ 扩展"
            eyebrow="Extend"
            title="接入第 4 个模型，只改一处"
            description="模型注册表是唯一数据源。新增模型不需要改页面、不需要改接口，也不需要改提示词。"
          />

          <div className="mt-8 grid gap-px bg-rule sm:grid-cols-2 lg:grid-cols-4">
            {EXTEND_STEPS.map((step) => (
              <article key={step.index} className="bg-paper p-5">
                <span className="font-mono text-xs text-seal">{step.index}</span>
                <h3 className="mt-3 font-serif text-base font-bold">{step.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-ink-2">{step.body}</p>
              </article>
            ))}
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-12">
            <div className="border border-rule bg-paper-hi p-5 lg:col-span-7">
              <h3 className="eyebrow">能力等级口径</h3>
              <ul className="mt-3 space-y-2 text-xs leading-relaxed text-ink-2">
                <li>
                  <span className="text-seal">●</span>　官方文档或技术报告明确声明，且有基准或专项指标支撑
                </li>
                <li>
                  <span className="text-ink-3">◐</span>　官方声明支持，但未单列专项指标
                </li>
                <li>
                  <span className="text-ink-3/60">○</span>　官方资料未公开，或明确未覆盖
                </li>
              </ul>
              <p className="mt-3 font-mono text-[11px] leading-relaxed text-ink-3">
                能力维度共 {CAPABILITIES.length} 项：{CAPABILITIES.map((capability) => capability.label).join("、")}
                。语言覆盖与模型大小单独成项，不与能力等级混算。
              </p>
            </div>

            <div className="border border-rule bg-paper-hi p-5 lg:col-span-5">
              <h3 className="eyebrow">当前注册表</h3>
              <ul className="mt-3 divide-y divide-rule border-y border-rule">
                {MODELS.map((model) => (
                  <li key={model.id} className="flex items-baseline justify-between gap-3 py-2 text-xs">
                    <span className="font-medium">{model.name}</span>
                    <span className="font-mono text-[11px] text-ink-3">{model.envPrefix}_*</span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 font-mono text-[11px] leading-relaxed text-ink-3">
                共 {MODELS.length} 个模型，id 列表见 /api/models。
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="border-b border-rule py-12 lg:py-16">
        <div className="shell grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <h2 className="eyebrow">技术栈</h2>
            <ul className="mt-4 divide-y divide-rule border-y border-rule">
              {STACK.map((item) => (
                <li key={item.name} className="flex items-baseline justify-between gap-4 py-2.5 text-sm">
                  <span className="font-medium">{item.name}</span>
                  <span className="text-right text-xs text-ink-3">{item.desc}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-4">
            <h2 className="eyebrow">路线图</h2>
            <ul className="mt-4 space-y-3">
              {ROADMAP.map((item) => (
                <li key={item.title} className="border border-dashed border-rule-strong p-3">
                  <p className="text-sm font-medium">{item.title}</p>
                  <p className="mt-1 text-xs leading-relaxed text-ink-2">{item.desc}</p>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-3">
            <h2 className="eyebrow">已知限制</h2>
            <ul className="mt-4 space-y-2.5">
              {LIMITS.map((limit) => (
                <li key={limit} className="flex gap-2 text-xs leading-relaxed text-ink-2">
                  <span className="mt-1.5 size-1 shrink-0 bg-seal" />
                  {limit}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="py-14 lg:py-20">
        <div className="shell flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
          <div>
            <h2 className="display-md">先在解析台试一次</h2>
            <p className="mt-2 text-sm text-ink-2">不需要密钥，内置示例文档可以直接走完整个流程。</p>
          </div>
          <Button render={<Link href="/parse" />} size="lg" className="h-11 px-5 text-sm" nativeButton={false}>
            进入解析台
            <ArrowRight className="size-4" />
          </Button>
        </div>
      </section>
    </>
  );
}
