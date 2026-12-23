"use client";
import clsx from "clsx";
import { BarChart3, CalendarDays, Grid2x2, Heart, House, LogOut, Menu, Palette, Settings, Shirt, Sparkles } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { api } from "@/lib/api";
import { useData } from "./data";
import { Button, Dialog, LinkButton } from "./ui";

const NAV = [
  { href: "/dashboard", label: "Dashboard", Icon: House }, { href: "/closet", label: "My Closet", Icon: Shirt }, { href: "/studio", label: "Outfit Studio", Icon: Grid2x2 }, { href: "/stylist", label: "AI Stylist", Icon: Sparkles },
  { href: "/calendar", label: "Calendar", Icon: CalendarDays }, { href: "/analytics", label: "Analytics", Icon: BarChart3 }, { href: "/wishlist", label: "Wishlist", Icon: Heart }, { href: "/style", label: "My Style", Icon: Palette },
];
const TABS = [NAV[0], NAV[1], NAV[2], NAV[3]];
export const Wordmark = ({ className }: { className?: string }) => <span className={clsx("display tracking-[-0.03em]", className)}>DigiRobe</span>;

export function useTimezoneCookie() {
  useEffect(() => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz) document.cookie = `tz=${encodeURIComponent(tz)}; path=/; max-age=31536000; samesite=lax`;
  }, []);
}
const signOut = () => api("auth/signout", { method: "POST" }).finally(() => location.assign("/"));

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { user } = useData();
  const [more, setMore] = useState(false);
  const on = (href: string) => path === href || path.startsWith(href + "/");
  useTimezoneCookie();
  useEffect(() => setMore(false), [path]);
  const editor = /^\/studio\/(new|[0-9a-f-]{36})/.test(path);
  return (
    <div className="min-h-dvh md:pl-[4.75rem] lg:pl-60">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:bg-paper focus:px-4 focus:py-2">Skip to content</a>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[4.75rem] flex-col border-r border-line md:flex lg:w-60">
        <Link href="/dashboard" className="flex h-24 items-center px-5 lg:px-7" aria-label="DigiRobe dashboard"><Wordmark className="hidden text-[1.75rem] lg:block" /><span className="display text-[2rem] lg:hidden" aria-hidden>D</span></Link>
        <nav aria-label="Main" className="flex flex-1 flex-col gap-0.5 px-3 lg:px-4">
          {NAV.map(({ href, label, Icon }) => (
            <Link key={href} href={href} aria-current={on(href) ? "page" : undefined} title={label} className={clsx("flex h-11 items-center gap-3.5 rounded-md px-3 transition-colors max-lg:justify-center", on(href) ? "text-ink" : "text-soft hover:bg-ink/5 hover:text-ink")}>
              <Icon className={clsx("size-[19px] shrink-0", on(href) && "text-chalk")} strokeWidth={1.7} aria-hidden />
              <span className={clsx("pb-0.5 max-lg:sr-only", on(href) && "stitch font-medium")}>{label}</span>
            </Link>
          ))}
        </nav>
        <div className="border-t border-line p-3 lg:p-4">
          <Link href="/settings" aria-current={on("/settings") ? "page" : undefined} className="flex h-11 items-center gap-3 rounded-md px-1.5 hover:bg-ink/5 max-lg:justify-center" title="Account">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-ink text-[13px] font-medium text-paper">{user.name.slice(0, 1).toUpperCase()}</span><span className="min-w-0 truncate max-lg:sr-only">{user.name}</span>
          </Link>
        </div>
      </aside>

      <header className={clsx("flex h-16 items-center justify-between px-5 md:hidden", editor && "hidden")}><Link href="/dashboard" aria-label="DigiRobe dashboard"><Wordmark className="text-[1.6rem]" /></Link><Link href="/settings" aria-label="Account" className="grid size-9 place-items-center rounded-full bg-ink text-[13px] font-medium text-paper">{user.name.slice(0, 1).toUpperCase()}</Link></header>
      {user.isDemo && !editor && <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 bg-chalk-soft px-5 py-2 text-center text-[13px]"><span>You are in a demo wardrobe. It is yours to change, and it is deleted after two days.</span><Link href="/signup" className="font-semibold text-chalk underline underline-offset-4">Create your own</Link></div>}
      <main id="main" className={clsx("mx-auto w-full", editor ? "" : "max-w-[86rem] px-5 pt-6 pb-32 md:px-9 md:pt-12 md:pb-16 lg:px-12")}>{children}</main>

      <nav aria-label="Main" className={clsx("fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-paper pb-[env(safe-area-inset-bottom)] md:hidden", editor && "hidden")}>
        {TABS.map(({ href, label, Icon }) => <Link key={href} href={href} aria-current={on(href) ? "page" : undefined} className={clsx("flex h-16 flex-col items-center justify-center gap-1 text-[11px]", on(href) ? "font-medium text-ink" : "text-soft")}><Icon className={clsx("size-5", on(href) && "text-chalk")} strokeWidth={1.7} aria-hidden /><span className={clsx("pb-0.5", on(href) && "stitch")}>{label.replace(/^My |^Outfit |^AI /, "")}</span></Link>)}
        <button type="button" onClick={() => setMore(true)} className={clsx("flex h-16 flex-col items-center justify-center gap-1 text-[11px]", NAV.slice(4).some((n) => on(n.href)) ? "font-medium" : "text-soft")}><Menu className="size-5" strokeWidth={1.7} aria-hidden /><span className="pb-0.5">More</span></button>
      </nav>
      <Dialog open={more} onClose={() => setMore(false)} title="More">
        <ul className="-mx-2">{[...NAV.slice(4), { href: "/settings", label: "Account", Icon: Settings }].map(({ href, label, Icon }) => <li key={href}><Link href={href} className="flex h-13 items-center gap-4 rounded-md px-3 text-[16px] active:bg-ink/5"><Icon className="size-5 text-soft" strokeWidth={1.7} aria-hidden />{label}</Link></li>)}
          <li><button type="button" onClick={signOut} className="flex h-13 w-full items-center gap-4 px-3 text-[16px] text-soft"><LogOut className="size-5" strokeWidth={1.7} aria-hidden />Sign out</button></li></ul>
      </Dialog>
    </div>
  );
}
export const SignOutButton = () => <Button look="line" onClick={signOut}><LogOut className="size-4" aria-hidden />Sign out</Button>;
export { LinkButton };
