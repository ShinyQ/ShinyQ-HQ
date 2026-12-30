import { CURRENCIES, type Currency } from "@/lib/pricing-format";

/** The id of the element whose `data-currency` picks the shown amounts (see `CurrencySwitch`). */
export const CURRENCY_SCOPE_ID = "pricing";
/** Tailwind group name the money spans read: put `group/cur` on the scope element. */
export const CURRENCY_GROUP = "group/cur";

/** One amount per currency; the scope's `data-currency` shows one of them. Server-rendered, no JS. */
export function Money({ amounts, suffix }: { amounts: Record<Currency, string>; suffix?: string }) {
  return (
    <>
      {CURRENCIES.map((c) => (
        <span key={c} data-cur={c} className={c === "usd" ? "group-data-[currency=idr]/cur:hidden" : "hidden group-data-[currency=idr]/cur:inline"}>
          {amounts[c]}
          {suffix}
        </span>
      ))}
    </>
  );
}

/** `{ usd, idr }` from a per-currency formatter. */
export const each = (fn: (c: Currency) => string) => Object.fromEntries(CURRENCIES.map((c) => [c, fn(c)])) as Record<Currency, string>;
