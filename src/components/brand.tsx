import Image from "next/image";

import { BASE_PATH } from "@/lib/paths";
import { cn } from "@/lib/utils";

/** 品牌标记：Logo + 字标 */
export function Brand({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <Image
        src={`${BASE_PATH}/logo/logo.svg`}
        alt=""
        aria-hidden
        width={32}
        height={32}
        unoptimized
        className="size-8 shrink-0 rounded-[3px]"
      />
      <span className="flex flex-col leading-none">
        <span className="font-serif text-[19px] font-bold tracking-tight text-ink">DocxRouter</span>
        <span className="mt-1 font-mono text-[9px] tracking-[0.22em] text-ink-3 uppercase">
          doc parsing router
        </span>
      </span>
    </span>
  );
}
