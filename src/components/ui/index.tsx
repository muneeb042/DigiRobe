"use client";
import clsx from "clsx";
import { Loader2, X } from "lucide-react";
import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type ComponentProps, type ReactNode } from "react";

type Look = "solid" | "line" | "quiet" | "chalk" | "danger";
const LOOK: Record<Look, string> = {
  solid: "bg-ink text-paper hover:bg-[#2c303a]", chalk: "bg-chalk text-white hover:bg-[#2233ad]", line: "border border-ink/25 bg-transparent hover:border-ink hover:bg-paper",
  quiet: "text-soft hover:text-ink hover:bg-ink/6", danger: "border border-bad/40 text-bad hover:bg-bad hover:text-white hover:border-bad",
};
const base = "inline-flex items-center justify-center gap-2 rounded-md font-medium whitespace-nowrap transition-colors duration-150 disabled:opacity-45 disabled:pointer-events-none select-none";
const SIZE = { sm: "h-9 px-3 text-[13px]", md: "h-11 px-4.5 text-[14px]", lg: "h-13 px-7 text-[15px]" };
type BtnProps = { look?: Look; size?: keyof typeof SIZE; busy?: boolean };
export function Button({ look = "solid", size = "md", busy, className, children, disabled, type = "button", ...p }: BtnProps & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type={type} disabled={disabled || busy} aria-busy={busy || undefined} className={clsx(base, SIZE[size], LOOK[look], className)} {...p}>{busy && <Loader2 className="size-4 animate-spin" aria-hidden />}{children}</button>;
}
export function LinkButton({ look = "solid", size = "md", className, ...p }: BtnProps & ComponentProps<typeof Link>) {
  return <Link className={clsx(base, SIZE[size], LOOK[look], className)} {...p} />;
}
export function IconButton({ label, className, active, ...p }: { label: string; active?: boolean } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" aria-label={label} title={label} aria-pressed={active} className={clsx("inline-grid size-10 shrink-0 place-items-center rounded-md text-soft transition-colors hover:bg-ink/6 hover:text-ink disabled:opacity-35 disabled:pointer-events-none", active && "text-chalk!", className)} {...p} />;
}

export function Field({ label, hint, error, children, className, optional }: { label: string; hint?: ReactNode; error?: string; optional?: boolean; className?: string; children: (p: { id: string; "aria-invalid"?: true; "aria-describedby"?: string }) => ReactNode }) {
  const id = useId();
  const note = error || hint;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-[13px] font-medium">{label}{optional && <span className="font-normal text-faint"> optional</span>}</label>
      {children({ id, "aria-invalid": error ? true : undefined, "aria-describedby": note ? `${id}-n` : undefined })}
      {note && <p id={`${id}-n`} className={clsx("mt-1.5 text-[13px]", error ? "text-bad" : "text-faint")}>{note}</p>}
    </div>
  );
}
export function Chip({ on, children, className, ...p }: { on?: boolean } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" aria-pressed={!!on} className={clsx("inline-flex h-9 shrink-0 items-center gap-2 rounded-full border px-3.5 text-[13px] whitespace-nowrap transition-colors", on ? "border-ink bg-ink text-paper" : "border-line bg-paper text-soft hover:border-ink/50 hover:text-ink", className)} {...p}>{children}</button>;
}
export const Swatch = ({ hex, className }: { hex: string; className?: string }) => <span aria-hidden className={clsx("inline-block size-3.5 shrink-0 rounded-full ring-1 ring-ink/15 ring-inset", className)} style={{ background: hex }} />;
export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className={clsx("relative h-6 w-11 shrink-0 rounded-full transition-colors", on ? "bg-chalk" : "bg-ink/25")}><span className={clsx("absolute top-0.5 left-0.5 size-5 rounded-full bg-white transition-transform", on && "translate-x-5")} /></button>;
}

/** A native dialog, so focus is held and Escape works. A sheet from the side on desktop, from below on phones. */
export function Dialog({ open, onClose, title, children, footer, side, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; side?: boolean; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
    document.documentElement.style.overflow = open ? "hidden" : "";
    return () => { document.documentElement.style.overflow = ""; };
  }, [open]);
  if (!open) return null;
  return (
    <dialog ref={ref} aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }} onMouseDown={(e) => { if (e.target === ref.current) onClose(); }}
      className={clsx("m-0 max-h-none max-w-none bg-transparent p-0 text-ink backdrop:bg-[#14161b]/45 backdrop:animate-[fade_.2s] fixed inset-0 h-dvh w-screen flex", side ? "items-end justify-end sm:items-stretch" : "items-end justify-center sm:items-center sm:p-6")}>
      <div className={clsx("flex max-h-[92dvh] w-full flex-col bg-paper shadow-lift max-sm:animate-[sheet-up_.32s_var(--ease-out)] max-sm:rounded-t-xl", side ? "sm:h-full sm:max-h-none sm:w-[30rem] sm:animate-[sheet-in_.32s_var(--ease-out)]" : clsx("sm:animate-[pop_.22s_var(--ease-out)] sm:rounded-lg", wide ? "sm:max-w-3xl" : "sm:max-w-lg"))}>
        <header className="flex items-center gap-3 border-b border-line py-2.5 pr-3 pl-5"><h2 className="min-w-0 flex-1 truncate text-[15px] font-semibold">{title}</h2><IconButton label="Close" onClick={onClose}><X className="size-5" /></IconButton></header>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5">{children}</div>
        {footer && <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-line px-5 py-3 pb-[max(.75rem,env(safe-area-inset-bottom))]">{footer}</footer>}
      </div>
    </dialog>
  );
}

type Toast = { id: number; text: string; bad?: boolean; action?: { label: string; run: () => void } };
type Ask = { title: string; body: string; yes: string; danger?: boolean };
const Ui = createContext<{ toast: (text: string, o?: Omit<Toast, "id" | "text">) => void; confirm: (a: Ask) => Promise<boolean> } | null>(null);
export function UiProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [ask, setAsk] = useState<(Ask & { done: (v: boolean) => void }) | null>(null);
  const toast = useCallback((text: string, o: Omit<Toast, "id" | "text"> = {}) => {
    const id = Date.now() + Math.random();
    setToasts((l) => [...l.slice(-2), { id, text, ...o }]);
    setTimeout(() => setToasts((l) => l.filter((x) => x.id !== id)), o.action || o.bad ? 7000 : 3600);
  }, []);
  const confirm = useCallback((a: Ask) => new Promise<boolean>((done) => setAsk({ ...a, done })), []);
  const answer = (v: boolean) => { ask?.done(v); setAsk(null); };
  return (
    <Ui.Provider value={{ toast, confirm }}>
      {children}
      <Dialog open={!!ask} onClose={() => answer(false)} title={ask?.title ?? ""} footer={<><Button look="quiet" onClick={() => answer(false)}>Cancel</Button><Button look={ask?.danger ? "danger" : "solid"} onClick={() => answer(true)}>{ask?.yes}</Button></>}><p className="text-soft">{ask?.body}</p></Dialog>
      <div popover="manual" ref={(el) => { if (el && toasts.length && typeof el.showPopover === "function") { try { el.hidePopover(); } catch {} try { el.showPopover(); } catch {} } }} role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 top-auto bottom-[calc(5rem+env(safe-area-inset-bottom))] mx-auto flex w-full flex-col items-center gap-2 overflow-visible border-0 bg-transparent p-0 px-4 md:bottom-6">
        {toasts.map((x) => <div key={x.id} className={clsx("pointer-events-auto flex max-w-md animate-[pop_.22s_var(--ease-out)] items-center gap-4 rounded-md px-4 py-3 text-[14px] shadow-lift", x.bad ? "bg-bad text-white" : "bg-ink text-paper")}>{x.text}{x.action && <button className="shrink-0 font-semibold underline underline-offset-4" onClick={() => { x.action!.run(); setToasts((l) => l.filter((y) => y.id !== x.id)); }}>{x.action.label}</button>}</div>)}
      </div>
    </Ui.Provider>
  );
}
export const useUi = () => useContext(Ui)!;

export function PageHead({ title, sub, children }: { title: ReactNode; sub?: ReactNode; children?: ReactNode }) {
  return <header className="mb-7 flex flex-wrap items-end justify-between gap-x-6 gap-y-4 md:mb-9"><div className="min-w-0"><h1 className="display text-[2.35rem] md:text-[3.1rem]">{title}</h1>{sub && <p className="mt-2 max-w-[56ch] text-soft">{sub}</p>}</div>{children && <div className="flex flex-wrap items-center gap-2">{children}</div>}</header>;
}
export function Empty({ art, title, children, action }: { art?: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return <div className="stitch-box rise mx-auto flex w-full flex-col items-center rounded-lg px-6 py-14 text-center">{art}<h2 className="display mt-5 text-[1.7rem]">{title}</h2>{children && <div className="mt-2 max-w-[44ch] text-soft">{children}</div>}{action && <div className="mt-6 flex flex-wrap justify-center gap-2">{action}</div>}</div>;
}
/** Line drawings for the empty states. */
export function Hanger({ className = "w-28" }: { className?: string }) {
  return <svg viewBox="0 0 120 70" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" className={clsx("text-ink/70", className)} aria-hidden><path d="M54 14a6.500 6.500 0 1 1 9 6c-2.500 1-3 2.500-3 5" /><path d="M60 25 12 54c-4 2.500-2.500 7 2 7h92c4.500 0 6-4.500 2-7L60 25Z" /><path d="M20 66h80" stroke="var(--color-chalk)" strokeDasharray="5 4" /></svg>;
}
export const SectionTitle = ({ children, href, link }: { children: ReactNode; href?: string; link?: string }) => <div className="mb-4 flex items-baseline justify-between gap-4"><h2 className="text-[17px] font-semibold tracking-[-0.01em]">{children}</h2>{href && <Link href={href} className="text-[13px] text-soft underline-offset-4 hover:text-ink hover:underline">{link}</Link>}</div>;
