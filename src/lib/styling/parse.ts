import { COLOR_NAMES, type ColorFamily } from "../color";
import { OCCASION_FORMALITY, slotOf, SUBTYPE_NAMES } from "../domain";
import type { DayWeather, Piece } from "../types";
import type { StyleRequest } from "./engine";

/** Reads a styling request in plain words. This is what answers when no AI model is connected. */
export type Parsed = StyleRequest & { wantsPurchase: boolean; heard: string[]; followUp: boolean };

const NUM: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, couple: 2, three: 3, few: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8 };
const STYLES: [RegExp, number, string][] = [
  [/smart[\s-]?casual|business[\s-]?casual/, 3.2, "smart casual"], [/black tie|formal|ceremon|gala/, 4.7, "formal"], [/business|office|professional|boardroom/, 4, "business"],
  [/\bcasual|relaxed|laid[\s-]?back|comfy|comfortable|cosy|cozy/, 2, "casual"], [/loung|sofa|home day/, 1.3, "lounge"], [/street/, 1.9, "streetwear"], [/elegant|dressy|polished|sharp/, 4, "polished"],
];
const PLACES: [RegExp, string][] = [
  [/interview|presentation|meeting|conference|viva|defen[cs]e/, "Meeting"], [/work|office/, "Work"], [/wedding|nikah|reception|shaadi/, "Wedding"], [/\beid\b|diwali|festiv|celebrat|puja|traditional|ethnic/, "Festive"],
  [/\bdate\b|romantic/, "Date night"], [/dinner|restaurant/, "Dinner"], [/party|club|birthday/, "Party"], [/travel|flight|airport|trip|train/, "Travel"], [/hik|trek|outdoor|walk|picnic/, "Outdoors"],
  [/campus|class|college|university|lecture|lab\b/, "Campus"], [/weekend|brunch|coffee|errand|saturday|sunday/, "Weekend"],
];
const ALIASES: Record<string, string[]> = {
  "T-shirt": ["tee", "tshirt", "t shirt", "t-shirt"], Sneakers: ["sneaker", "trainers", "trainer"], "Dress shoes": ["derbies", "derby", "oxfords", "formal shoes"], Trousers: ["trouser", "pants", "slacks"], Overcoat: ["coat", "topcoat"],
  Sweater: ["jumper", "pullover", "knit"], Turtleneck: ["roll neck", "polo neck", "rollneck"], "Trench coat": ["trench"], Churidar: ["pyjama", "salwar"], Jeans: ["denims"], Boots: ["boot", "chelseas"], Loafers: ["loafer"], "Nehru jacket": ["nehru", "waistcoat"], Kurta: ["kurtas"], Puffer: ["down jacket"], Backpack: ["rucksack"], Jewellery: ["jewelry", "necklace"], Shawl: ["pashmina"], Flats: ["juttis", "jutti", "mojari"],
};
const words = (subtype: string) => [subtype.toLowerCase(), subtype.toLowerCase().replace(/s$/, ""), ...(ALIASES[subtype] ?? [])];
const has = (text: string, w: string) => new RegExp(`(^|[^a-z])${w.replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&")}(s|es)?($|[^a-z])`).test(text);
const colorIn = (text: string): ColorFamily[] => {
  let rest = text.replace(/gray/g, "grey").replace(/maroon|wine/g, "burgundy").replace(/khaki/g, "olive").replace(/ivory|off-white/g, "cream").replace(/\btan\b/g, "camel");
  const out: ColorFamily[] = [];
  for (const c of [...COLOR_NAMES].sort((a, b) => b.length - a.length)) if (has(rest, c.toLowerCase())) { out.push(c); rest = rest.replace(c.toLowerCase(), " "); }
  return out;
};
const day = (high: number, low: number, rain = 10): DayWeather => ({ high, low, rain, code: rain > 60 ? 61 : 1, source: "estimate" });

export function parseRequest(input: string, pieces: Piece[], base: { weather: DayWeather | null; season: string; formality: number; previous?: StyleRequest | null }): Parsed {
  const text = " " + input.toLowerCase().replace(/[’']/g, "'") + " ";
  const heard: string[] = [];
  const prev = base.previous;
  const followUp = !!prev && /\b(more|another|other|different|again|instead|swap|change|warmer|cooler|lighter|dressier|smarter|less|without|alternativ)/.test(text);
  const r: Parsed = followUp ? { ...prev!, count: prev!.count, wantsPurchase: false, heard, followUp } : { count: 3, occasion: "Everyday", formality: base.formality, weather: base.weather, season: base.season, wantsPurchase: false, heard, followUp };

  const digits = text.match(/\b([1-9])\b(?!\s*(?:°|deg|c\b|degrees|am|pm|:))/);
  const named = text.match(/\b(two|three|four|five|six|seven|eight|couple|few)\b/);
  if (digits) r.count = Number(digits[1]);
  else if (named) r.count = NUM[named[1]];
  else if (/\b(an|one|a single|the best) (outfit|look|combination)\b|what should i wear|dress me/.test(text)) r.count = 1;
  r.count = Math.min(8, r.count);

  const place = PLACES.find(([re]) => re.test(text));
  if (place) { r.occasion = place[1]; r.formality = OCCASION_FORMALITY[place[1]]; heard.push(place[1].toLowerCase()); }
  const style = STYLES.find(([re]) => re.test(text));
  if (style) { r.formality = style[1]; if (!heard.includes(style[2])) heard.push(style[2]); }
  if (/dressier|smarter|more formal/.test(text)) r.formality = Math.min(5, r.formality + 0.8);
  if (/less formal|more casual|more relaxed/.test(text)) r.formality = Math.max(1, r.formality - 0.8);

  const temp = text.match(/(-?\d{1,2})\s*(?:°\s*c?|deg(?:rees)?(?: c)?|c\b)/);
  if (temp) { const n = Number(temp[1]); r.weather = day(n + 2, n - 4); heard.push(`${n}°C`); }
  else if (/freez|snow|very cold|bitter/.test(text)) { r.weather = day(2, -4); r.season = "Winter"; heard.push("freezing weather"); }
  else if (/cold|chilly|winter/.test(text)) { r.weather = day(9, 1); r.season = "Winter"; heard.push("cold weather"); }
  else if (/\bhot\b|heat|summer|humid/.test(text)) { r.weather = day(34, 25); r.season = "Summer"; heard.push("hot weather"); }
  else if (/autumn|\bfall\b/.test(text)) { r.weather = day(19, 10); r.season = "Autumn"; heard.push("autumn"); }
  else if (/spring/.test(text)) { r.weather = day(21, 12); r.season = "Spring"; heard.push("spring"); }
  if (/\brain|monsoon|wet\b/.test(text)) { r.weather = { ...(r.weather ?? day(18, 11)), rain: 85, code: 61 }; heard.push("rain"); }
  if (followUp && /warmer/.test(text)) { const w = r.weather ?? day(18, 10); r.weather = { ...w, high: w.high - 9, low: w.low - 9 }; heard.push("something warmer"); }
  if (followUp && /cooler|lighter/.test(text)) { const w = r.weather ?? day(18, 10); r.weather = { ...w, high: w.high + 9, low: w.low + 9 }; heard.push("something lighter"); }

  // "without the blazer", "no sneakers", "not black"
  const no = [...text.matchAll(/\b(?:without|no|not|avoid|except|skip|don't want|hate)\s+(?:any |the |my |a |an |wearing )?([a-z -]{3,30})/g)].map((m) => " " + m[1] + " ");
  const negative = no.join("|");
  r.excludeSubtypes = [...new Set([...(r.excludeSubtypes ?? []), ...SUBTYPE_NAMES.filter((s) => words(s).some((w) => has(negative, w)))])];
  const bannedColors = colorIn(negative);
  r.exclude = [...new Set([...(r.exclude ?? []), ...pieces.filter((p) => bannedColors.includes(p.colorName as ColorFamily)).map((p) => p.id)])];
  if (/no pattern|without pattern|plain|solid colou?r/.test(text)) r.avoidPatterns = true;
  if (r.excludeSubtypes.length && negative) heard.push(`no ${r.excludeSubtypes.map((x) => x.toLowerCase()).join(" or ")}`);

  // Named pieces: an exact name first, then colour plus type, then a type that appears once.
  let positive = text;
  for (const n of no) positive = positive.replace(n.trim(), " ");
  const include = new Map<string, Piece>();
  const take = (p: Piece) => { if (![...include.values()].some((x) => slotOf(x.subtype) === slotOf(p.subtype))) include.set(p.id, p); };
  pieces.filter((p) => positive.includes(p.name.toLowerCase())).forEach(take);
  const colors = colorIn(positive);
  for (const s of SUBTYPE_NAMES) {
    if (!words(s).some((w) => has(positive, w))) continue;
    const owned = pieces.filter((p) => p.subtype === s && !r.exclude!.includes(p.id));
    const near = owned.filter((p) => colors.includes(p.colorName as ColorFamily) && has(positive, p.colorName.toLowerCase()) && positive.indexOf(p.colorName.toLowerCase()) < positive.length);
    const pick = near[0] ?? (owned.length === 1 || /\bmy\b|\bwith\b|\bwear\b|around|style/.test(positive) ? [...owned].sort((a, b) => Number(b.favourite) - Number(a.favourite) || b.wears - a.wears)[0] : undefined);
    if (pick) take(pick);
  }
  if (include.size) { r.include = [...include.keys()]; heard.push(...[...include.values()].map((p) => `your ${p.name.charAt(0).toLowerCase() + p.name.slice(1)}`)); }
  const free = colors.filter((c) => ![...include.values()].some((p) => p.colorName === c) && !bannedColors.includes(c));
  if (free.length) { r.colors = free; heard.push(free.join(" and ").toLowerCase()); }
  if (/haven't worn|not worn|rarely|forgotten|neglected|unworn|underused|rotat/.test(text)) { r.rotate = true; heard.push("pieces you have not worn lately"); }
  r.wantsPurchase = /\bbuy|purchas|shop|missing|invest|add to my wardrobe|should i get|wishlist|gap/.test(text);
  return r;
}
