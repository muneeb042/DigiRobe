"use client";
import clsx from "clsx";
import { ArrowUp, History, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api, messageOf } from "@/lib/api";
import { COLORS, type ColorFamily } from "@/lib/color";
import { signature } from "@/lib/styling/taste";
import type { DayWeather, StylistPayload } from "@/lib/types";
import { useData } from "./data";
import { LookCard } from "./look-card";
import { Button, Dialog, Empty, Hanger, IconButton, LinkButton, Swatch, useUi } from "./ui";
import { WeatherChip } from "./weather";

type Msg = { id: string; role: "user" | "assistant"; content: string; payload: StylistPayload | null };
const STARTERS = ["Suggest five smart-casual outfits using my existing clothes", "What should I wear today?", "Something for a dinner on a cold evening", "Use pieces I have not worn lately", "What is missing from my wardrobe?"];

export function Stylist({ chats, weather, reactions }: { chats: { id: string; title: string }[]; weather: DayWeather; reactions: { signature: string; verdict: number }[] }) {
  const { items, services, refresh, user } = useData();
  const { toast, confirm } = useUi();
  const params = useSearchParams();
  const [chatId, setChat] = useState<string | undefined>(), [msgs, setMsgs] = useState<Msg[]>([]), [text, setText] = useState(params.get("q") ?? ""), [busy, setBusy] = useState(false), [loading, setLoading] = useState(false), [old, setOld] = useState(false);
  const end = useRef<HTMLDivElement>(null), box = useRef<HTMLTextAreaElement>(null);
  const verdicts = new Map(reactions.map((r) => [r.signature, r.verdict]));
  const lastRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (busy) end.current?.scrollIntoView({ block: "end", behavior: "smooth" }); else if (msgs.length) lastRef.current?.scrollIntoView({ block: "start", behavior: "smooth" }); }, [msgs.length, busy]);

  async function ask(q: string) {
    q = q.trim();
    if (!q || busy) return;
    const mine: Msg = { id: crypto.randomUUID(), role: "user", content: q, payload: null };
    setMsgs((m) => [...m, mine]); setText(""); setBusy(true);
    try {
      const r = await api<{ chatId: string; message: Msg }>("stylist", { json: { text: q, chatId } });
      setChat(r.chatId); setMsgs((m) => [...m, r.message]); refresh();
    } catch (e) { toast(messageOf(e), { bad: true }); setMsgs((m) => m.filter((x) => x.id !== mine.id)); setText(q); }
    setBusy(false);
  }
  const openChat = async (id: string) => { setOld(false); setLoading(true); try { setMsgs(await api<Msg[]>(`stylist/${id}`)); setChat(id); } catch (e) { toast(messageOf(e), { bad: true }); } setLoading(false); };
  const fresh = () => { setChat(undefined); setMsgs([]); box.current?.focus(); };
  if (!items.length) return <Empty art={<Hanger />} title="Nothing to style yet" action={<LinkButton href="/closet/add">Add clothes</LinkButton>}>The stylist only works with clothes you own. A top, a bottom and a pair of shoes are enough to start.</Empty>;
  return (
    <div className="mx-auto flex min-h-[calc(100dvh-14rem)] max-w-3xl flex-col md:min-h-[calc(100dvh-7rem)]">
      <header className="mb-6 flex items-center gap-2"><h1 className="display flex-1 text-[2.35rem] md:text-[3.1rem]">AI stylist</h1>{chats.length > 0 && <Button size="sm" look="quiet" onClick={() => setOld(true)}><History className="size-4" aria-hidden />Earlier</Button>}{msgs.length > 0 && <Button size="sm" look="line" onClick={fresh}><Plus className="size-4" aria-hidden />New</Button>}</header>
      <div className="flex-1" aria-live="polite">
        {loading ? <div className="skeleton h-40 rounded-md" role="status" aria-label="Loading conversation" /> : !msgs.length ? (
          <div className="rise py-6"><p className="display max-w-[20ch] text-[1.9rem] sm:text-[2.3rem]">What are you getting dressed for, {user.name.split(" ")[0]}?</p><p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-soft">Working with your {items.filter((i) => i.status === "available").length} available pieces and today’s weather <WeatherChip w={weather} /></p>
            <ul className="mt-8 grid gap-px">{STARTERS.map((s) => <li key={s}><button type="button" onClick={() => ask(s)} className="group flex w-full items-center justify-between gap-4 border-b border-line py-3.5 text-left hover:border-ink"><span>{s}</span><ArrowUp className="size-4 rotate-45 text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-chalk" aria-hidden /></button></li>)}</ul>
          </div>
        ) : <div className="grid gap-7 pb-6">{msgs.map((m, i) => m.role === "user" ? <div key={m.id} ref={i === msgs.length - (busy ? 1 : 2) ? lastRef : undefined} className="scroll-mt-4 justify-self-end rounded-lg bg-ink px-4 py-2.5 text-paper max-w-[85%]">{m.content}</div> : (
          <div key={m.id} className="rise">
            <p className="max-w-[60ch] text-[16px]">{m.content}</p>
            {m.payload && <p className={clsx("mt-1.5 text-[13px]", m.payload.note ? "text-warn" : "text-faint")}>{m.payload.engine === "claude" ? "Styled by Claude, checked against your closet." : "Styled by DigiRobe’s built-in rules, not an AI model."} {m.payload.note}</p>}
            {!!m.payload?.outfits.length && <div className="mt-5 grid gap-5">{m.payload.outfits.map((o) => <LookCard key={signature(o.itemIds)} idea={o} verdict={verdicts.get(signature(o.itemIds)) ?? 0} />)}</div>}
            {!!m.payload?.purchases.length && <section className="stitch-box mt-5 rounded-md p-4 sm:p-5"><h3 className="flex items-center gap-2 font-semibold"><ShoppingBag className="size-4.5" strokeWidth={1.7} aria-hidden />Not in your closet: ideas to buy</h3><ul className="mt-3 grid gap-3">{m.payload.purchases.map((p) => <li key={p.name} className="flex items-start gap-3 text-[14px]"><Swatch hex={COLORS[p.color as ColorFamily] ?? "#999"} className="mt-1 size-4" /><span><b className="font-medium">{p.name}</b><span className="block text-soft">{p.why}</span></span></li>)}</ul><LinkButton href="/wishlist" size="sm" look="line" className="mt-4">Open wishlist</LinkButton></section>}
          </div>))}{busy && <div role="status" className="w-52"><span className="stitch block animate-[sew_.7s_linear_infinite] pb-2 text-soft">Going through your closet</span></div>}</div>}
        <div ref={end} className="h-px scroll-mb-40" />
      </div>
      <form onSubmit={(e) => { e.preventDefault(); void ask(text); }} className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-10 -mx-1 bg-gradient-to-t from-wall from-70% to-transparent px-1 pt-6 pb-2 md:bottom-0 md:pb-5">
        <div className="flex items-end gap-2 rounded-lg border border-line bg-paper p-1.5 focus-within:border-chalk"><textarea ref={box} aria-label="Ask the stylist" rows={1} value={text} maxLength={1000} placeholder={msgs.length ? "Something warmer, no jeans" : "Ask for an outfit"} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void ask(text); } }} className="field-sizing-content max-h-36 min-h-10 min-w-0 flex-1 resize-none bg-transparent px-3 py-2 focus:outline-none" /><Button type="submit" className="size-10! px-0!" disabled={!text.trim() || busy} aria-label="Send"><ArrowUp className="size-5" /></Button></div>
        {!services.claude && !msgs.length && <p className="mt-2 px-1 text-[13px] text-faint">No AI model is connected, so built-in styling rules answer. They understand occasions, weather, colours and pieces by name.</p>}
      </form>
      <Dialog open={old} onClose={() => setOld(false)} title="Earlier conversations" side><ul>{chats.map((c) => <li key={c.id} className="flex items-center border-b border-line"><button type="button" onClick={() => openChat(c.id)} className="min-w-0 flex-1 truncate py-3.5 text-left hover:text-chalk">{c.title}</button><IconButton label={`Delete ${c.title}`} onClick={async () => { if (!(await confirm({ title: "Delete this conversation?", body: "Outfits you saved from it stay in your studio.", yes: "Delete", danger: true }))) return; try { await api(`stylist/${c.id}`, { method: "DELETE" }); if (c.id === chatId) fresh(); refresh(); } catch (e) { toast(messageOf(e), { bad: true }); } }}><Trash2 className="size-4" /></IconButton></li>)}</ul></Dialog>
    </div>
  );
}
