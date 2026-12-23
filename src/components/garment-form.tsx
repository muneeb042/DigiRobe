"use client";
import { useData } from "./data";
import { Chip, Field, Swatch } from "./ui";
import { COLOR_NAMES, COLORS, type ColorFamily } from "@/lib/color";
import { CATEGORIES, FITS, FORMALITY, MATERIALS, PATTERNS, SEASONS, SUBTYPES, subtypesOf, WARMTH } from "@/lib/domain";
import { parseMoney, plainMoney } from "@/lib/money";
import type { Garment } from "@/lib/types";

export type GarmentValues = {
  name: string; subtype: string; colorName: string; colorHex: string; accents: string[]; brand: string; size: string; material: string; pattern: string; fit: string;
  formality: number; warmth: number; seasons: string[]; notes: string; priceText: string; purchasedOn: string; priorWears: string;
};
export const blankGarment = (): GarmentValues => ({ name: "", subtype: "", colorName: "Grey", colorHex: COLORS.Grey, accents: [], brand: "", size: "", material: "", pattern: "Solid", fit: "Regular", formality: 3, warmth: 1, seasons: [...SEASONS], notes: "", priceText: "", purchasedOn: "", priorWears: "" });
export const fromGarment = (g: Garment, currency: string): GarmentValues => ({ ...g, priceText: plainMoney(g.price, currency), purchasedOn: g.purchasedOn ?? "", priorWears: String(g.priorWears || "") });
/** What the API expects, from what the form holds. */
export function toPayload(v: GarmentValues, currency: string) {
  const { priceText, purchasedOn, priorWears, name, subtype, colorName, colorHex, accents, brand, size, material, pattern, fit, formality, warmth, seasons, notes } = v;
  return { name: name.trim() || (subtype ? `${colorName} ${subtype.toLowerCase()}` : ""), subtype, colorName, colorHex, accents, brand, size, material, pattern, fit, formality, warmth, seasons, notes, price: parseMoney(priceText, currency), purchasedOn: purchasedOn || null, priorWears: Math.max(0, Math.round(Number(priorWears) || 0)) };
}

export function GarmentForm({ v, set, errors = {}, wish }: { v: GarmentValues; set: (p: Partial<GarmentValues>) => void; errors?: Record<string, string>; wish?: boolean }) {
  const { profile } = useData();
  return (
    <div className="grid gap-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="What is it?" error={errors.subtype}>{(p) => (
          <select {...p} className="field" value={v.subtype} onChange={(e) => { const s = SUBTYPES[e.target.value]; set({ subtype: e.target.value, ...(s ? { formality: s.formality, warmth: s.warmth } : {}) }); }}>
            <option value="" disabled>Choose a type</option>{CATEGORIES.map((c) => <optgroup key={c} label={c}>{subtypesOf(c).map((s) => <option key={s}>{s}</option>)}</optgroup>)}
          </select>)}</Field>
        <Field label="Name" error={errors.name}>{(p) => <input {...p} className="field" value={v.name} maxLength={80} placeholder={v.subtype ? `${v.colorName} ${v.subtype.toLowerCase()}` : "Navy linen shirt"} onChange={(e) => set({ name: e.target.value })} />}</Field>
      </div>
      <fieldset><legend className="mb-2 text-[13px] font-medium">Colour <span className="font-normal text-faint">{v.colorName}</span></legend>
        <div className="flex flex-wrap items-center gap-1.5">
          {COLOR_NAMES.map((c) => <button key={c} type="button" title={c} aria-label={c} aria-pressed={v.colorName === c} onClick={() => set({ colorName: c, colorHex: COLORS[c as ColorFamily] })} className={`grid size-9 place-items-center rounded-full border-[1.5px] ${v.colorName === c ? "border-chalk" : "border-transparent hover:border-ink/25"}`}><span className="size-6 rounded-full ring-1 ring-ink/15 ring-inset" style={{ background: v.colorName === c ? v.colorHex : COLORS[c as ColorFamily] }} /></button>)}
        </div>{v.accents.length > 0 && <p className="mt-2 flex items-center gap-2 text-[13px] text-faint">With accents {v.accents.map((a) => <button key={a} type="button" aria-label={`Remove accent ${a}`} title="Remove" onClick={() => set({ accents: v.accents.filter((x) => x !== a) })}><Swatch hex={a} className="size-4.5" /></button>)}</p>}</fieldset>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <Field label="Brand" optional>{(p) => <input {...p} className="field" value={v.brand} maxLength={60} onChange={(e) => set({ brand: e.target.value })} />}</Field>
        {!wish && <Field label="Size" optional>{(p) => <input {...p} className="field" value={v.size} maxLength={20} onChange={(e) => set({ size: e.target.value })} />}</Field>}
        <Field label={`Price, ${profile.currency}`} optional error={errors.price}>{(p) => <input {...p} className="field tabular-nums" inputMode="decimal" value={v.priceText} onChange={(e) => set({ priceText: e.target.value.replace(/[^\d.]/g, "") })} />}</Field>
        <Field label="Material">{(p) => <select {...p} className="field" value={v.material} onChange={(e) => set({ material: e.target.value })}><option value="">Not sure</option>{MATERIALS.map((m) => <option key={m}>{m}</option>)}</select>}</Field>
        <Field label="Pattern">{(p) => <select {...p} className="field" value={v.pattern} onChange={(e) => set({ pattern: e.target.value })}>{PATTERNS.map((m) => <option key={m}>{m}</option>)}</select>}</Field>
        <Field label="Fit">{(p) => <select {...p} className="field" value={v.fit} onChange={(e) => set({ fit: e.target.value })}>{FITS.map((m) => <option key={m}>{m}</option>)}</select>}</Field>
      </div>
      <fieldset><legend className="mb-2 text-[13px] font-medium">Seasons</legend><div className="flex flex-wrap gap-2">{SEASONS.map((s) => <Chip key={s} on={v.seasons.includes(s)} onClick={() => set({ seasons: v.seasons.includes(s) ? v.seasons.filter((x) => x !== s) : SEASONS.filter((x) => x === s || v.seasons.includes(x)) })}>{s}</Chip>)}</div></fieldset>
      <fieldset><legend className="mb-2 text-[13px] font-medium">How dressy</legend><div className="flex flex-wrap gap-2">{FORMALITY.slice(1).map((f, i) => <Chip key={f} on={v.formality === i + 1} onClick={() => set({ formality: i + 1 })}>{f}</Chip>)}</div></fieldset>
      <fieldset><legend className="mb-2 text-[13px] font-medium">How warm</legend><div className="flex flex-wrap gap-2">{WARMTH.map((f, i) => <Chip key={f} on={v.warmth === i} onClick={() => set({ warmth: i })}>{f}</Chip>)}</div></fieldset>
      {!wish && <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Bought on" optional error={errors.purchasedOn}>{(p) => <input {...p} type="date" className="field" value={v.purchasedOn} onChange={(e) => set({ purchasedOn: e.target.value })} />}</Field>
        <Field label="Worn before now" optional hint="A rough count helps cost per wear.">{(p) => <input {...p} className="field" inputMode="numeric" value={v.priorWears} onChange={(e) => set({ priorWears: e.target.value.replace(/\D/g, "").slice(0, 4) })} />}</Field>
      </div>}
      <Field label="Notes" optional>{(p) => <textarea {...p} rows={3} className="field" maxLength={1000} value={v.notes} onChange={(e) => set({ notes: e.target.value })} />}</Field>
    </div>
  );
}
