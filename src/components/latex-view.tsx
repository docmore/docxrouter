import katex from "katex";

interface LatexViewProps {
  latex: string;
  display?: boolean;
  className?: string;
}

/** 服务端渲染 LaTeX；KaTeX 会转义输入内容，不会注入 HTML */
export function LatexView({ latex, display = true, className }: LatexViewProps) {
  const html = katex.renderToString(latex, { displayMode: display, throwOnError: false, strict: false });
  return <span className={className} dangerouslySetInnerHTML={{ __html: html }} />;
}
