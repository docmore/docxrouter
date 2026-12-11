"use client";

import { ArrowUpRight, Menu } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/", label: "首页" },
  { href: "/models", label: "模型广场" },
  { href: "/parse", label: "文档解析" },
  // 暂时隐藏：{ href: "/api-reference", label: "API 接口" },
  { href: "/examples", label: "示例库" },
  { href: "/about", label: "关于" },
];

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function SiteHeader() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 border-b border-rule bg-paper/88 backdrop-blur-md">
      <div className="shell flex h-16 items-center justify-between gap-4">
        <Link href="/" className="focus-visible:outline-ring rounded-[3px] focus-visible:outline-2">
          <Brand />
        </Link>

        <nav aria-label="主导航" className="hidden items-center gap-1 md:flex">
          {NAV.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative px-3 py-2 text-sm transition-colors",
                  active ? "font-medium text-ink" : "text-ink-2 hover:text-ink",
                )}
              >
                {item.label}
                <span
                  aria-hidden
                  className={cn(
                    "absolute inset-x-3 -bottom-[1px] h-[2px] bg-seal transition-transform duration-200",
                    active ? "scale-x-100" : "scale-x-0",
                  )}
                />
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <Button
            render={<Link href="/parse" />}
            className="hidden h-9 px-3.5 text-sm sm:inline-flex"
            nativeButton={false}
          >
            进入解析台
            <ArrowUpRight className="size-4" />
          </Button>

          <Sheet>
            <SheetTrigger
              render={
                <Button variant="outline" size="icon" className="md:hidden" aria-label="打开导航菜单" />
              }
            >
              <Menu className="size-4" />
            </SheetTrigger>
            <SheetContent side="right" className="w-[min(86vw,340px)] border-l border-rule p-0">
              <SheetHeader className="border-b border-rule p-5">
                <SheetTitle className="text-left">
                  <Brand />
                </SheetTitle>
                <SheetDescription className="sr-only">站点导航</SheetDescription>
              </SheetHeader>
              <nav aria-label="移动端导航" className="flex flex-col divide-y divide-rule">
                {NAV.map((item) => {
                  const active = isActive(pathname, item.href);
                  return (
                    <SheetClose
                      key={item.href}
                      render={<Link href={item.href} />}
                      className={cn(
                        "flex items-center justify-between px-5 py-4 text-base",
                        active ? "font-medium text-ink" : "text-ink-2",
                      )}
                    >
                      {item.label}
                      {active ? <span className="size-1.5 rounded-full bg-seal" /> : null}
                    </SheetClose>
                  );
                })}
              </nav>
              <div className="p-5">
                <SheetClose
                  render={<Link href="/parse" />}
                  className="flex h-10 w-full items-center justify-center gap-1.5 rounded-[3px] bg-seal text-sm font-medium text-white transition-colors hover:bg-seal-hi"
                >
                  进入解析台
                  <ArrowUpRight className="size-4" />
                </SheetClose>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
