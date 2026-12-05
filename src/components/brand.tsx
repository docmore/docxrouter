import { cn } from "@/lib/utils";

/** 品牌标记：朱红印章 + 字标 */
export function Brand({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span
        aria-hidden
        className="grid size-8 shrink-0 grid-cols-2 place-items-center rounded-[3px] bg-seal font-serif text-[11px] leading-none font-black text-white shadow-[inset_0_0_0_1.5px_rgba(255,255,255,0.5)]"
      >
        <span>文</span>
        <span>档</span>
        <span>路</span>
        <span>由</span>
      </span>
      <span className="flex flex-col leading-none">
        <span className="font-serif text-[19px] font-bold tracking-tight text-ink">DocxRouter</span>
        <span className="mt-1 font-mono text-[9px] tracking-[0.22em] text-ink-3 uppercase">
          doc parsing router
        </span>
      </span>
    </span>
  );
}
