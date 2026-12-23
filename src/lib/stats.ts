import { COLORS, type ColorFamily } from "./color";
import { daysBetween, weekStart, addDays } from "./dates";
import { CATEGORIES } from "./domain";
import type { Garment } from "./types";

/** A plain resale guess: 35% off by the end of year one, then 15% a year. The page states this rule. */
export function estimateValue(price: number, boughtOn: string | null, addedOn: string, today: string) {
  const years = Math.max(0, daysBetween(boughtOn ?? addedOn, today)) / 365;
  return Math.round(price * (years < 1 ? 1 - 0.35 * years : 0.65 * 0.85 ** (years - 1)));
}
export function wardrobeStats(all: Garment[], today: string) {
  const items = all.filter((i) => i.status !== "archived");
  const priced = items.filter((i) => i.price);
  const paid = priced.reduce((n, i) => n + i.price!, 0);
  const value = priced.reduce((n, i) => n + estimateValue(i.price!, i.purchasedOn, i.createdAt.slice(0, 10), today), 0);
  const wears = priced.reduce((n, i) => n + i.wears, 0);
  const recent = items.filter((i) => i.lastWorn && daysBetween(i.lastWorn, today) <= 90).length;
  const categories = CATEGORIES.map((c) => ({ name: c as string, n: items.filter((i) => i.category === c).length })).filter((c) => c.n).sort((a, b) => b.n - a.n);
  const colors = Object.entries(items.reduce<Record<string, number>>((m, i) => ({ ...m, [i.colorName]: (m[i.colorName] ?? 0) + 1 }), {})).map(([name, n]) => ({ name, n, hex: COLORS[name as ColorFamily] })).sort((a, b) => b.n - a.n);
  const perWear = priced.filter((i) => i.wears).map((i) => ({ item: i, cost: Math.round(i.price! / i.wears) })).sort((a, b) => a.cost - b.cost);
  const byWear = [...items].sort((a, b) => b.wears - a.wears || a.name.localeCompare(b.name));
  // New pieces get a month before they count as neglected.
  const resting = items.filter((i) => daysBetween(i.createdAt.slice(0, 10), today) > 30 || i.priorWears).sort((a, b) => (a.lastWorn ?? "").localeCompare(b.lastWorn ?? "") || a.wears - b.wears);
  return { total: items.length, unpriced: items.length - priced.length, paid, value, average: wears ? Math.round(paid / wears) : null, active: items.length ? recent / items.length : 0, recent, categories, colors, perWear, most: byWear.filter((i) => i.wears).slice(0, 6), least: byWear.slice().reverse().slice(0, 6), resting };
}
export function weeklyWears(days: string[], today: string, weeks = 12) {
  const start = addDays(weekStart(today), -7 * (weeks - 1));
  return Array.from({ length: weeks }, (_, i) => { const from = addDays(start, i * 7), to = addDays(from, 6); return { from, to, n: days.filter((d) => d >= from && d <= to).length }; });
}
