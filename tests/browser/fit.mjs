/**
 * Checks that nothing is cut off at the edges: no page is wider than the screen,
 * and no picture reaches past the screen or past the frame that clips it.
 *
 *   CHROME_PATH=/path/to/chrome BASE=http://localhost:3000 node tests/browser/fit.mjs [widths...]
 */
import { chromium } from "playwright-core";
const BASE = process.env.BASE ?? "http://localhost:3000", shots = process.env.SHOTS;
const widths = process.argv.slice(2).map(Number); if (!widths.length) widths.push(320, 360, 390, 600, 834, 1024, 1280, 1440, 1920, 2560);
const PUBLIC = ["", "signin", "signup"], APP = ["dashboard", "closet", "closet/add", "studio", "studio/new", "stylist", "calendar", "calendar?view=week", "calendar?view=day", "calendar?view=history", "analytics", "wishlist", "style", "settings"];
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ["--no-sandbox"] });
const first = await browser.newPage(); await first.goto(`${BASE}/signup`); await first.getByRole("button", { name: /demo/i }).click(); await first.waitForURL("**/dashboard");
const storageState = await first.context().storageState(); let bad = 0;
const check = () => {
  const out = [], wide = document.documentElement.clientWidth;
  if (document.documentElement.scrollWidth > wide) out.push(`page is ${document.documentElement.scrollWidth - wide}px wider than the screen`);
  const scrolls = (e) => { for (let p = e.parentElement; p; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowX)) return true; return false; };
  for (const img of document.querySelectorAll("img")) {
    const r = img.getBoundingClientRect(); if (!r.width || scrolls(img)) continue;
    const name = img.alt || img.src.split("/").pop();
    if (r.left < -1 || r.right > wide + 1) out.push(`${name} passes the screen edge (${Math.round(r.left)} to ${Math.round(r.right)} of ${wide})`);
    for (let p = img.parentElement; p; p = p.parentElement) if (/hidden|clip/.test(getComputedStyle(p).overflow)) {
      const f = p.getBoundingClientRect(), by = Math.max(f.left - r.left, r.right - f.right, f.top - r.top, r.bottom - f.bottom);
      if (by > Math.max(1, f.width * 0.01)) out.push(`${name} is cut by ${Math.round((by / f.width) * 100)}% of its frame`);
      break;
    }
  }
  return [...new Set(out)];
};
await Promise.all(widths.map(async (width) => {
  for (const [paths, state] of [[PUBLIC, undefined], [APP, storageState]]) {
    const ctx = await browser.newContext({ viewport: { width, height: width < 700 ? 780 : 900 }, storageState: state, reducedMotion: "reduce" }), page = await ctx.newPage(); page.setDefaultTimeout(40000);
    for (const p of paths) {
      await page.goto(`${BASE}/${p}`, { waitUntil: "load" }); await page.waitForTimeout(400);
      await page.evaluate(async () => { for (const i of document.images) i.loading = "eager"; await Promise.all([...document.images].map((i) => i.decode().catch(() => {}))); });
      const found = await page.evaluate(check); bad += found.length;
      if (found.length) console.log(`${width} /${p}\n  ${found.slice(0, 6).join("\n  ")}${found.length > 6 ? `\n  and ${found.length - 6} more` : ""}`);
      if (shots && !p) await page.screenshot({ path: `${shots}/fit-${width}.png` });
    }
    await ctx.close();
  }
}));
await browser.close(); console.log(bad ? `${bad} problems` : `Everything fits at ${widths.join(", ")}.`); process.exit(bad ? 1 : 0);
