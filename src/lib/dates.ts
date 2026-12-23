/** Calendar days are plain "YYYY-MM-DD" strings in the wearer's own time zone, never timestamps. */
export const toDay = (d: Date) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
export const fromDay = (day: string) => new Date(day + "T00:00:00Z");
export const addDays = (day: string, n: number) => toDay(new Date(fromDay(day).getTime() + n * 864e5));
export const daysBetween = (a: string, b: string) => Math.round((fromDay(b).getTime() - fromDay(a).getTime()) / 864e5);
export function todayIn(timeZone?: string) {
  try { return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()); }
  catch { return toDay(new Date()); }
}
/** Weeks start on Monday. */
export const weekStart = (day: string) => addDays(day, -((fromDay(day).getUTCDay() + 6) % 7));
export const monthStart = (day: string) => day.slice(0, 8) + "01";
export function addMonths(day: string, n: number) {
  const d = fromDay(monthStart(day));
  d.setUTCMonth(d.getUTCMonth() + n);
  return toDay(d);
}
export const monthGrid = (day: string) => {
  const start = weekStart(monthStart(day));
  const last = addDays(addMonths(day, 1), -1);
  const weeks = Math.ceil((daysBetween(start, last) + 1) / 7);
  return Array.from({ length: weeks * 7 }, (_, i) => addDays(start, i));
};
export const fmt = (day: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { ...o, timeZone: "UTC" }).format(fromDay(day));
export const seasonOf = (day: string, lat: number | null = 28) => {
  const m = (Number(day.slice(5, 7)) + ((lat ?? 28) < 0 ? 6 : 0)) % 12;
  return m < 3 ? "Winter" : m < 6 ? "Spring" : m < 9 ? "Summer" : "Autumn";
};
export function ago(day: string | null, today: string) {
  if (!day) return "never worn";
  const n = daysBetween(day, today);
  return n <= 0 ? "today" : n === 1 ? "yesterday" : n < 14 ? `${n} days ago` : n < 60 ? `${Math.round(n / 7)} weeks ago` : `${Math.round(n / 30)} months ago`;
}
