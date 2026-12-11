import Link from "next/link";

import { Brand } from "@/components/brand";
import { MODELS } from "@/lib/models";

const COLUMNS = [
  {
    title: "产品",
    links: [
      { href: "/models", label: "模型广场" },
      { href: "/parse", label: "文档解析" },
      { href: "/examples", label: "示例库" },
    ],
  },
  {
    title: "模型",
    links: MODELS.map((model) => ({ href: `/models#${model.id}`, label: model.name })),
  },
  {
    title: "平台",
    links: [
      { href: "/about", label: "关于 DocXRouter" },
      { href: "/about#api", label: "统一 parse 接口" },
      // 暂时隐藏：{ href: "/api-reference", label: "API 接口文档" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-rule bg-paper-lo/55">
      <div className="shell grid gap-10 py-14 md:grid-cols-12">
        <div className="md:col-span-5">
          <Brand />
          <p className="mt-5 max-w-sm text-sm leading-relaxed text-ink-2">
            统一的文档智能解析平台。同一份请求体、同一套返回结构，按需切换与对比主流解析模型。
          </p>
          <p className="mt-5 font-mono text-[11px] leading-relaxed text-ink-3">
            未配置模型密钥时，解析台以演示引擎运行。
          </p>
        </div>

        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:col-span-7">
          {COLUMNS.map((column) => (
            <div key={column.title}>
              <h2 className="eyebrow">{column.title}</h2>
              <ul className="mt-4 space-y-2.5">
                {column.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-sm text-ink-2 transition-colors hover:text-seal-hi"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      <div className="border-t border-rule">
        <div className="shell flex flex-col gap-2 py-5 font-mono text-[11px] text-ink-3 sm:flex-row sm:items-center sm:justify-between">
          <span>© 2026 DocXRouter</span>
          <span>Next.js App Router · TypeScript · Tailwind CSS · 部署于 Vercel</span>
        </div>
      </div>
    </footer>
  );
}
