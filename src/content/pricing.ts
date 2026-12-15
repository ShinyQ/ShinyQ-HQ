import raw from "../../content/pricing.json";
import generated from "../../content/generated/pricing-offerings.json";
import translations from "../../content/pricing-id.json";
import { OfferingDataSchema, PricingOfferingsSchema, type OfferingData, type PricingOfferings } from "./pricing-data";
import { IsoDateSchema, LocalizedTextSchema, SlugSchema, type Locale } from "./schema";
import { z } from "zod";

/**
 * The pricing pages (/[locale]/pricing and /[locale]/pricing/[offering]; owner decision 2026-12-15).
 * - `content/pricing.json`: page copy, public rates and each offering's title, summary and audience.
 * - `content/generated/pricing-offerings.json` (`bun run pricing:sync`): hours, schedule, scenarios and at-cost figures
 *   from the owner's financial model, English text; `content/pricing-id.json` translates that text.
 * Every price is computed here at build time from hours and the public rate of the currency; at-cost items (IDR in the
 * model) are converted to USD at `fxIdrPerUsd`. No money amount is ever a content string. Server-side only.
 */
export const CURRENCIES = ["usd", "idr"] as const;
export type Currency = (typeof CURRENCIES)[number];
export const SCENARIOS = ["lean", "standard", "production"] as const;
export type Scenario = (typeof SCENARIOS)[number];
/** The month horizons of the totals table. */
export const HORIZONS = [3, 6, 12] as const;

const item = z.strictObject({ title: LocalizedTextSchema, text: LocalizedTextSchema });
const positive = z.number().positive();

const OfferingCopySchema = z.strictObject({
  id: SlugSchema,
  title: LocalizedTextSchema,
  summary: LocalizedTextSchema,
  bestFor: LocalizedTextSchema,
  /** Labs pod slugs that show this kind of work was done before ("Built before"; the pod links back, "Similar scope"). */
  proof: z.array(SlugSchema).max(4).default([]),
});

export const PricingPageSchema = z
  .strictObject({
    $comment: z.string().optional(),
    title: LocalizedTextSchema,
    /** The short line under the title ("Starting points, not quotes"). */
    kicker: LocalizedTextSchema,
    /** ISO date the page first went public (JSON-LD `datePublished`). */
    published: IsoDateSchema,
    lead: LocalizedTextSchema,
    /** Starting hourly rate per currency (not an FX conversion of each other). */
    rates: z.strictObject({ usd: positive, idr: positive }),
    contingency: z.number().min(0).max(0.5),
    /** Milestone shares of the development fee, in order. */
    payments: z.array(z.number().positive()).min(1).max(5),
    warrantyDays: z.number().int().nonnegative(),
    /** Planning rate for at-cost items (IDR in the model) shown in USD. */
    fxIdrPerUsd: positive,
    method: z.array(item).min(2).max(6),
    running: LocalizedTextSchema,
    offerings: z.array(OfferingCopySchema).min(1).max(8),
    excludes: z.array(LocalizedTextSchema).min(1).max(8),
  })
  .refine((p) => Math.abs(p.payments.reduce((a, b) => a + b, 0) - 1) < 1e-9, { message: "payments must sum to 1", path: ["payments"] })
  .refine((p) => new Set(p.offerings.map((o) => o.id)).size === p.offerings.length, { message: "offering ids must be unique", path: ["offerings"] });
export type PricingPage = z.infer<typeof PricingPageSchema>;
export type OfferingCopy = z.infer<typeof OfferingCopySchema>;
/** One offering: its page copy joined with the model's data. */
export type Offering = OfferingCopy & { data: OfferingData };

const ID_TEXT = translations as Record<string, string>;

/** Model text in the reader's language; throws on a missing translation so the build fails. */
export function tr(text: string, locale: Locale): string {
  if (locale === "en" || !text) return text;
  if (text === "N/A") return "t/a";
  const t = ID_TEXT[text];
  if (t === undefined) throw new Error(`content/pricing-id.json has no translation for: ${text}`);
  return t;
}

// ---------- computations ----------

const AI_CATEGORY = "AI Services";

/** At-cost IDR from the model in the chosen currency. */
export function atCost(page: PricingPage, idr: number, currency: Currency): number {
  return currency === "idr" ? idr : idr / page.fxIdrPerUsd;
}

/** Engineering hours of the whole scope (the feature sum). */
export const totalHours = (o: Offering) => o.data.features.reduce((n, f) => n + f.hours, 0);
const fee = (page: PricingPage, hours: number, currency: Currency) => hours * page.rates[currency];

export function featurePrice(page: PricingPage, hours: number, currency: Currency): number {
  return fee(page, hours, currency);
}

/** Development subtotal, contingency and build price. */
export function buildBreakdown(page: PricingPage, o: Offering, currency: Currency) {
  const subtotal = fee(page, totalHours(o), currency);
  const contingency = subtotal * o.data.contingency;
  return { subtotal, contingency, total: subtotal + contingency };
}

/** Build price from: hours x the currency's rate, plus contingency. */
export function buildFrom(page: PricingPage, o: Offering, currency: Currency): number {
  return buildBreakdown(page, o, currency).total;
}

/** Hours and package of the maintenance a scenario uses. */
export function maintenanceHours(data: PricingOfferings, o: Offering, scenario: Scenario): { name: string; hours: number } {
  const name = o.data.maintenance[scenario];
  const pkg = data.packages.find((p) => p.name === name);
  if (!pkg) throw new Error(`Unknown maintenance package "${name}" for ${o.id}`);
  return { name, hours: pkg.hours };
}

/** Monthly running cost of a scenario: infrastructure and AI usage at cost, maintenance hours at the rate. */
export function monthly(page: PricingPage, data: PricingOfferings, o: Offering, scenario: Scenario, currency: Currency) {
  let infra = 0;
  let ai = 0;
  for (const line of o.data.infra) {
    const v = line[scenario];
    if (v === null) continue;
    if (line.category === AI_CATEGORY) ai += v;
    else infra += v;
  }
  const maintenance = fee(page, maintenanceHours(data, o, scenario).hours, currency);
  const infraC = atCost(page, infra, currency);
  const aiC = atCost(page, ai, currency);
  return { infra: infraC, ai: aiC, maintenance, total: infraC + aiC + maintenance };
}

/** Monthly running cost from: the Lean scenario. */
export function runningFrom(page: PricingPage, o: Offering, currency: Currency, data: PricingOfferings = getPricingData()): number {
  return monthly(page, data, o, "lean", currency).total;
}

/** One-time setup (build-period hosting, AI usage while building, corpus processing, test environment), at cost. */
export function setupCost(page: PricingPage, o: Offering, scenario: Scenario, currency: Currency): number {
  return atCost(
    page,
    o.data.setup.reduce((n, s) => n + (s[scenario] ?? 0), 0),
    currency,
  );
}

/** Maintenance-free months after go-live (the warranty). */
export const warrantyMonths = (page: PricingPage) => Math.round(page.warrantyDays / 30);

/** Total for N months: one-time (build + setup) + N x (infra + AI) + (N - warranty months) x maintenance. */
export function totalFor(page: PricingPage, data: PricingOfferings, o: Offering, scenario: Scenario, months: number, currency: Currency): number {
  const m = monthly(page, data, o, scenario, currency);
  const oneTime = buildFrom(page, o, currency) + setupCost(page, o, scenario, currency);
  return oneTime + months * (m.infra + m.ai) + Math.max(0, months - warrantyMonths(page)) * m.maintenance;
}

/** Hours, cost and feature count per group (epic or phase), in the model's order. */
export function groupTotals(o: Offering, key: "epic" | "phase") {
  const groups = key === "epic" ? o.data.epics : o.data.phases;
  return groups.map((g) => {
    const features = o.data.features.filter((f) => f[key] === g.name);
    return { ...g, features, hours: features.reduce((n, f) => n + f.hours, 0) };
  });
}

/** MoSCoW split: hours per priority and the cumulative build price when the scope stops there. */
export function priorities(page: PricingPage, o: Offering, currency: Currency) {
  let cumulative = 0;
  return (["Must", "Should", "Could"] as const).map((priority) => {
    const hours = o.data.features.filter((f) => f.priority === priority).reduce((n, f) => n + f.hours, 0);
    cumulative += hours;
    return { priority, hours, cumulativePrice: hours ? fee(page, cumulative, currency) * (1 + o.data.contingency) : null };
  });
}

/** Manual baseline, after reuse, after AI assistance. */
export function savings(o: Offering) {
  const { manualHours, reuseSavedHours } = o.data.savings;
  const withReuse = manualHours - reuseSavedHours;
  const final = totalHours(o);
  return { manualHours, withReuse, final, saved: manualHours - final, savedShare: manualHours ? (manualHours - final) / manualHours : 0 };
}

/** Phase spans on the calendar (days) from the task schedule, plus milestones with their week. */
export function scheduleView(o: Offering) {
  const phaseOf = new Map(o.data.features.map((f) => [f.id, f.phase]));
  const nameOf = new Map(o.data.features.map((f) => [f.id, f.name]));
  const days = o.data.calendarDays;
  const weeks = Math.max(o.data.weeks, Math.ceil(days / 7));
  const phases = o.data.phases.map((p) => {
    const tasks = o.data.schedule.filter((t) => phaseOf.get(t.id) === p.name);
    const start = Math.min(...tasks.map((t) => t.start));
    const finish = Math.max(...tasks.map((t) => t.finish));
    return { ...p, start, finish, hours: o.data.features.filter((f) => f.phase === p.name).reduce((n, f) => n + f.hours, 0) };
  });
  const tasks = o.data.schedule.map((t) => ({ ...t, name: nameOf.get(t.id) ?? t.id, phase: phaseOf.get(t.id) ?? "" }));
  const milestones = o.data.milestones.map((m) => ({ ...m, week: Math.max(1, Math.ceil(m.finish / 7)) }));
  return { days: weeks * 7, weeks, phases, tasks, milestones };
}

// ---------- estimator ----------

export type EstimatorScope = "Must" | "Should" | "Could";
/** One estimator result in one currency: formatted amounts and the bar shares (build, running, maintenance; sum 1). */
export type EstimatorCell = { total: string; build: string; running: string; maintenance: string; shares: [number, number, number] };
export type EstimatorMatrix = {
  scopes: EstimatorScope[];
  /** Keyed `${scope}|${scenario}|${months}`. */
  cells: Record<string, Record<Currency, EstimatorCell>>;
};

/** Rounds to three significant digits, so an estimate never looks like a quote. */
export function roundEstimate(amount: number): number {
  if (amount <= 0) return 0;
  const step = 10 ** (Math.floor(Math.log10(amount)) - 2);
  return Math.round(amount / step) * step;
}

/** Every estimator combination (scope x scenario x horizon x currency), computed and formatted at build time. */
export function estimatorMatrix(page: PricingPage, data: PricingOfferings, o: Offering, locale: Locale): EstimatorMatrix {
  const scopes: EstimatorScope[] = [];
  const cells: EstimatorMatrix["cells"] = {};
  let hours = 0;
  for (const priority of ["Must", "Should", "Could"] as const) {
    const h = o.data.features.filter((f) => f.priority === priority).reduce((n, f) => n + f.hours, 0);
    if (!h) continue;
    hours += h;
    scopes.push(priority);
    for (const scenario of SCENARIOS) {
      for (const months of HORIZONS) {
        const entry = {} as Record<Currency, EstimatorCell>;
        for (const currency of CURRENCIES) {
          const m = monthly(page, data, o, scenario, currency);
          const build = fee(page, hours, currency) * (1 + o.data.contingency);
          const running = setupCost(page, o, scenario, currency) + months * (m.infra + m.ai);
          const maintenance = Math.max(0, months - warrantyMonths(page)) * m.maintenance;
          const total = build + running + maintenance;
          const f = (n: number) => formatExact(roundEstimate(n), currency, locale);
          entry[currency] = { total: f(total), build: f(build), running: f(running), maintenance: f(maintenance), shares: [build / total, running / total, maintenance / total] };
        }
        cells[`${priority}|${scenario}|${months}`] = entry;
      }
    }
  }
  return { scopes, cells };
}

// ---------- formatting ----------

/** USD always reads as "$1.4K"; IDR follows the page ("Rp 14 jt" in Indonesian, "IDR 14M" in English). */
function numberLocale(currency: Currency, locale: Locale): string {
  return currency === "idr" && locale === "id" ? "id-ID" : "en-US";
}

/** A rounded amount: compact, two significant digits. */
export function formatCompact(amount: number, currency: Currency, locale: Locale): string {
  return new Intl.NumberFormat(numberLocale(currency, locale), {
    style: "currency",
    currency: currency.toUpperCase(),
    notation: "compact",
    maximumSignificantDigits: 2,
  }).format(amount);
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

/** Hours with at most one decimal in the page's number style. */
export function formatHours(hours: number, locale: Locale): string {
  return new Intl.NumberFormat(locale === "id" ? "id-ID" : "en-US", { maximumFractionDigits: 1 }).format(hours);
}

export function formatPercent(share: number, locale: Locale): string {
  return new Intl.NumberFormat(locale === "id" ? "id-ID" : "en-US", { style: "percent", maximumFractionDigits: 0 }).format(share);
}

/** The currency a locale shows first: USD in English, IDR in Indonesian. */
export function defaultCurrency(locale: Locale): Currency {
  return locale === "id" ? "idr" : "usd";
}

/** "30 / 40 / 30" */
export function paymentSplit(page: PricingPage): string {
  return page.payments.map((p) => Math.round(p * 100)).join(" / ");
}

// ---------- loading ----------

let cachedPage: PricingPage | undefined;
let cachedData: PricingOfferings | undefined;

/** The parsed pricing page copy; throws on a schema error, so `next build` fails. */
export function getPricing(): PricingPage {
  cachedPage ??= PricingPageSchema.parse(raw);
  return cachedPage;
}

/** The parsed model data (`bun run pricing:sync`). */
export function getPricingData(): PricingOfferings {
  cachedData ??= PricingOfferingsSchema.parse(generated);
  return cachedData;
}

/** Offerings in page order, each joined with its model data; throws when the copy and the data disagree. */
export function getOfferings(): Offering[] {
  const data = getPricingData();
  return getPricing().offerings.map((copy) => {
    const d = data.offerings.find((o) => o.slug === copy.id);
    if (!d) throw new Error(`content/pricing.json offering "${copy.id}" has no model data (run bun run pricing:sync)`);
    return { ...copy, data: OfferingDataSchema.parse(d) };
  });
}

export function getOffering(slug: string): Offering | undefined {
  return getOfferings().find((o) => o.id === slug);
}

/** Offerings whose "Built before" list names this Labs pod (the pod's "Similar scope" link). */
export function offeringsForPod(podSlug: string): Offering[] {
  return getOfferings().filter((o) => o.proof.includes(podSlug));
}
