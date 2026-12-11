import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { SectionHead } from "@/components/section-head";
import { Button } from "@/components/ui/button";
import { MODEL_IDS } from "@/lib/models";

export const metadata: Metadata = {
  title: "关于",
  description: "DocXRouter 的设计原则、统一 parse 接口说明与平台能力边界。",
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
  { name: "model", where: "JSON", desc: `模型 ID 或别名：${MODEL_IDS.join("、")}（以 GET /v1/models 为准）` },
  { name: "content", where: "JSON", desc: "text / image / file 块；必须且只能包含一个文档块" },
  { name: "options", where: "JSON", desc: "output_format、include_bounding_boxes、include_images 等" },
  { name: "response_schema", where: "JSON", desc: "可选结构化提取 Schema，结果写入 annotation" },
  { name: "stream", where: "JSON", desc: "true 且 Accept: text/event-stream 时启用 SSE" },
];

const RESPONSE_FIELDS = [
  { name: "id / object / schema", desc: "结果 ID、parse.result、unified-parse/v2" },
  { name: "model / model_version", desc: "路由后的规范模型与不可变版本" },
  { name: "complete / truncation", desc: "显式完成度与截断详情" },
  { name: "pages[]", desc: "页码、尺寸、投影文本与 blocks[]" },
  { name: "blocks[] / assets[]", desc: "结构主数据与二进制资源引用" },
  { name: "content / annotation", desc: "页面投影拼接结果与结构化提取" },
  { name: "usage / billing", desc: "token、页数、字节数与计费摘要" },
  { name: "warnings", desc: "非致命降级信息" },
];

const ERRORS = [
  { status: "400", code: "invalid_request_error / missing_content", desc: "请求结构或参数错误" },
  { status: "401 / 403", code: "authentication_error / permission_error", desc: "未认证或无权限" },
  { status: "404", code: "model_not_found / file_not_found", desc: "不存在或跨租户资源" },
  { status: "409", code: "idempotency_conflict / in_progress", desc: "幂等键冲突或同键正在执行" },
  { status: "422", code: "page_range_error / invalid_document", desc: "文档或页码问题" },
  { status: "429", code: "rate_limit_error", desc: "限流、并发或配额限制" },
  { status: "502 / 503", code: "upstream_error / model_unavailable", desc: "上游或模型运行时不可用" },
  { status: "504", code: "parse_timeout", desc: "解析超时，建议改用异步接口" },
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
            description="文档解析模型每隔几个月就会刷新一轮：精度更高、速度更快、对公式和表格更友好。但对使用方来说，每换一个模型就意味着重写一遍接入、提示词和结果处理。DocXRouter 做的就是把这一层固定下来。"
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
            title="POST /v1/parse"
            description="统一 JSON 请求体，返回 unified-parse/v2；非流式 200，流式走 SSE。站点内部调用经 /innerapi/parse 转发。"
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

          <Link
            href="/api-reference"
            className="mt-6 inline-flex items-center gap-1 font-mono text-[11px] text-seal-hi hover:underline"
          >
            查看完整 API 文档 →
          </Link>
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
