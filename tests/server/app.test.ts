/** The iPhone app's side of the server: consent for the AI model, and the two answers its screens are built from. */
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { beforeAll, beforeEach, expect, it, vi } from "vitest";
process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), "digirobe-app-"));
process.env.WEATHER = "off";
delete process.env.DATABASE_URL;
const sent = { headers: new Map<string, string>(), cookies: new Map<string, string>() };
vi.mock("next/headers", () => ({
  headers: async () => ({ get: (k: string) => sent.headers.get(k) ?? null }),
  cookies: async () => ({ get: (k: string) => (sent.cookies.has(k) ? { value: sent.cookies.get(k) } : undefined), set: (k: string, v: string) => sent.cookies.set(k, v), delete: (k: string) => sent.cookies.delete(k) }),
}));
vi.mock("react", async (real) => ({ ...(await real<object>()), cache: <T,>(f: T) => f }));
const { getDb, t } = await import("@/server/db");
const auth = await import("@/server/auth"), { createDemo } = await import("@/server/demo/seed"), { appState, appInsights } = await import("@/server/app-state"), { mayUseModel } = await import("@/server/stylist"), { loadProfile } = await import("@/server/closet"), { updateProfile } = await import("@/server/style"), accounts = await import("@/server/accounts");
const today = "2026-12-23";
let demo: string;
const bearer = (v?: string) => (v ? sent.headers.set("authorization", `Bearer ${v}`) : sent.headers.delete("authorization"));
beforeAll(async () => { await getDb(); demo = await createDemo(today); }, 60000);
beforeEach(() => { sent.headers.clear(); sent.cookies.clear(); });

it("signs the app in with a token and leaves cookies alone", async () => {
  const token = await auth.startAppSession(demo);
  expect(sent.cookies.size).toBe(0);
  expect(await auth.currentUser()).toBeNull();
  bearer(token); expect((await auth.currentUser())?.id).toBe(demo);
  await auth.endSession(); expect(await auth.currentUser()).toBeNull();
});
it("ignores the cookie when a token is sent, so a made-up token cannot borrow a browser", async () => {
  await auth.startSession(demo);
  expect((await auth.currentUser())?.id).toBe(demo);
  bearer("made-up"); expect(await auth.currentUser()).toBeNull();
});
it("keeps this phone signed in and signs others out after a password change", async () => {
  const [mine, other] = [await auth.startAppSession(demo), await auth.startAppSession(demo)];
  bearer(mine); await auth.endOtherSessions(demo); expect((await auth.currentUser())?.id).toBe(demo);
  bearer(other); expect(await auth.currentUser()).toBeNull();
});
it("sends nothing to the model from the app without a yes", async () => {
  process.env.ANTHROPIC_API_KEY = "test";
  const ask = async () => mayUseModel(await loadProfile(demo));
  expect(await ask()).toBe(true); bearer("x"); expect(await ask()).toBe(false);
  await updateProfile(demo, { aiConsent: true }); expect(await ask()).toBe(true);
  await updateProfile(demo, { aiConsent: false }); expect(await ask()).toBe(false); bearer(); expect(await ask()).toBe(false);
  delete process.env.ANTHROPIC_API_KEY; await updateProfile(demo, { aiConsent: true }); expect(await ask()).toBe(false);
});
it("answers the app's screens with the owner's pieces only", async () => {
  const user = { id: demo, name: "Noor", email: "x@example.com", isDemo: true };
  const s = await appState(user, today), i = await appInsights(user, today), own = new Set(s.items.map((x) => x.id));
  expect(s.items.length).toBeGreaterThan(40); expect(JSON.stringify(s)).not.toContain("passwordHash"); expect(s.weather[today]).toBeTruthy();
  expect(i.ideas.length).toBeGreaterThan(0); expect(i.ideas.flatMap((x) => x.itemIds).every((x) => own.has(x))).toBe(true); expect(i.stats.weekly).toHaveLength(12);
});
it("forgets spent limits, which hold an address", async () => {
  const db = await getDb();
  await db.insert(t.rateLimits).values({ key: "signin:old@example.com", count: 1, resetAt: new Date(Date.now() - 1000) });
  await auth.startAppSession(demo);
  expect((await db.select().from(t.rateLimits)).some((r) => r.key.includes("old@"))).toBe(false);
  expect(accounts.signInInput.safeParse({ email: "bad", password: "x" }).success).toBe(false);
});
