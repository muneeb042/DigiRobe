const digits = (currency: string) => new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;
export const minor = (currency: string) => 10 ** digits(currency);
/** Formats minor units. Whole amounts drop the decimals. */
export function money(amount: number | null | undefined, currency: string, compact = false) {
  if (amount == null) return "";
  const v = amount / minor(currency);
  return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en", { style: "currency", currency, notation: compact && v >= 1e5 ? "compact" : "standard", maximumFractionDigits: compact && v >= 1e5 ? 1 : Number.isInteger(v) || v >= 100 ? 0 : digits(currency), minimumFractionDigits: 0 }).format(v);
}
export const parseMoney = (text: string, currency: string) => { const n = Number(text.replace(/[^\d.]/g, "")); return text.trim() && Number.isFinite(n) ? Math.round(n * minor(currency)) : null; };
export const plainMoney = (amount: number | null | undefined, currency: string) => (amount == null ? "" : String(amount / minor(currency)));
