import "server-only";
import { and, eq, gte } from "drizzle-orm";
import { COLORS } from "@/lib/color";
import { addDays, monthGrid } from "@/lib/dates";
import { AESTHETICS, CATEGORIES, CURRENCIES, FITS, MATERIALS, OCCASIONS, PATTERNS, SEASONS, SUBTYPES } from "@/lib/domain";
import { wardrobeStats, weeklyWears } from "@/lib/stats";
import { findDuplicates, findGaps } from "@/lib/styling/shopping";
import type { SessionUser } from "./auth";
import { loadCloset, loadCollections, loadEntries, loadLooks, loadProfile } from "./closet";
import { getDb, t } from "./db";
import { env } from "./env";
import { loadBoards } from "./style";
import { loadChats, outfitForDay, styleContext } from "./stylist";
import { forecast } from "./weather";
import { loadWishes } from "./wishlist";

/** The words the forms use, sent along so the app never carries its own copy that can fall behind. */
export const vocabulary = {
  categories: CATEGORIES, subtypes: Object.entries(SUBTYPES).map(([name, s]) => ({ name, ...s })), colors: Object.entries(COLORS).map(([name, hex]) => ({ name, hex })),
  seasons: SEASONS, patterns: PATTERNS, fits: FITS, materials: MATERIALS, occasions: OCCASIONS, aesthetics: AESTHETICS.map(({ name, line }) => ({ name, line })), currencies: CURRENCIES,
};

/** Everything the app shows on its main tabs, in one answer that it also keeps for offline use. */
export async function appState(user: SessionUser, today: string) {
  const [items, looks, collections, profile, entries] = await Promise.all([loadCloset(user.id), loadLooks(user.id), loadCollections(user.id), loadProfile(user.id), loadEntries(user.id)]);
  const days = [...new Set([...monthGrid(today), ...Array.from({ length: 16 }, (_, i) => addDays(today, i))])];
  const { userId: _u, onboardedAt, ...rest } = profile;
  return {
    user: { name: user.name, email: user.email, isDemo: user.isDemo }, today, items, looks, collections, entries,
    profile: { ...rest, onboarded: !!onboardedAt }, weather: await forecast(profile, days), services: { model: !!env.anthropicKey }, vocabulary,
  };
}

/** The parts that take thinking: ideas, shopping advice, numbers and taste. Fetched after the state, so the app opens quickly. */
export async function appInsights(user: SessionUser, today: string) {
  const db = await getDb();
  const s = await styleContext(user.id, today);
  const weather = (await forecast(s.profile, [today]))[today];
  const [ideas, wishes, boards, chats, wearDays] = await Promise.all([
    outfitForDay(user.id, today, today, weather, 4), loadWishes(user.id, today), loadBoards(user.id), loadChats(user.id),
    db.select({ day: t.wears.day }).from(t.wears).where(and(eq(t.wears.userId, user.id), gte(t.wears.day, addDays(today, -100)))),
  ]);
  const owned = s.pieces.filter((_, i) => s.closet[i].status !== "archived");
  const st = wardrobeStats(s.closet, today);
  const top = (m: Record<string, number>, sign: 1 | -1) => Object.entries(m).filter(([, v]) => v * sign > 0.12).sort((a, b) => (b[1] - a[1]) * sign).slice(0, 5).map(([k]) => k);
  const { taste } = s.ctx;
  return {
    ideas: ideas.map((i) => ({ title: i.title, itemIds: i.itemIds, why: i.why, occasion: s.profile.occasions[0] ?? "Everyday" })),
    wishes: wishes.map(({ result, ...w }) => ({ ...w, result: { ...result, combos: result.combos.map((c) => ({ title: c.title, itemIds: c.itemIds })) } })),
    gaps: findGaps(owned).map(({ key, title, why, suggestion }) => ({ key, title, why, suggestion })), duplicates: findDuplicates(owned).map((g) => g.map((p) => p.id)),
    boards, chats, reactions: s.reactions.map((r) => ({ signature: r.signature, verdict: r.verdict })),
    learned: { likes: s.reactions.filter((r) => r.verdict > 0).length, dislikes: s.reactions.filter((r) => r.verdict < 0).length, colors: top(taste.colors, 1), notColors: top(taste.colors, -1), types: top(taste.subtypes, 1), notTypes: top(taste.subtypes, -1) },
    stats: {
      total: st.total, unpriced: st.unpriced, paid: st.paid, value: st.value, average: st.average, active: st.active, categories: st.categories, colors: st.colors,
      perWear: st.perWear.slice(0, 5).map((p) => ({ itemId: p.item.id, cost: p.cost })), costly: st.perWear.slice(-5).reverse().map((p) => ({ itemId: p.item.id, cost: p.cost })),
      most: st.most.map((i) => i.id), resting: st.resting.slice(0, 8).map((i) => i.id), weekly: weeklyWears(wearDays.map((w) => w.day), today),
    },
  };
}
