// Makes the App Store pictures from the ones the UI tests take on an iPhone 17 Pro Max.
// node ios/store/make-screenshots.mjs <folder of test pictures>   (needs the app's fonts installed)
import sharp from "sharp";
import { mkdir } from "node:fs/promises";
const [, , from] = process.argv, here = new URL("./screenshots/", import.meta.url).pathname;
const shots = [
  ["01-today", "A look for today,", "from clothes you own"],
  ["03-closet", "Your whole closet,", "in your pocket"],
  ["05-studio", "Outfits worth", "keeping"],
  ["07-stylist-answer", "Ask what to wear,", "and see why"],
  ["08-calendar", "Plan the week,", "remember the wears"],
  ["04-piece", "Know what each", "piece costs per wear"],
  ["12-Numbers", "See what you", "really wear"],
];
const W = 1320, H = 2868, pw = 1040, ph = Math.round((pw * H) / W), left = (W - pw) / 2, top = 500, r = 120;
const line = (t, y) => `<text x="${W / 2}" y="${y}" font-family="DigiRobe Display" font-size="116" text-anchor="middle" fill="#14161c">${t}</text>`;
for (const [i, [file, a, b]] of shots.entries()) {
  const mask = Buffer.from(`<svg width="${pw}" height="${ph}"><rect width="${pw}" height="${ph}" rx="${r}"/></svg>`);
  const screen = await sharp(`${from}/${file}.png`).resize(pw, ph).composite([{ input: mask, blend: "dest-in" }]).png().toBuffer();
  const back = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg"><rect width="${W}" height="${H}" fill="${i % 2 ? "#dfe3f7" : "#d5dbdd"}"/>${line(a, 220)}${line(b, 356)}<rect x="${left - 20}" y="${top - 20}" width="${pw + 40}" height="${ph + 40}" rx="${r + 20}" fill="#14161c"/></svg>`;
  const art = await sharp(Buffer.from(back)).composite([{ input: await sharp(screen).extract({ left: 0, top: 0, width: pw, height: Math.min(ph, H - top) }).toBuffer(), left, top }]).png().toBuffer();
  for (const [name, w, h] of [["large", 1320, 2868], ["medium", 1206, 2622]]) {
    await mkdir(here + name, { recursive: true });
    await sharp(art).resize(w, h, { fit: "cover" }).flatten({ background: "#ffffff" }).removeAlpha().png({ compressionLevel: 9 }).toFile(`${here}${name}/${i + 1}-${file.replace(/^\d+-/, "").toLowerCase()}.png`);
  }
}
