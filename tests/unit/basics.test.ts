import { describe, expect, it } from "vitest";
import { labDistance, nameColor, pairHarmony } from "@/lib/color";
import { backdropMask } from "@/lib/cutout";
import { addDays, addMonths, daysBetween, monthGrid, seasonOf, weekStart } from "@/lib/dates";
import { autoLayout } from "@/lib/layout";
import { money, parseMoney } from "@/lib/money";
import { estimateValue, weeklyWears } from "@/lib/stats";
import { estimate, parseForecast } from "@/server/weather";

describe("colour", () => {
  it.each([["#1d2a4d", "Navy"], ["#111111", "Black"], ["#fafafa", "White"], ["#c0212f", "Red"], ["#a8c7e6", "Light blue"]])("%s is %s", (hex, name) => expect(nameColor(hex)).toBe(name));
  it("prefers navy with white to red with orange", () => expect(pairHarmony({ hex: "#1d2a4d", name: "Navy" }, { hex: "#fafafa", name: "White" }).score).toBeGreaterThan(pairHarmony({ hex: "#c0212f", name: "Red" }, { hex: "#e07b2e", name: "Orange" }).score));
  it("measures distance", () => { expect(labDistance("#ffffff", "#ffffff")).toBe(0); expect(labDistance("#000000", "#ffffff")).toBeGreaterThan(90); });
});
describe("dates", () => {
  it("crosses months, years and leap days", () => { expect(addDays("2026-12-31", 1)).toBe("2027-01-01"); expect(addDays("2028-02-28", 1)).toBe("2028-02-29"); expect(daysBetween("2026-12-01", "2026-12-23")).toBe(22); expect(addMonths("2026-01-31", 1).slice(0, 7)).toBe("2026-02"); });
  it("starts weeks on Monday and fills whole weeks", () => { expect(weekStart("2026-12-27")).toBe("2026-12-21"); expect(monthGrid("2026-12-10").length % 7).toBe(0); });
  it("flips seasons below the equator", () => { expect(seasonOf("2026-12-23", 34)).toBe("Winter"); expect(seasonOf("2026-12-23", -34)).toBe("Summer"); });
});
describe("money", () => {
  it("keeps minor units exact", () => { expect(parseMoney("2,490.50", "INR")).toBe(249050); expect(parseMoney("1500", "JPY")).toBe(1500); expect(parseMoney("", "INR")).toBeNull(); });
  it("formats", () => expect(money(249050, "INR")).toContain("2,4"));
  it("depreciates", () => { expect(estimateValue(100000, "2025-12-23", "2025-12-23", "2026-12-23")).toBeCloseTo(65000, -3); expect(estimateValue(100000, "2026-12-23", "2026-12-23", "2026-12-23")).toBe(100000); });
  it("groups wears by week", () => { const w = weeklyWears(["2026-12-22", "2026-12-23", "2026-12-15"], "2026-12-23"); expect(w).toHaveLength(12); expect(w.at(-1)!.n).toBe(2); expect(w.at(-2)!.n).toBe(1); });
});
describe("weather", () => {
  it("reads an Open-Meteo answer and skips days without data", () => {
    const f = parseForecast({ daily: { time: ["2026-12-23", "2026-12-24"], weather_code: [71, null], temperature_2m_max: [3.6, null], temperature_2m_min: [-2.4, null], precipitation_probability_max: [80, null] } });
    expect(f).toEqual({ "2026-12-23": { high: 4, low: -2, code: 71, rain: 80, source: "live" } });
  });
  it("labels guesses as estimates, warmer in summer", () => { const w = estimate("2026-12-23", 34), s = estimate("2026-07-10", 34); expect(w.source).toBe("estimate"); expect(s.high).toBeGreaterThan(w.high + 10); });
});
describe("pictures", () => {
  const frame = (bg: (i: number) => number[]) => { const w = 60, h = 60, px = new Uint8ClampedArray(w * h * 4); for (let i = 0; i < w * h; i++) { const x = i % w, y = Math.floor(i / w), inside = x > 20 && x < 40 && y > 15 && y < 45; px.set([...(inside ? [30, 40, 120] : bg(i)), 255], i * 4); } return backdropMask(px, w, h); };
  it("separates a garment from an even wall", () => { const m = frame(() => [220, 216, 208])!; expect(m[30 * 60 + 30]).toBe(1); expect(m[0]).toBe(0); expect(m.reduce((a, b) => a + b, 0)).toBe(19 * 29); });
  it("declines a busy backdrop", () => expect(frame((i) => [(i * 97) % 255, (i * 53) % 255, (i * 31) % 255])).toBeNull());
  it("lays every piece inside the canvas", () => { const l = autoLayout([["a", "Shirt"], ["b", "Jeans"], ["c", "Boots"], ["d", "Blazer"], ["e", "Watch"], ["f", "Tote"], ["g", "Belt"], ["h", "Scarf"]].map(([id, subtype]) => ({ id, subtype }))); expect(l).toHaveLength(8); for (const p of l) { expect(p.x - p.w / 2).toBeGreaterThanOrEqual(-0.03); expect(p.x + p.w / 2).toBeLessThanOrEqual(1.03); } });
});
