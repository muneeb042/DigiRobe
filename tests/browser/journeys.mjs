/**
 * Walks the main journeys in a real browser against a running copy of the app:
 * register, onboard, upload, build and save an outfit, ask the stylist, plan a
 * day, log a wear, buy a wish, and check that a second account sees none of it.
 *
 *   npm i --no-save playwright-core
 *   CHROME_PATH=/path/to/chrome BASE=http://localhost:3000 PHOTOS=folder node tests/browser/journeys.mjs [desktop|tablet|phone]
 *
 * PHOTOS needs three JPGs: a shirt, a pair of jeans (with "jeans" in the name) and shoes.
 */
import assert from "node:assert/strict";
import { mkdirSync, readdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";

const BASE = process.env.BASE ?? "http://localhost:3000", size = process.argv[2] ?? "desktop", shots = process.env.SHOTS;
const VIEW = { desktop: { viewport: { width: 1440, height: 900 } }, tablet: { viewport: { width: 834, height: 1112 }, hasTouch: true }, phone: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } }[size];
const photos = readdirSync(process.env.PHOTOS).filter((f) => /\.jpe?g$/i.test(f)).map((f) => path.join(process.env.PHOTOS, f));
const jeans = photos.find((f) => /jeans/.test(f)), shirt = photos.find((f) => /shirt/.test(f)), shoes = photos.find((f) => /IMG_2041|shoes|boots/.test(f));
if (shots) mkdirSync(shots, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ["--no-sandbox"] });
const errors = [];
async function open() {
  const ctx = await browser.newContext({ ...VIEW, timezoneId: "Asia/Kolkata" });
  const page = await ctx.newPage();
  page.setDefaultTimeout(20000);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => { if (r.status() >= 500) errors.push(`${r.status()} ${r.url()}`); });
  return page;
}
const step = async (name, fn) => { const t = Date.now(); try { await fn(); console.log(`ok   ${name} (${Date.now() - t} ms)`); } catch (e) { console.log(`FAIL ${name}\n     ${e.message.split("\n").slice(0, 6).join("\n     ")}`); if (shots) await page.screenshot({ path: `${shots}/${size}-FAIL.png` }); await browser.close(); process.exit(1); } };
const snap = async (n) => { if (shots) { await page.waitForTimeout(500); await page.screenshot({ path: `${shots}/${size}-${n}.png` }); } };
const noOverflow = async () => assert.ok((await page.evaluate(() => document.documentElement.scrollWidth)) <= VIEW.viewport.width, `page is wider than the screen at ${page.url()}`);
const get = (p, u) => p.evaluate(async (u) => { const r = await fetch(u); return { status: r.status, body: r.headers.get("content-type")?.includes("json") ? await r.json() : null }; }, u);
const send = (p, u, method, body) => p.evaluate(async ([u, method, body]) => { const r = await fetch(u, { method, headers: { "content-type": "application/json" }, body: body && JSON.stringify(body) }); return { status: r.status, body: await r.json().catch(() => null) }; }, [u, method, body]);

const page = await open();
const email = `test-${Date.now()}-${size}@example.com`, password = "correct horse battery";
let items, outfit;

await step("registration rejects a weak password and a bad email", async () => {
  await page.goto(`${BASE}/signup`);
  await page.getByLabel("Your name").fill("Asha"); await page.getByLabel("Email").fill("nope"); await page.getByLabel("Password", { exact: true }).fill("short");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByText("Use at least 10 characters").first().waitFor(); await page.getByText("Enter a valid email address").first().waitFor();
});
await step("registration and onboarding", async () => {
  await page.getByLabel("Email").fill(email); await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL("**/welcome");
  await page.getByRole("button", { name: /^Minimal/ }).click(); await snap("welcome"); await noOverflow();
  await page.getByRole("button", { name: "Continue" }).click(); await page.getByRole("button", { name: /^Navy/ }).click(); await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Work", exact: true }).click(); await page.getByRole("button", { name: "Add my first pieces" }).click();
  await page.waitForURL("**/closet/add");
});
await step("empty states before anything is added", async () => {
  for (const [p, t] of [["dashboard", "fill the rail"], ["closet", "empty rail"], ["studio", "No outfits yet"], ["stylist", "Nothing to style"], ["calendar", "Nothing planned"], ["analytics", "Numbers need clothes"], ["wishlist", "Thinking of buying"]]) { await page.goto(`${BASE}/${p}`); await page.getByText(t).waitFor(); await noOverflow(); if (p === "dashboard") await snap("empty-dashboard"); }
});
await step("upload three photos, with backgrounds removed and colours read", async () => {
  await page.goto(`${BASE}/closet/add`);
  await page.getByTestId("photo-input").setInputFiles([shirt, jeans, shoes]);
  await page.getByText(/colour was read|filled this in/).waitFor({ timeout: 90000 });
  await snap("add-pieces"); await noOverflow();
  assert.equal(await page.getByLabel("What is it?").inputValue(), "Shirt");
  await page.getByLabel("Name", { exact: true }).fill("Blue oxford"); await page.getByLabel(/^Price/).fill("2490.50");
  await page.getByRole("button", { name: "Save and next" }).click();
  await page.waitForFunction(() => document.querySelector("select")?.value === "Jeans", null, { timeout: 60000 });
  await page.getByRole("button", { name: "Save and next" }).click();
  await page.waitForFunction(() => document.querySelector("select")?.value === "", null, { timeout: 60000 });
  await page.getByRole("button", { name: /Save to closet/ }).click(); await page.getByText("Choose what kind of piece this is").waitFor();
  await page.getByLabel("What is it?").selectOption("Boots"); await page.getByRole("button", { name: "Save to closet" }).click();
  await page.waitForURL("**/closet"); await page.getByRole("button", { name: "Open Blue oxford" }).waitFor(); await snap("closet-three");
  items = (await get(page, "/api/items")).body;
  assert.equal(items.length, 3); assert.equal(items.find((i) => i.name === "Blue oxford").price, 249050);
  console.log("     colours read:", items.map((i) => `${i.subtype} ${i.colorName}`).join(", "));
});
await step("search, open, edit and favourite a piece", async () => {
  await page.getByPlaceholder("Search by name").fill("oxford"); await page.getByRole("button", { name: /^Open / }).nth(1).waitFor({ state: "detached" });
  await page.getByRole("button", { name: "Open Blue oxford" }).click(); await page.getByRole("button", { name: "Edit" }).click();
  await page.getByLabel("Brand").fill("Field & Loom"); await page.getByRole("button", { name: "Save changes" }).click(); await page.getByText("Saved", { exact: true }).waitFor();
  await page.getByRole("dialog").getByRole("button", { name: "Add to favourites" }).click(); await page.getByRole("dialog").getByRole("button", { name: "Remove from favourites" }).waitFor(); await snap("item");
  const it = (await get(page, "/api/items")).body.find((i) => i.name === "Blue oxford"); assert.equal(it.brand, "Field & Loom"); assert.equal(it.price, 249050); assert.equal(it.favourite, true);
});
await step("build an outfit by dragging, then save it", async () => {
  await page.goto(`${BASE}/studio/new`);
  const canvas = page.getByTestId("canvas"), box = await canvas.boundingBox();
  const tile = await page.getByRole("button", { name: "Add Blue oxford" }).boundingBox();
  if (size === "desktop") { await page.mouse.move(tile.x + 30, tile.y + 30); await page.mouse.down(); await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.3, { steps: 8 }); await page.mouse.up(); }
  else await page.getByRole("button", { name: "Add Blue oxford" }).tap();
  await page.locator('[data-piece="Blue oxford"]').waitFor();
  for (const it of items.filter((i) => i.name !== "Blue oxford")) { const add = page.getByRole("button", { name: `Add ${it.name}`, exact: true }); await (size === "desktop" ? add.click() : add.tap()); await add.waitFor({ state: "detached" }); }
  await page.getByRole("button", { name: /^Add / }).first().waitFor({ state: "detached" });
  const piece = page.locator('[data-piece="Blue oxford"]'); const a = await piece.boundingBox();
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 3); await page.mouse.down(); await page.mouse.move(a.x + a.width / 2 + 25, a.y + a.height / 3 + 30, { steps: 5 }); await page.mouse.up();
  const b = await piece.boundingBox(); assert.ok(b.x - a.x > 10 && b.y - a.y > 15, "the piece did not move");
  await page.getByRole("button", { name: "Bigger" }).click(); assert.ok((await piece.boundingBox()).width > b.width, "the piece did not grow");
  await page.getByRole("button", { name: "Undo" }).click(); await snap("canvas"); await noOverflow();
  await page.getByLabel("Outfit name").fill("Test drive"); await page.getByRole("button", { name: "Save", exact: true }).click(); await page.waitForURL("**/studio?new=*");
  await page.getByRole("heading", { name: "Test drive" }).waitFor();
  outfit = (await get(page, "/api/outfits")).body[0]; assert.equal(outfit.pieces.length, 3);
});
await step("duplicate and delete an outfit", async () => {
  await page.getByRole("button", { name: "More for Test drive" }).click(); await page.getByRole("menuitem", { name: "Duplicate" }).click(); await page.getByRole("heading", { name: "Test drive copy" }).waitFor();
  await page.getByRole("button", { name: "More for Test drive copy" }).click(); await page.getByRole("menuitem", { name: "Delete" }).click(); await page.getByRole("button", { name: "Delete outfit" }).click(); await page.getByRole("heading", { name: "Test drive copy" }).waitFor({ state: "detached" });
});
await step("the stylist answers with owned pieces only", async () => {
  await page.goto(`${BASE}/stylist`); await page.getByLabel("Ask the stylist").fill("Suggest five smart-casual outfits using my existing clothes."); await page.getByRole("button", { name: "Send" }).click();
  await page.getByTestId("look-card").first().waitFor({ timeout: 90000 }); await snap("stylist"); await noOverflow();
  const r = await send(page, "/api/stylist", "POST", { text: "What should I buy?" }); const mine = new Set(items.map((i) => i.id));
  assert.ok(r.body.message.payload.outfits.every((o) => o.itemIds.every((i) => mine.has(i))));
  await page.getByRole("button", { name: "More like this" }).first().click(); await page.getByText("Noted. More like this.").waitFor();
});
await step("plan the outfit, wear it today, and see the counts change", async () => {
  await page.goto(`${BASE}/calendar`); await page.getByRole("button", { name: "Plan outfit" }).click();
  await page.getByRole("radio", { name: /Test drive/ }).click(); await page.getByRole("button", { name: "Tomorrow" }).click(); await snap("plan"); await page.getByRole("button", { name: "Add to calendar" }).click(); await page.getByText(/Planned for/).waitFor();
  await page.getByRole("button", { name: "Plan outfit" }).click(); await page.getByRole("radio", { name: /Test drive/ }).click();
  await page.getByText(/The same outfit planned/).waitFor(); await page.getByRole("button", { name: "Wearing it now" }).click(); await page.getByText("Logged as worn").waitFor();
  assert.deepEqual((await get(page, "/api/items")).body.map((i) => i.wears), [1, 1, 1]);
  for (const v of ["day", "week", "month", "history"]) { await page.getByRole("tab", { name: v }).click(); await noOverflow(); }
  await page.goto(`${BASE}/analytics`); await page.getByText("1 wears").first().waitFor(); await noOverflow();
});
await step("add a wish, get a verdict, and buy it", async () => {
  await page.goto(`${BASE}/wishlist`); await page.getByRole("button", { name: "Add a wish" }).first().click();
  await page.getByLabel("What is it?").selectOption("Shirt"); await page.getByLabel("Name", { exact: true }).fill("Another blue shirt"); await page.getByRole("button", { name: "Light blue", exact: true }).click(); await page.getByLabel(/^Price/).fill("1999");
  await page.getByRole("button", { name: "Add and check" }).click(); await page.getByText(/^(Worth it|Think it over|Skip it)$/).last().waitFor(); await snap("verdict");
  await page.getByRole("button", { name: "I bought it" }).click(); await page.getByRole("button", { name: "Add to closet" }).click(); await page.getByText("It is in your closet now").waitFor();
  assert.equal((await get(page, "/api/items")).body.length, 4);
});
await step("a second account sees nothing of the first", async () => {
  const other = await open(); await other.goto(`${BASE}/signup`);
  await other.getByLabel("Your name").fill("Bilal"); await other.getByLabel("Email").fill(`b-${email}`); await other.getByLabel("Password", { exact: true }).fill(password); await other.getByRole("button", { name: "Create account" }).click(); await other.waitForURL("**/welcome");
  assert.deepEqual((await get(other, "/api/items")).body, []); assert.deepEqual((await get(other, "/api/outfits")).body, []);
  const item = items.find((i) => i.imageId);
  assert.equal((await get(page, `/api/images/${item.imageId}`)).status, 200);
  const no = [await get(other, `/api/images/${item.imageId}`), await get(other, `/api/images/${item.originalImageId}`), await send(other, `/api/items/${item.id}`, "PATCH", { name: "Mine now" }), await send(other, `/api/items/${item.id}`, "DELETE"), await send(other, `/api/outfits/${outfit.id}`, "DELETE"), await send(other, `/api/outfits/${outfit.id}/duplicate`, "POST")];
  assert.deepEqual(no.map((r) => r.status), [404, 404, 404, 404, 404, 404]);
  const placed = { itemId: item.id, x: 0.5, y: 0.5, w: 0.3, rotation: 0, z: 0 };
  assert.equal((await send(other, "/api/outfits", "POST", { name: "x", pieces: [placed] })).status, 422);
  assert.equal((await send(other, "/api/items", "POST", { name: "x", subtype: "Shirt", colorName: "Blue", colorHex: "#2f62b5", formality: 3, warmth: 1, imageId: item.imageId })).status, 422);
  assert.equal((await send(other, "/api/calendar", "POST", { day: "2026-12-30", outfitId: outfit.id })).status, 404);
  assert.equal((await send(other, "/api/stylist/feedback", "POST", { itemIds: [item.id], verdict: 1 })).status, 422);
  const anon = await open(); await anon.goto(`${BASE}/`); assert.equal((await get(anon, `/api/images/${item.imageId}`)).status, 401); assert.equal((await get(anon, "/api/items")).status, 401);
  await anon.goto(`${BASE}/closet`); await anon.waitForURL("**/signin");
  assert.equal((await send(other, "/api/account", "DELETE", { password })).status, 200);
});
await step("sign out, sign in again, and delete the account", async () => {
  await page.goto(`${BASE}/settings`); await noOverflow(); await page.getByRole("button", { name: "Sign out" }).last().click(); await page.waitForURL(`${BASE}/`);
  await page.goto(`${BASE}/signin`); await page.getByLabel("Email").fill(email); await page.getByLabel("Password", { exact: true }).fill("wrong password!"); await page.getByRole("button", { name: "Sign in" }).click(); await page.getByText("do not match an account").waitFor();
  await page.getByLabel("Password", { exact: true }).fill(password); await page.getByRole("button", { name: "Sign in" }).click(); await page.waitForURL("**/dashboard");
  await page.goto(`${BASE}/settings`); await page.getByRole("button", { name: "Delete account" }).click(); await page.getByLabel("Your password").fill(password); await page.getByRole("button", { name: "Delete everything" }).click(); await page.waitForURL(`${BASE}/`);
  assert.equal((await get(page, "/api/items")).status, 401);
});
await browser.close();
assert.deepEqual(errors, [], "page or server errors");
console.log(`All journeys passed on ${size}.`);
