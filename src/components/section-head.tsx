import { cn } from "@/lib/utils";

interface SectionHeadProps {
  index?: string;
  eyebrow: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  className?: string;
  as?: "h1" | "h2";
}

export function SectionHead({
  index,
  eyebrow,
  title,
  description,
  className,
  as: Heading = "h2",
}: SectionHeadProps) {
  return (
    <div className={cn("max-w-3xl", className)}>
      <div className="eyebrow flex items-center gap-2.5">
        {index ? (
          <>
            <span className="text-seal">{index}</span>
            <span aria-hidden className="h-px w-6 bg-rule-strong" />
          </>
        ) : null}
        <span>{eyebrow}</span>
      </div>
      <Heading className={cn(Heading === "h1" ? "display-xl" : "display-lg", "mt-4 text-balance")}>
        {title}
      </Heading>
      {description ? (
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-ink-2 sm:text-lg">{description}</p>
      ) : null}
    </div>
  );
}
