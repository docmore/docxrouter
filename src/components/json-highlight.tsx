import type { ReactNode } from "react";

/** 极简 JSON 着色：键、字符串、布尔与数字分别上色，不引入语法高亮库 */
export function highlightJson(json: string): ReactNode[] {
  return json
    .split(/("(?:\\.|[^"\\])*"(?:\s*:)?|\b(?:true|false|null)\b|-?\d+(?:\.\d+)?)/g)
    .map((token, index) => {
      if (!token) return null;
      if (token.startsWith('"')) {
        const isKey = /:$/.test(token);
        return (
          <span key={index} className={isKey ? "text-ink" : "text-[#15803d]"}>
            {token}
          </span>
        );
      }
      if (/^(true|false|null)$/.test(token)) {
        return (
          <span key={index} className="text-seal">
            {token}
          </span>
        );
      }
      if (/^-?\d/.test(token)) {
        return (
          <span key={index} className="text-ink">
            {token}
          </span>
        );
      }
      return (
        <span key={index} className="text-[#94a3b8]">
          {token}
        </span>
      );
    });
}
