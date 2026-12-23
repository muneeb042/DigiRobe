import "server-only";
import type { DayWeather } from "./db/schema";
import { env } from "./env";

type Place = { latitude: number | null; longitude: number | null };
const memo = new Map<string, { at: number; days: Record<string, DayWeather> }>();

/** Up to 16 days of forecast from Open-Meteo, cached for an hour. Null when it cannot be reached. */
async function live(lat: number, lon: number): Promise<Record<string, DayWeather> | null> {
  if (!env.weatherOn) return null;
  const key = `${lat.toFixed(2)},${lon.toFixed(2)}`;
  const hit = memo.get(key);
  if (hit && Date.now() - hit.at < 36e5) return hit.days;
  try {
    const q = new URLSearchParams({
      latitude: String(lat), longitude: String(lon), timezone: "auto", forecast_days: "16", past_days: "7",
      daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max",
    });
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?${q}`, { signal: AbortSignal.timeout(4000), cache: "no-store" });
    if (!r.ok) throw new Error(String(r.status));
    const days = parseForecast(await r.json());
    if (memo.size > 500) memo.clear();
    memo.set(key, { at: Date.now(), days });
    return days;
  } catch {
    // Remember the failure briefly so a page does not wait on every request.
    memo.set(key, { at: Date.now() - 36e5 + 6e4, days: {} });
    return null;
  }
}
type ForecastJson = { daily?: { time: string[]; weather_code: (number | null)[]; temperature_2m_max: (number | null)[]; temperature_2m_min: (number | null)[]; precipitation_probability_max?: (number | null)[] } };
export function parseForecast(j: ForecastJson) {
  const out: Record<string, DayWeather> = {};
  j.daily?.time.forEach((day, i) => {
    const high = j.daily!.temperature_2m_max[i], low = j.daily!.temperature_2m_min[i];
    if (high == null || low == null) return;
    out[day] = { high: Math.round(high), low: Math.round(low), code: j.daily!.weather_code[i] ?? 1, rain: j.daily!.precipitation_probability_max?.[i] ?? 0, source: "live" };
  });
  return out;
}

/** A rough seasonal guess from latitude and month. Always labelled as an estimate in the interface. */
export function estimate(day: string, lat: number | null): DayWeather {
  const month = Number(day.slice(5, 7)) - 1 + Number(day.slice(8, 10)) / 30;
  const phi = lat ?? 28;
  const swing = Math.min(18, Math.abs(phi) * 0.36);
  const mean = 28 - Math.max(0, Math.abs(phi) - 12) * 0.62;
  const t = mean + swing * Math.cos(((month - 6.6) / 12) * 2 * Math.PI) * (phi < 0 ? -1 : 1);
  return { high: Math.round(t + 5), low: Math.round(t - 5), code: 1, rain: 15, source: "estimate" };
}

export async function forecast(place: Place, days: string[]): Promise<Record<string, DayWeather>> {
  const known = place.latitude != null && place.longitude != null ? await live(place.latitude, place.longitude) : null;
  return Object.fromEntries(days.map((d) => [d, known?.[d] ?? estimate(d, place.latitude)]));
}

export async function searchPlaces(name: string) {
  if (!env.weatherOn) return [];
  const q = new URLSearchParams({ name, count: "6", language: "en", format: "json" });
  const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?${q}`, { signal: AbortSignal.timeout(4000), cache: "no-store" });
  if (!r.ok) throw new Error("geocoding");
  const j = (await r.json()) as { results?: { name: string; admin1?: string; country?: string; latitude: number; longitude: number }[] };
  return (j.results ?? []).map((p) => ({ label: [p.name, p.admin1, p.country].filter(Boolean).join(", "), latitude: p.latitude, longitude: p.longitude }));
}
