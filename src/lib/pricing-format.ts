/** Money formats of the pricing pages, shared by the server and the setup picker (no zod, no content imports). */
export const CURRENCIES = ["usd", "idr"] as const;
export type Currency = (typeof CURRENCIES)[number];
type Locale = "en" | "id";

/** USD always reads as "$1.4K"; IDR follows the page ("Rp 14 jt" in Indonesian, "IDR 14M" in English). */
function numberLocale(currency: Currency, locale: Locale): string {
  return currency === "idr" && locale === "id" ? "id-ID" : "en-US";
}

/** A rounded amount: compact, two significant digits. */
export function formatCompact(amount: number, currency: Currency, locale: Locale): string {
  return new Intl.NumberFormat(numberLocale(currency, locale), { style: "currency", currency: currency.toUpperCase(), notation: "compact", maximumSignificantDigits: 2 }).format(amount);
}

/** A table amount: compact with three significant digits ("$1.43K", "Rp 14,3 jt"); small amounts exact. */
export function formatTable(amount: number, currency: Currency, locale: Locale): string {
  const small = currency === "usd" ? amount < 1000 : amount < 1_000_000;
  return new Intl.NumberFormat(numberLocale(currency, locale), {
    style: "currency",
    currency: currency.toUpperCase(),
    ...(small ? { maximumFractionDigits: 0 } : { notation: "compact", maximumSignificantDigits: 3 }),
  }).format(amount);
}

/** An exact amount without decimals ("$30", "Rp 300.000"). */
export function formatExact(amount: number, currency: Currency, locale: Locale): string {
  return new Intl.NumberFormat(numberLocale(currency, locale), { style: "currency", currency: currency.toUpperCase(), maximumFractionDigits: 0 }).format(amount);
}
