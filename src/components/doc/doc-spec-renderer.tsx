import { LatexView } from "@/components/latex-view";
import { DOC_THEME_CLASS, type DocBlock, type DocTheme } from "@/lib/doc-spec";
import { cn } from "@/lib/utils";

const CHART_COLORS = ["#1d4e9e", "#d8391b", "#0f6b4f", "#a1650f"];

function ChartBlock({ block }: { block: Extract<DocBlock, { type: "chart" }> }) {
  const width = 420;
  const height = 196;
  const hasLegend = block.series.length > 1;
  const padL = 34;
  const padR = 12;
  const padT = hasLegend ? 30 : 16;
  const padB = 28;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const values = block.series.flatMap((series) => series.values);
  const max = Math.max(...values) * 1.1;
  const min = Math.min(0, ...values);
  const y = (value: number) => padT + plotH - ((value - min) / (max - min)) * plotH;
  const step = plotW / block.categories.length;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => min + (max - min) * ratio);

  return (
    <figure className="doc-block doc-chart" data-el-id={block.id}>
      <svg viewBox={`0 0 ${width} ${height}`} className="block h-auto w-full" role="img" aria-label={block.caption}>
        {ticks.map((tick) => (
          <g key={tick}>
            <line
              x1={padL}
              x2={width - padR}
              y1={y(tick)}
              y2={y(tick)}
              stroke="rgba(26,25,20,0.14)"
              strokeWidth={0.6}
            />
            <text x={padL - 5} y={y(tick) + 3} textAnchor="end" fontSize={8.5} fill="#5c584c">
              {Math.round(tick)}
            </text>
          </g>
        ))}
        <line x1={padL} x2={width - padR} y1={y(0)} y2={y(0)} stroke="#1a1914" strokeWidth={0.9} />

        {block.categories.map((category, index) => (
          <text
            key={category}
            x={padL + step * index + step / 2}
            y={height - 10}
            textAnchor="middle"
            fontSize={9}
            fill="#3a382f"
          >
            {category}
          </text>
        ))}

        {block.kind === "bar"
          ? block.categories.map((category, index) => {
              const groupWidth = step * 0.68;
              const barWidth = groupWidth / block.series.length;
              return block.series.map((series, sIndex) => {
                const value = series.values[index] ?? 0;
                const x = padL + step * index + (step - groupWidth) / 2 + barWidth * sIndex;
                return (
                  <rect
                    key={`${category}-${series.name}`}
                    x={x}
                    y={y(value)}
                    width={barWidth - 1.5}
                    height={Math.max(0, y(0) - y(value))}
                    fill={CHART_COLORS[sIndex % CHART_COLORS.length]}
                  />
                );
              });
            })
          : block.series.map((series, sIndex) => {
              const color = CHART_COLORS[sIndex % CHART_COLORS.length];
              const points = series.values
                .map((value, index) => `${padL + step * index + step / 2},${y(value)}`)
                .join(" ");
              return (
                <g key={series.name}>
                  <polyline points={points} fill="none" stroke={color} strokeWidth={1.6} />
                  {series.values.map((value, index) => (
                    <circle
                      key={`${series.name}-${index}`}
                      cx={padL + step * index + step / 2}
                      cy={y(value)}
                      r={2.1}
                      fill={color}
                    />
                  ))}
                </g>
              );
            })}

        {hasLegend
          ? block.series.map((series, index) => (
              <g key={series.name} transform={`translate(${padL + index * 130}, 14)`}>
                <rect width={9} height={5} y={-4} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                <text x={13} y={1} fontSize={9} fill="#3a382f">
                  {series.name}
                </text>
              </g>
            ))
          : block.unit && (
              <text x={padL} y={12} fontSize={8.5} fill="#5c584c">
                单位：{block.unit}
              </text>
            )}
      </svg>
      <figcaption className="doc-caption mt-[0.3em]">{block.caption}</figcaption>
    </figure>
  );
}

function FigureBlock({ block }: { block: Extract<DocBlock, { type: "figure" }> }) {
  return (
    <figure className="doc-block doc-figure" data-el-id={block.id}>
      {block.variant === "photo" && (
        <svg viewBox="0 0 420 236" className="block h-auto w-full" role="img" aria-label={block.caption}>
          <defs>
            <linearGradient id={`sky-${block.id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#d9d5cb" />
              <stop offset="1" stopColor="#b9b4a7" />
            </linearGradient>
          </defs>
          <rect width="420" height="236" fill={`url(#sky-${block.id})`} />
          <circle cx="322" cy="62" r="24" fill="#efece4" />
          <path d="M0 176 L74 104 L138 158 L214 88 L300 164 L420 122 V236 H0 Z" fill="#8f8a7d" />
          <path d="M0 200 L96 150 L190 196 L286 150 L420 198 V236 H0 Z" fill="#6d695e" />
          <g stroke="#efece4" strokeWidth="1.4" opacity="0.7">
            <line x1="196" y1="150" x2="196" y2="98" />
            <line x1="150" y1="112" x2="250" y2="112" />
            <line x1="250" y1="112" x2="250" y2="150" />
          </g>
          <rect y="208" width="420" height="28" fill="#4f4b43" />
        </svg>
      )}
      {block.variant === "diagram" && (
        <svg viewBox="0 0 420 180" className="block h-auto w-full" role="img" aria-label={block.caption}>
          {[0, 1, 2].map((index) => (
            <g key={index}>
              <rect
                x={18 + index * 138}
                y={62}
                width={104}
                height={52}
                fill="#f3efe4"
                stroke="#1a1914"
                strokeWidth={1}
              />
              <text x={70 + index * 138} y={92} textAnchor="middle" fontSize={12} fill="#1a1914">
                {["输入", "解析", "结构化"][index]}
              </text>
              {index < 2 && (
                <path
                  d={`M${126 + index * 138} 88 h26 m-6 -5 l6 5 l-6 5`}
                  fill="none"
                  stroke="#d8391b"
                  strokeWidth={1.4}
                />
              )}
            </g>
          ))}
        </svg>
      )}
      {block.variant === "geometry" && (
        <svg viewBox="0 0 420 260" className="block h-auto w-full" role="img" aria-label={block.caption}>
          <rect x="84" y="104" width="66" height="66" fill="#e6ecf6" stroke="#1d4e9e" strokeWidth={1} />
          <rect x="150" y="170" width="88" height="88" fill="#f6e7e2" stroke="#d8391b" strokeWidth={1} />
          <path d="M150 104 L238 170 L304 82 L216 16 Z" fill="#e3efe9" stroke="#0f6b4f" strokeWidth={1} />
          <path d="M150 104 L238 170 L150 170 Z" fill="#fffdf7" stroke="#1a1914" strokeWidth={1.4} />
          <path d="M150 160 h10 v10" fill="none" stroke="#1a1914" strokeWidth={0.9} />
          <text x="117" y="142" textAnchor="middle" fontSize="14" fontStyle="italic" fill="#1d4e9e">
            a
          </text>
          <text x="194" y="220" textAnchor="middle" fontSize="14" fontStyle="italic" fill="#d8391b">
            b
          </text>
          <text x="228" y="96" textAnchor="middle" fontSize="14" fontStyle="italic" fill="#0f6b4f">
            c
          </text>
        </svg>
      )}
      <figcaption className="doc-caption mt-[0.3em]">{block.caption}</figcaption>
    </figure>
  );
}

function Block({ block }: { block: DocBlock }) {
  switch (block.type) {
    case "header":
      return (
        <div className="doc-block doc-header" data-el-id={block.id}>
          {block.text}
        </div>
      );
    case "title":
      return (
        <h3 className="doc-block doc-title" data-el-id={block.id}>
          {block.text}
        </h3>
      );
    case "subtitle":
      return (
        <p className="doc-block doc-subtitle" data-el-id={block.id}>
          {block.text}
        </p>
      );
    case "authors":
      return (
        <p className="doc-block doc-authors" data-el-id={block.id}>
          {block.text}
        </p>
      );
    case "heading":
      return (
        <h4 className="doc-block doc-heading" data-el-id={block.id}>
          {block.text}
        </h4>
      );
    case "text":
      return (
        <p className="doc-block doc-text" data-el-id={block.id} data-indent={block.indent ? "true" : "false"}>
          {block.text}
        </p>
      );
    case "list":
      return (
        <ul className="doc-block doc-list" data-el-id={block.id} data-ordered={block.ordered ? "true" : "false"}>
          {block.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      );
    case "table":
      return (
        <div className="doc-block my-[0.9em]" data-el-id={block.id}>
          {block.caption ? <p className="doc-caption mb-[0.35em]">{block.caption}</p> : null}
          <table className={`doc-table doc-table-${block.style ?? "grid"}`}>
            <thead>
              <tr>
                {block.columns.map((column) => (
                  <th key={column}>{column}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, rowIndex) => (
                <tr key={rowIndex}>
                  {row.map((cell, cellIndex) => (
                    <td key={cellIndex}>{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {block.note ? <p className="doc-note">注：{block.note}</p> : null}
        </div>
      );
    case "formula":
      return (
        <div className="doc-block doc-formula" data-el-id={block.id}>
          <LatexView latex={block.latex} />
          {block.label ? <span className="doc-formula-label">{block.label}</span> : null}
        </div>
      );
    case "chemical":
      return (
        <div className="doc-block doc-chemical" data-el-id={block.id}>
          <span>{block.reactants}</span>
          <span className="doc-chemical-arrow">
            <span className="doc-chemical-condition">{block.above ?? ""}</span>
            <svg viewBox="0 0 44 8" aria-hidden="true">
              <path d="M1 4h40M36 1l5 3-5 3" fill="none" stroke="currentColor" strokeWidth="1" />
            </svg>
            <span className="doc-chemical-condition">{block.below ?? ""}</span>
          </span>
          <span>{block.products}</span>
        </div>
      );
    case "chart":
      return <ChartBlock block={block} />;
    case "figure":
      return <FigureBlock block={block} />;
    case "quote":
      return (
        <blockquote className="doc-block doc-quote" data-el-id={block.id}>
          {block.text}
          {block.source ? <span className="doc-quote-source">—— {block.source}</span> : null}
        </blockquote>
      );
    case "question":
      return (
        <div className="doc-block doc-question" data-el-id={block.id}>
          <span className="doc-question-number">{block.number}</span>
          {block.text}
          {block.options?.length ? (
            <div className="doc-options">
              {block.options.map((option) => (
                <span key={option}>{option}</span>
              ))}
            </div>
          ) : null}
        </div>
      );
    case "handwriting":
      return (
        <p className="doc-block doc-handwriting" data-el-id={block.id}>
          {block.text}
        </p>
      );
    case "vertical-text":
      return (
        <div className="doc-block doc-vertical" data-el-id={block.id}>
          {block.text}
        </div>
      );
    case "stamp": {
      const chars = [...block.text];
      const square = chars.length === 4;
      return (
        <span className="doc-block doc-stamp" data-el-id={block.id} data-shape={square ? "square" : "line"}>
          {chars.map((char, index) => (
            <span key={index}>{char}</span>
          ))}
        </span>
      );
    }
    case "columns":
      return (
        <div className="doc-block doc-columns">
          {block.columns.map((column, index) => (
            <div key={index}>
              {column.map((child) => (
                <Block key={child.id} block={child} />
              ))}
            </div>
          ))}
        </div>
      );
    case "footer":
      return (
        <div className="doc-block doc-footer" data-el-id={block.id}>
          {block.text}
        </div>
      );
  }
}

interface DocSpecRendererProps {
  blocks: DocBlock[];
  theme: DocTheme;
  /** 紧凑内边距，用于展示片段 */
  compact?: boolean;
  className?: string;
}

/** 把版式描述渲染成一张「看起来像扫描件」的文档页 */
export function DocSpecRenderer({ blocks, theme, compact = false, className }: DocSpecRendererProps) {
  return (
    <div className={cn("doc-frame", className)}>
      <div className={cn("doc-sheet", DOC_THEME_CLASS[theme], compact && "doc-sheet-compact")}>
        <div className="doc-content">
          {blocks.map((block) => (
            <Block key={block.id} block={block} />
          ))}
        </div>
      </div>
    </div>
  );
}
