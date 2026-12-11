import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/next";

import { SiteFooter } from "@/components/site-footer";
import { BASE_PATH } from "@/lib/paths";
import { SiteHeader } from "@/components/site-header";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";

import "katex/dist/katex.min.css";
import "./globals.css";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "DocXRouter — 统一的文档智能解析平台",
    template: "%s · DocXRouter",
  },
  description:
    "统一的文档智能解析平台。PaddleOCR-VL、MiniCPM-OCR、GLM-OCR 收敛到同一个 parse 接口，把版式杂乱的扫描件与图片还原为可检索、可复用的结构化内容。",
  keywords: [
    "文档解析",
    "OCR",
    "PaddleOCR-VL",
    "MiniCPM-OCR",
    "GLM-OCR",
    "版面分析",
    "表格识别",
    "公式识别",
  ],
  openGraph: {
    type: "website",
    locale: "zh_CN",
    siteName: "DocXRouter",
    title: "DocXRouter — 统一的文档智能解析平台",
    description:
      "同一份请求体、同一套返回结构。切换模型只需改一个字段，对比结果只需一次调用。",
  },
  twitter: {
    card: "summary_large_image",
    title: "DocXRouter — 统一的文档智能解析平台",
    description: "统一的文档智能解析平台，按需切换主流文档解析模型。",
  },
  icons: {
    icon: [{ url: `${BASE_PATH}/logo/logo.svg`, type: "image/svg+xml" }],
    shortcut: `${BASE_PATH}/logo/logo.svg`,
    apple: `${BASE_PATH}/logo/logo.svg`,
  },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="zh-CN">
      <body className="flex min-h-dvh flex-col" suppressHydrationWarning>
        <div aria-hidden className="grain pointer-events-none fixed inset-0 z-[70] opacity-[0.06]" />
        <TooltipProvider>
          <SiteHeader />
          <main className="flex-1">{children}</main>
          <SiteFooter />
          <Toaster position="bottom-right" />
        </TooltipProvider>
        <Analytics />
      </body>
    </html>
  );
}
