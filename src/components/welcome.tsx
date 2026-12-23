"use client";
import { useState } from "react";
import { api, messageOf } from "@/lib/api";
import { CURRENCIES, OCCASIONS } from "@/lib/domain";
import { AestheticPicker, ColorPicker, flip, PlacePicker, type Place } from "./prefs";
import { useTimezoneCookie, Wordmark } from "./shell";
import { Button, Chip, Field, useUi } from "./ui";

export function Welcome({ name }: { name: string }) {
  useTimezoneCookie();
  const { toast } = useUi();
  const [step, setStep] = useState(0), [busy, setBusy] = useState(false);
  const [p, setP] = useState({ aesthetics: [] as string[], lovedColors: [] as string[], avoidedColors: [] as string[], occasions: [] as string[], currency: "INR" });
  const [place, setPlace] = useState<Place>({ place: null, latitude: null, longitude: null });
  const done = async (to: string) => { setBusy(true); try { await api("profile", { method: "PATCH", json: { ...p, ...place, onboarded: true } }); location.assign(to); } catch (e) { toast(messageOf(e), { bad: true }); setBusy(false); } };
  const steps = [
    { title: `Hello, ${name.split(" ")[0]}. How do you like to dress?`, sub: "Pick as many as feel like you. It gives the stylist a starting point.", body: <AestheticPicker value={p.aesthetics} onChange={(aesthetics) => setP({ ...p, aesthetics })} /> },
    { title: "Which colours are yours?", sub: "Tap once for a colour you love, twice for one you avoid.", body: <ColorPicker loved={p.lovedColors} avoided={p.avoidedColors} onChange={(lovedColors, avoidedColors) => setP({ ...p, lovedColors, avoidedColors })} /> },
    { title: "Where and what do you dress for?", sub: "Your city brings in the weather.", body: <div className="grid gap-8"><PlacePicker value={place} onChange={setPlace} /><fieldset><legend className="mb-2 text-[13px] font-medium">Usual occasions</legend><div className="flex flex-wrap gap-2">{OCCASIONS.map((o) => <Chip key={o} on={p.occasions.includes(o)} onClick={() => setP({ ...p, occasions: flip(p.occasions, o) })}>{o}</Chip>)}</div></fieldset><Field label="Currency for prices">{(x) => <select {...x} className="field w-32" value={p.currency} onChange={(e) => setP({ ...p, currency: e.target.value })}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select>}</Field></div> },
  ];
  const s = steps[step], last = step === steps.length - 1;
  return (
    <div className="mx-auto flex min-h-dvh max-w-5xl flex-col px-5 py-7 sm:px-10">
      <header className="flex items-center justify-between"><Wordmark className="text-[1.75rem]" /><button type="button" disabled={busy} onClick={() => done("/dashboard")} className="text-[14px] text-soft underline-offset-4 hover:text-ink hover:underline">Skip for now</button></header>
      <main key={step} className="rise flex-1 py-12 sm:py-16"><div role="progressbar" aria-label="Setup" aria-valuemin={1} aria-valuemax={3} aria-valuenow={step + 1} className="mb-8 h-[1.5px] w-full bg-line"><div className="stitch h-full transition-[width] duration-500" style={{ width: `${((step + 1) / steps.length) * 100}%` }} /></div><h1 className="display max-w-[20ch] text-[2.4rem] sm:text-[3.4rem]">{s.title}</h1><p className="mt-3 mb-9 text-soft">{s.sub}</p>{s.body}</main>
      <footer className="sticky bottom-0 flex justify-between gap-3 border-t border-line bg-wall py-4">{step ? <Button look="quiet" onClick={() => setStep(step - 1)}>Back</Button> : <span />}{last ? <div className="flex gap-2"><Button look="line" busy={busy} onClick={() => done("/dashboard")} className="max-sm:hidden">Go to dashboard</Button><Button busy={busy} onClick={() => done("/closet/add")}>Add my first pieces</Button></div> : <Button onClick={() => setStep(step + 1)}>Continue</Button>}</footer>
    </div>
  );
}
