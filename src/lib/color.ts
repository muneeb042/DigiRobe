/** Colour naming, distance and harmony. Pure functions used by tagging, styling and analytics. */

export type RGB = [number, number, number];
export type ColorFamily =
  | "Black" | "Charcoal" | "Grey" | "White" | "Cream" | "Beige" | "Camel" | "Brown" | "Navy" | "Blue" | "Light blue" | "Teal"
  | "Green" | "Olive" | "Yellow" | "Orange" | "Red" | "Burgundy" | "Pink" | "Purple" | "Silver" | "Gold";

export const COLORS: Record<ColorFamily, string> = {
  Black: "#1b1b1d", Charcoal: "#45474c", Grey: "#94979c", Silver: "#c3c6ca", White: "#f6f6f4", Cream: "#ede3cf", Beige: "#d2bf9f",
  Camel: "#b98a55", Brown: "#6a4630", Navy: "#1f2b4a", Blue: "#2f62b5", "Light blue": "#a9c6e4", Teal: "#1f7a7d", Green: "#2f7a4d",
  Olive: "#6b6a3c", Yellow: "#e9c33f", Gold: "#c39a4a", Orange: "#de7a35", Red: "#c2303a", Burgundy: "#6b2232", Pink: "#e6a5b4", Purple: "#6e4f94",
};
export const COLOR_NAMES = Object.keys(COLORS) as ColorFamily[];
const NEUTRALS = new Set<string>(["Black", "Charcoal", "Grey", "White", "Cream", "Beige", "Silver"]);
/** Behave as neutrals in clothing even though they carry some hue. */
const SOFT_NEUTRALS = new Set<string>(["Navy", "Camel", "Brown", "Olive", "Gold"]);

export const isNeutral = (name: string) => NEUTRALS.has(name) || SOFT_NEUTRALS.has(name);

export function hexToRgb(hex: string): RGB {
  const h = hex.replace("#", "");
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
}
export const rgbToHex = (c: RGB) => "#" + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("");

export function rgbToLab([r, g, b]: RGB): RGB {
  const f = (v: number) => { v /= 255; return v > 0.04045 ? ((v + 0.055) / 1.055) ** 2.4 : v / 12.92; };
  const [R, G, B] = [f(r), f(g), f(b)];
  const t = (v: number) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116);
  const x = t((R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047), y = t(R * 0.2126 + G * 0.7152 + B * 0.0722), z = t((R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
export function labDistance(a: string, b: string) {
  const p = rgbToLab(hexToRgb(a)), q = rgbToLab(hexToRgb(b));
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
}

/** Nearest named colour, judged by lightness, chroma and hue so that dark navy is not called black. */
export function nameColor(hex: string): ColorFamily {
  const [L, a, b] = rgbToLab(hexToRgb(hex));
  const C = Math.hypot(a, b);
  const H = ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
  if (C < 6 || (L < 14 && C < 9)) return L < 22 ? "Black" : L < 42 ? "Charcoal" : L < 78 ? "Grey" : "White";
  if (L > 86 && C < 24 && H > 50 && H < 115) return C < 7 ? "White" : "Cream";
  if (L > 93 && C < 10) return "White";
  if (H >= 235 && H < 300) return L < 26 ? "Navy" : C < 12 && L < 60 ? "Charcoal" : L > 66 ? "Light blue" : L < 34 && C < 32 ? "Navy" : "Blue";
  if (H >= 300 && H < 335) return L > 72 ? "Pink" : "Purple";
  if (H >= 335 || H < 28) return L > 62 ? "Pink" : L < 32 ? "Burgundy" : "Red";
  if (H < 48) return L < 42 && C < 45 ? "Brown" : L < 32 ? "Burgundy" : C > 50 ? (H < 38 && L < 55 ? "Red" : "Orange") : L > 70 ? "Beige" : "Brown";
  if (H < 85) return L < 45 ? "Brown" : C < 28 ? (L > 66 ? "Beige" : "Camel") : C > 58 && H > 74 ? "Yellow" : C > 58 ? "Orange" : L > 76 && C > 45 ? "Yellow" : "Camel";
  if (H < 112) return L < 62 && C < 45 ? "Olive" : C < 25 && L > 70 ? "Beige" : "Yellow";
  if (H < 170) return L < 55 && C < 22 && H < 135 ? "Olive" : "Green";
  return H < 235 ? (L > 74 ? "Light blue" : "Teal") : "Blue";
}

/** How two garment colours sit together, 0 to 1, with the reason in words. */
export function pairHarmony(a: { hex: string; name: string }, b: { hex: string; name: string }): { score: number; kind: Harmony } {
  const [l1, a1, b1] = rgbToLab(hexToRgb(a.hex)), [l2, a2, b2] = rgbToLab(hexToRgb(b.hex));
  const c1 = Math.hypot(a1, b1), c2 = Math.hypot(a2, b2), dL = Math.abs(l1 - l2);
  const n1 = isNeutral(a.name), n2 = isNeutral(b.name);
  const pair = [a.name, b.name].sort().join("+");
  if (pair === "Black+Navy" || pair === "Black+Brown") return { score: 0.55, kind: "close" };
  if (a.name === b.name && !["Black", "White"].includes(a.name)) return dL < 7 ? { score: 0.62, kind: "tonal" } : { score: 0.86, kind: "tonal" };
  if (n1 && n2) return dL > 28 ? { score: 0.92, kind: "neutral-contrast" } : { score: 0.76, kind: "neutral-soft" };
  if (n1 || n2) return { score: dL > 20 ? 0.9 : 0.8, kind: "accent" };
  const dh = Math.abs((((Math.atan2(b1, a1) - Math.atan2(b2, a2)) * 180) / Math.PI + 540) % 360 - 180);
  const loud = Math.min(c1, c2) > 45;
  if (dh < 32) return { score: 0.8, kind: "analogous" };
  if (dh > 145) return { score: loud ? 0.55 : 0.74, kind: "complementary" };
  return { score: loud ? 0.32 : 0.5, kind: "clash" };
}
export type Harmony = "close" | "tonal" | "neutral-contrast" | "neutral-soft" | "accent" | "analogous" | "complementary" | "clash";
