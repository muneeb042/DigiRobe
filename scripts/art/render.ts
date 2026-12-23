/**
 * Draws the demo wardrobe into public/demo. Needs a Chromium: set CHROME_PATH,
 * and install playwright-core first (it is not a dependency of the app).
 *   CHROME_PATH=/usr/bin/chromium npm run demo:art
 */
import { mkdirSync } from "node:fs";
import sharp from "sharp";
import { DEMO_ITEMS, DEMO_WISHES } from "../../src/server/demo/wardrobe";
import { garmentSvg, type Paint } from "./shapes";

const ART: Record<string, [kind: string, extra?: Partial<Paint> & Record<string, unknown>]> = {
  "tee-white": ["tee"], "tee-black": ["tee"], "tee-breton": ["tee", { pattern: "breton", c2: "#26345a" }], "polo-navy": ["polo", { fabric: "canvas" }],
  "shirt-blue": ["shirt", { fabric: "linen" }], "shirt-white": ["shirt", { fabric: "silk" }], "shirt-stripe": ["shirt", { pattern: "stripe", c2: "#3f6fbd", fabric: "silk" }], "shirt-flannel": ["shirt", { pattern: "check", c2: "#23252f", fabric: "wool" }],
  "blouse-cream": ["blouse", { fabric: "silk" }], "kurta-ivory": ["kurta", { fabric: "linen" }], "roll-black": ["knit", { neck: "roll", fabric: "knit" }], "cable-cream": ["knit", { pattern: "cable", fabric: "knit" }], "cardigan-green": ["knit", { neck: "cardigan", fabric: "knit" }],
  "sweater-grey": ["knit", { fabric: "knit" }], "hoodie-charcoal": ["knit", { neck: "hood" }], "blazer-navy": ["blazer", { fabric: "wool", under: "#3a4a76", metal: "#b8955a" }], "blazer-tweed": ["blazer", { fabric: "wool", pattern: "tweed", c2: "#b39a7c", under: "#8a6b56" }],
  "coat-camel": ["blazer", { style: "overcoat", fabric: "wool" }], "trench-stone": ["blazer", { style: "trench", fabric: "canvas" }], "jacket-denim": ["jacket", { style: "denim", fabric: "denim" }], "bomber-olive": ["jacket", { style: "bomber", fabric: "silk" }], "puffer-black": ["jacket", { style: "puffer", fabric: "silk" }],
  "nehru-burgundy": ["nehru", { fabric: "wool" }], "pheran-plum": ["kurta", { style: "pheran", fabric: "wool" }], "jeans-indigo": ["trousers", { style: "jeans", fabric: "denim" }], "jeans-black": ["trousers", { style: "jeans", fabric: "denim" }], "chinos-sand": ["trousers", { style: "chinos", fabric: "canvas" }], "chinos-olive": ["trousers", { style: "chinos", fabric: "canvas" }],
  "trousers-grey": ["trousers", { style: "tailored", fabric: "wool" }], "trousers-cream": ["trousers", { style: "wide", fabric: "linen" }], "churidar-white": ["trousers", { style: "churidar", fabric: "silk" }], "skirt-burgundy": ["skirt", { fabric: "silk" }], "shorts-olive": ["shorts"], "dress-teal": ["dress", { pattern: "print", c2: "#e8d9b0", fabric: "silk" }],
  "sneakers-white": ["sneaker", { fabric: "leather" }], "loafers-brown": ["loafer", { fabric: "leather", metal: "#cfae6a" }], "derbies-black": ["derby", { fabric: "leather" }], "boots-tan": ["boot", { fabric: "leather" }], "heels-black": ["heel", { fabric: "leather" }], "jutti-gold": ["jutti", { fabric: "leather", metal: "#7a2a38" }], "sandals-brown": ["sandal", { fabric: "leather" }],
  "tote-canvas": ["tote", { c2: "#7a4f33", fabric: "canvas" }], "bag-burgundy": ["crossbody", { fabric: "leather" }], "backpack-navy": ["backpack", { fabric: "canvas" }], "briefcase-brown": ["briefcase", { fabric: "leather" }], "belt-brown": ["belt", { fabric: "leather" }], "belt-black": ["belt", { fabric: "leather" }],
  "scarf-check": ["scarf", { pattern: "check", c2: "#6b2232", fabric: "wool" }], "shawl-pashmina": ["shawl", { fabric: "wool", metal: "#a87b34" }], "beanie-red": ["beanie", { fabric: "knit" }], "sunglasses-tort": ["sunglasses", { fabric: "leather" }], "tie-navy": ["tie", { pattern: "stripe", c2: "#c3a05a", fabric: "silk" }],
  "watch-tan": ["watch", { fabric: "leather" }], "watch-steel": ["watch", { fabric: "silk", c2: "#24304e" }],
  "wish-loafer-black": ["loafer", { fabric: "leather" }], "wish-blazer-navy": ["blazer", { fabric: "canvas", under: "#e8e8ea" }], "wish-shirt-pink": ["shirt", { fabric: "linen" }], "wish-raincoat": ["jacket", { style: "bomber", fabric: "silk", wide: 0 }],
};

const { chromium } = await import("playwright-core" as string);
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 900, height: 1080 } });
mkdirSync("public/demo", { recursive: true });
const all = [...DEMO_ITEMS.map((i) => ({ slug: i.slug, c: i.values.colorHex })), ...DEMO_WISHES.map((w) => ({ slug: w.slug, c: w.colorHex }))];
for (const [i, { slug, c }] of all.entries()) {
  const [kind, extra] = ART[slug];
  await page.setContent(`<body style="margin:0;background:transparent">${garmentSvg(kind, { c, seed: i + 2, ...extra })}`);
  const png = await page.screenshot({ omitBackground: true });
  await sharp(png).trim({ background: { r: 0, g: 0, b: 0, alpha: 0 }, threshold: 6 }).resize(720, 720, { fit: "inside" }).webp({ quality: 84, alphaQuality: 90 }).toFile(`public/demo/${slug}.webp`);
}
await browser.close();
console.log(`Drew ${all.length} pieces.`);
