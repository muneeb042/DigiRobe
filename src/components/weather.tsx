"use client";
import { Cloud, CloudFog, CloudLightning, CloudRain, CloudSnow, CloudSun, Sun } from "lucide-react";
import type { DayWeather } from "@/lib/types";
import { useData } from "./data";

export function describe(code: number) {
  if (code === 0) return { Icon: Sun, text: "Clear" };
  if (code <= 2) return { Icon: CloudSun, text: "Partly cloudy" };
  if (code === 3) return { Icon: Cloud, text: "Overcast" };
  if (code <= 48) return { Icon: CloudFog, text: "Fog" };
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { Icon: CloudSnow, text: "Snow" };
  if (code >= 95) return { Icon: CloudLightning, text: "Storms" };
  return { Icon: CloudRain, text: code < 60 ? "Drizzle" : "Rain" };
}
export function useTemp() {
  const { profile } = useData();
  return (c: number) => `${Math.round(profile.units === "F" ? c * 1.8 + 32 : c)}°`;
}
export function WeatherChip({ w, small }: { w: DayWeather; small?: boolean }) {
  const t = useTemp(), { Icon, text } = describe(w.code);
  const est = w.source === "estimate";
  return <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-soft tabular-nums" title={est ? "A seasonal estimate, not a forecast" : `${text}, ${w.rain}% chance of rain`}><Icon className={small ? "size-3.5" : "size-4.5"} strokeWidth={1.6} aria-hidden />{est && <span aria-label="about">~</span>}<span>{t(w.high)}<span className="text-faint"> / {t(w.low)}</span></span></span>;
}
