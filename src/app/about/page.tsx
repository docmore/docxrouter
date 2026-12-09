import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { SectionHead } from "@/components/section-head";
import { Button } from "@/components/ui/button";
import { MODEL_IDS } from "@/lib/models";

export const metadata: Metadata = {
  title: "关于",
  description: "DocxRouter 的设计原则、统一 parse 接口说明与平台能力边界。",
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
  { name: "model", where: "form / JSON", desc: `模型 ID：${MODEL_IDS.join("、")}（以 /innerapi/models 为准）` },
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
            title="POST /innerapi/parse"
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

      <section className="border-b border-rule py-12 lg:py-16">
        <div className="shell grid gap-6 md:grid-cols-2">
          <div>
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

          <div>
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
