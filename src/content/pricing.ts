import raw from "../../content/pricing.json";
import { IsoDateSchema, LocalizedTextSchema, SlugSchema, type Locale } from "./schema";
import { z } from "zod";

/**
 * The example pricing page (`content/pricing.json`, /[locale]/pricing; owner decision 2026-12-15). Money is stored only as
 * numbers and every price is computed here at build time, so no money amount is ever a content string (the
 * `FORBIDDEN_PATTERNS` money lint still covers all copy). Rates are set per currency, never converted: only at-cost
 * hosting and AI usage (priced in USD) go through `fxIdrPerUsd`. Server-side only: never import this module from a client
 * component (it pulls zod and the data into the bundle).
 */
export const CURRENCIES = ["usd", "idr"] as const;
export type Currency = (typeof CURRENCIES)[number];

const item = z.strictObject({ title: LocalizedTextSchema, text: LocalizedTextSchema });
const positive = z.number().positive();

const OfferingSchema = z.strictObject({
  id: SlugSchema,
  title: LocalizedTextSchema,
  summary: LocalizedTextSchema,
  bestFor: LocalizedTextSchema,
  /** Engineering hours of the typical scope (the feature breakdown's total). */
  hours: positive,
  /** Calendar weeks at the owner's freelance capacity. */
  weeks: z.number().int().positive(),
  monthly: z.strictObject({
    /** Hosting plus AI usage per month, billed at cost, in USD. */
    atCostUsd: z.number().nonnegative(),
    /** Maintenance package hours per month, billed at the rate. */
    maintenanceHours: z.number().nonnegative(),
  }),
});
export type Offering = z.infer<typeof OfferingSchema>;

export const PricingPageSchema = z
  .strictObject({
    $comment: z.string().optional(),
    title: LocalizedTextSchema,
    /** ISO date the page first went public (JSON-LD `datePublished`). */
    published: IsoDateSchema,
    lead: LocalizedTextSchema,
    /** Starting hourly rate per currency (not an FX conversion of each other). */
    rates: z.strictObject({ usd: positive, idr: positive }),
    contingency: z.number().min(0).max(0.5),
    /** Milestone shares of the development fee, in order. */
    payments: z.array(z.number().positive()).min(1).max(5),
    warrantyDays: z.number().int().nonnegative(),
    /** Planning rate for at-cost USD items shown in IDR. */
    fxIdrPerUsd: positive,
    method: z.array(item).min(2).max(6),
    running: LocalizedTextSchema,
    offerings: z.array(OfferingSchema).min(1).max(8),
    excludes: z.array(LocalizedTextSchema).min(1).max(8),
  })
  .refine((p) => Math.abs(p.payments.reduce((a, b) => a + b, 0) - 1) < 1e-9, { message: "payments must sum to 1", path: ["payments"] })
  .refine((p) => new Set(p.offerings.map((o) => o.id)).size === p.offerings.length, { message: "offering ids must be unique", path: ["offerings"] });
export type PricingPage = z.infer<typeof PricingPageSchema>;

/** Build price from: hours x the currency's rate, plus contingency. */
export function buildFrom(page: PricingPage, offering: Offering, currency: Currency): number {
  return offering.hours * page.rates[currency] * (1 + page.contingency);
}

/** Monthly running cost from: at-cost hosting and AI usage, plus maintenance hours at the rate. */
export function runningFrom(page: PricingPage, offering: Offering, currency: Currency): number {
  const atCost = currency === "usd" ? offering.monthly.atCostUsd : offering.monthly.atCostUsd * page.fxIdrPerUsd;
  return atCost + offering.monthly.maintenanceHours * page.rates[currency];
}

/** USD always reads as "$1.4K"; IDR follows the page ("Rp 14 jt" in Indonesian, "IDR 14M" in English). */
function numberLocale(currency: Currency, locale: Locale): string {
  return currency === "idr" && locale === "id" ? "id-ID" : "en-US";
}

/** A rounded "from" amount: compact, two significant digits. */
export function formatCompact(amount: number, currency: Currency, locale: Locale): string {
  return new Intl.NumberFormat(numberLocale(currency, locale), {
    style: "currency",
    currency: currency.toUpperCase(),
    notation: "compact",
    maximumSignificantDigits: 2,
  }).format(amount);
}

/** An exact amount without decimals ("$30", "Rp 300.000"). */
export function formatExact(amount: number, currency: Currency, locale: Locale): string {
  return new Intl.NumberFormat(numberLocale(currency, locale), { style: "currency", currency: currency.toUpperCase(), maximumFractionDigits: 0 }).format(amount);
}

/** The currency a locale shows first: USD in English, IDR in Indonesian. */
export function defaultCurrency(locale: Locale): Currency {
  return locale === "id" ? "idr" : "usd";
}

/** "30 / 40 / 30" */
export function paymentSplit(page: PricingPage): string {
  return page.payments.map((p) => Math.round(p * 100)).join(" / ");
}

let cached: PricingPage | undefined;

/** The parsed pricing page; throws on a schema error, so `next build` fails. */
export function getPricing(): PricingPage {
  cached ??= PricingPageSchema.parse(raw);
  return cached;
}
