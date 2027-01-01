import raw from "../../content/pricing.json";
import generated from "../../content/generated/pricing-offerings.json";
import webRaw from "../../content/pricing-web.json";
import translations from "../../content/pricing-id.json";
import techRaw from "../../content/pricing-tech.json";
import { joinWebProjects, PricingOfferingsSchema, PricingWebSchema, type OfferingData, type PricingOfferings } from "./pricing-data";
import { IsoDateSchema, LocalizedTextSchema, SlugSchema, type Locale } from "./schema";
import { z } from "zod";
import { computeSetup, defaultChoice, SIZES, type SetupModel, type Size } from "@/lib/pricing-setup";
import { CURRENCIES, formatCompact, formatExact, formatTable, type Currency } from "@/lib/pricing-format";

/**
 * The pricing pages (/[locale]/pricing and /[locale]/pricing/[offering]; owner decisions 2026-12-15, 2026-12-31 and 2027-01-02).
 * - `content/pricing.json`: page copy, public rates, and each offering's plain-language copy and public scope.
 * - `content/generated/pricing-offerings.json` (`bun run pricing:sync`): hours, schedule and at-cost figures from the
 *   owner's financial model, English text; `content/pricing-id.json` translates the text the pages show.
 * - `content/pricing-web.json`: the same data for the projects without AI, written by hand.
 * `getOfferings` applies the public scope (`resolveScope`), so every price uses the same features. Every price is computed
 * here at build time from hours and the public rate of the currency; the pages show one fixed price, never hours. At-cost
 * items (IDR in the model) are converted to USD at `fxIdrPerUsd`. No money amount is a content string. Server-side only.
 */
/** Weekly capacity of the one engineer: no offering may promise more (`tests/content/pricing.test.ts`). */
export const WEEKLY_HOURS = 30;
export const SCENARIOS = ["lean", "standard", "production"] as const;
export type Scenario = (typeof SCENARIOS)[number];
/** The scenarios the pages show: the expected load, and a larger, highly available setup. */
export const SHOWN_SCENARIOS = ["standard", "production"] as const satisfies readonly Scenario[];

const item = z.strictObject({ title: LocalizedTextSchema, text: LocalizedTextSchema });
const positive = z.number().positive();
const FeatureId = z.string().regex(/^[A-Z]+-\d+$/);

/** What the public offer changes in the model: every id must exist there (`resolveScope` throws otherwise). */
const ScopeSchema = z.strictObject({
  /** Features priced apart from the build, each with its public name; `infra` names the monthly lines only it needs. */
  addOns: z.array(item.extend({ id: FeatureId, infra: z.array(z.string()).default([]) })).max(4).default([]),
  /** Features the offer does not contain at all. */
  drop: z.array(FeatureId).default([]),
  /** Features taken from another offering, filed under one of this offering's epics. */
  borrow: z.array(z.strictObject({ from: SlugSchema, id: FeatureId, epic: z.string() })).default([]),
  /** Fixed hours that replace the model's. */
  hours: z.record(FeatureId, positive).default({}),
  /** Delivery weeks when they differ from the model's schedule; the phases stretch or shrink with them. */
  weeks: z.number().int().positive().optional(),
  /** Servers of the Large setup on a public cloud. */
  largeServers: z.number().int().min(2).max(4),
  paymentWeeks: z.array(z.string().regex(/^W\d+$/)).optional(),
});

/** The overview's groups, in page order. */
export const GROUPS = ["web", "ai"] as const;

const OfferingCopySchema = z.strictObject({
  id: SlugSchema,
  /** `web`: a project without AI, so its page never mentions AI models or AI costs. */
  group: z.enum(GROUPS),
  /** Static files on free hosting: no setup to choose, one monthly figure. */
  staticSite: z.boolean().default(false),
  title: LocalizedTextSchema,
  summary: LocalizedTextSchema,
  bestFor: LocalizedTextSchema,
  /** Plain-language answers for a business reader. */
  includes: z.array(LocalizedTextSchema).min(3).max(7),
  notIncluded: z.array(LocalizedTextSchema).min(1).max(5),
  clientProvides: z.array(LocalizedTextSchema).min(1).max(5),
  /** Replace the model's text where the public scope differs from it. */
  architecture: LocalizedTextSchema.optional(),
  acceptance: LocalizedTextSchema.optional(),
  /** Tool names of the core scope, shown as chips with their logos (`getTechLogo`). */
  stack: z.array(z.string()).min(3).max(16),
  scope: ScopeSchema,
  /** Labs pod slugs that show this kind of work was done before ("Built before"; the pod links back, "Similar scope"). */
  proof: z.array(SlugSchema).max(4).default([]),
});

export const PricingPageSchema = z
  .strictObject({
    $comment: z.string().optional(),
    title: LocalizedTextSchema,
    /** The short line under the title. */
    kicker: LocalizedTextSchema,
    /** ISO date the page first went public (JSON-LD `datePublished`). */
    published: IsoDateSchema,
    lead: LocalizedTextSchema,
    /** Hourly rate per currency, set per market (not an FX conversion of each other). */
    rates: z.strictObject({ usd: positive, idr: positive }),
    /** Milestone shares of the development fee, in order. */
    payments: z.array(z.number().positive()).min(1).max(5),
    warrantyDays: z.number().int().nonnegative(),
    /** Planning rate for at-cost items (IDR in the model) shown in USD. */
    fxIdrPerUsd: positive,
    steps: z.array(item).min(2).max(4),
    offerings: z.array(OfferingCopySchema).min(1).max(12),
    excludes: z.array(LocalizedTextSchema).min(1).max(8),
  })
  .refine((p) => Math.abs(p.payments.reduce((a, b) => a + b, 0) - 1) < 1e-9, { message: "payments must sum to 1", path: ["payments"] })
  .refine((p) => new Set(p.offerings.map((o) => o.id)).size === p.offerings.length, { message: "offering ids must be unique", path: ["offerings"] });
export type PricingPage = z.infer<typeof PricingPageSchema>;
export type OfferingCopy = z.infer<typeof OfferingCopySchema>;
export type AddOn = OfferingCopy["scope"]["addOns"][number] & { hours: number; /** At-cost IDR a month at the expected load. */ monthlyIdr: number };
/** One offering: its page copy joined with the model's data in its public scope, plus the optional extras. */
export type Offering = OfferingCopy & { data: OfferingData; addOns: AddOn[] };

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

/** What an optional extra adds to the build price, contingency included. */
export function addOnPrice(page: PricingPage, o: Offering, addOn: AddOn, currency: Currency): number {
  return fee(page, addOn.hours, currency) * (1 + o.data.contingency);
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

/** Monthly running cost of the picker's first choice (VPS, small): the "from" figure of the pages. */
export function runningFrom(page: PricingPage, o: Offering, currency: Currency, data: PricingOfferings = getPricingData()): number {
  return computeSetup(setupModel(page, data, o), defaultChoice(setupModel(page, data, o)))[currency].monthly;
}

/** One-time setup (build-period hosting, AI usage while building, corpus processing, test environment), at cost. */
export function setupCost(page: PricingPage, o: Offering, scenario: Scenario, currency: Currency): number {
  return atCost(
    page,
    o.data.setup.reduce((n, s) => n + (s[scenario] ?? 0), 0),
    currency,
  );
}

/** Features per epic, in the model's order; epics the public scope emptied are left out. */
export function featureGroups(o: Offering) {
  return o.data.epics.map((e) => ({ ...e, features: o.data.features.filter((f) => f.epic === e.name) })).filter((g) => g.features.length > 0);
}

/** Phase spans on the calendar (days) from the task schedule. */
export function scheduleView(o: Offering) {
  const phaseOf = new Map(o.data.features.map((f) => [f.id, f.phase]));
  const weeks = o.data.weeks;
  const phases = o.data.phases.map((p) => {
    const tasks = o.data.schedule.filter((t) => phaseOf.get(t.id) === p.name);
    return { ...p, start: Math.min(...tasks.map((t) => t.start)), finish: Math.max(...tasks.map((t) => t.finish)) };
  });
  return { days: weeks * 7, weeks, phases };
}

// ---------- setup picker ----------

const Usd = z.number().nonnegative();
const Sources = { sources: z.array(z.url()), checked: IsoDateSchema };
const Option = { id: SlugSchema, label: z.string(), logo: z.string().nullable(), text: LocalizedTextSchema, ...Sources };
const PricingTechSchema = z.strictObject({
  $comment: z.string(),
  hoursPerMonth: positive,
  /** Share of input tokens read from the prompt cache, the background API's price factor and the AI planning floor of the model. */
  cacheHitShare: z.number().min(0).max(1),
  backgroundFactor: z.number().positive().max(1),
  aiFloorIdr: positive,
  hosts: z.array(
    z.strictObject({ ...Option, region: z.string().optional(), hourlyUsd: z.strictObject({ serverSmall: positive, serverMedium: positive, database: positive, databaseStandby: positive }).optional() }),
  ),
  vectors: z.array(z.strictObject({ ...Option, hosts: z.array(SlugSchema).optional(), onServer: z.boolean(), monthlyUsd: z.strictObject({ small: Usd, medium: Usd, large: Usd }) })),
  models: z.array(z.strictObject({ ...Option, provider: z.string(), usdPerMillion: z.strictObject({ input: positive, cached: positive, output: positive }) })),
  /** The model of the planning steps, whatever model does the rest. */
  plannerModel: SlugSchema,
});
export type PricingTech = z.infer<typeof PricingTechSchema>;

let cachedTech: PricingTech | undefined;
export function getPricingTech(): PricingTech {
  cachedTech ??= PricingTechSchema.parse(techRaw);
  return cachedTech;
}

/** The model scenario whose volumes and usage lines each size takes. */
const SIZE_SCENARIO: Record<Size, Scenario> = { small: "lean", medium: "standard", large: "production" };
/** Small keeps the Standard hosting (monitoring, backups): every setup is a production setup. */
const HOSTING_SCENARIO: Record<Size, Scenario> = { small: "standard", medium: "standard", large: "production" };
const USAGE_CATEGORIES = [AI_CATEGORY, "Telephony"];
const HOST_CATEGORIES = ["Compute", "Database"];
const isVectorLine = (component: string) => component.startsWith("Vector database: ");
const isLlmLine = (component: string) => component.startsWith("LLM API");
const isGatewayLine = (component: string) => component.startsWith("LLM gateway");

/** At-cost IDR a month of an LLM for a size: volume x tokens at list prices, never below the planning floor. */
function llmCost(page: PricingPage, o: Offering, modelId: string, size: Size): number {
  const tech = getPricingTech();
  const { usage } = o.data;
  const { inputTokens, outputTokens } = usage;
  if (!inputTokens || !outputTokens) throw new Error(`${o.id} has no AI usage`);
  const price = (id: string, input: number, output: number) => {
    const m = tech.models.find((x) => x.id === id);
    if (!m) throw new Error(`content/pricing-tech.json has no model "${id}"`);
    const { usdPerMillion: p } = m;
    return (input * (p.input * (1 - tech.cacheHitShare) + p.cached * tech.cacheHitShare) + output * p.output) / 1e6;
  };
  const perUnit = price(modelId, inputTokens, outputTokens) * (usage.background ? tech.backgroundFactor : 1) + (usage.planner ? price(tech.plannerModel, usage.planner.inputTokens, usage.planner.outputTokens) : 0);
  return Math.max(tech.aiFloorIdr, usage.volumes[SIZE_SCENARIO[size]] * perUnit * page.fxIdrPerUsd);
}

/** Everything the picker needs, as numbers: the browser only adds the chosen parts (`computeSetup`). */
export function setupModel(page: PricingPage, data: PricingOfferings, o: Offering): SetupModel {
  const tech = getPricingTech();
  const bySize = (fn: (size: Size) => number) => Object.fromEntries(SIZES.map((s) => [s, fn(s)])) as Record<Size, number>;
  const each = (fn: (c: Currency) => number) => ({ usd: fn("usd"), idr: fn("idr") });
  const lines = (size: Size, keep: (l: OfferingData["infra"][number]) => boolean) =>
    o.data.infra.filter(keep).reduce((n, l) => n + (l[(USAGE_CATEGORIES.includes(l.category) ? SIZE_SCENARIO : HOSTING_SCENARIO)[size]] ?? 0), 0);
  const hosting = (l: OfferingData["infra"][number]) => HOST_CATEGORIES.includes(l.category) || isGatewayLine(l.component);
  const usesVectors = o.data.infra.some((l) => isVectorLine(l.component));
  return {
    build: each((c) => buildFrom(page, o, c)),
    setup: each((c) => setupCost(page, o, "standard", c)),
    fx: page.fxIdrPerUsd,
    freeMaintenanceMonths: Math.round(page.warrantyDays / 30),
    maintenance: Object.fromEntries(SIZES.map((s) => [s, each((c) => fee(page, maintenanceHours(data, o, HOSTING_SCENARIO[s]).hours, c))])) as SetupModel["maintenance"],
    sharedIdr: bySize((s) => lines(s, (l) => !hosting(l) && !isLlmLine(l.component))),
    hosts: tech.hosts.map((h) => {
      const p = h.hourlyUsd;
      if (!p) return { id: h.id, idr: bySize((s) => lines(s, (l) => hosting(l) && !isVectorLine(l.component))), vectorIdr: bySize((s) => lines(s, (l) => isVectorLine(l.component))) };
      const month = (usd: number) => usd * tech.hoursPerMonth * page.fxIdrPerUsd;
      const idr = { small: month(p.serverSmall + p.database), medium: month(p.serverMedium + p.database), large: month(p.serverMedium * o.scope.largeServers + p.databaseStandby) };
      return { id: h.id, idr, vectorIdr: bySize(() => 0) };
    }),
    vectors: usesVectors ? tech.vectors.map((v) => ({ id: v.id, hosts: v.hosts ?? null, ownNode: v.id === "qdrant", idr: bySize((s) => v.monthlyUsd[s] * page.fxIdrPerUsd) })) : [],
    models: o.group === "web" ? [] : tech.models.map((m) => ({ id: m.id, idr: bySize((s) => llmCost(page, o, m.id, s)) })),
    extras: o.addOns.map((a) => ({ id: a.id, build: each((c) => addOnPrice(page, o, a, c)), idr: a.monthlyIdr })),
  };
}

// ---------- formatting ----------

export { CURRENCIES, formatCompact, formatExact, formatTable, type Currency };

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

/** The parsed model data (`bun run pricing:sync`) joined with the web projects (`content/pricing-web.json`). */
export function getPricingData(): PricingOfferings {
  cachedData ??= joinWebProjects(PricingOfferingsSchema.parse(generated), PricingWebSchema.parse(webRaw));
  return cachedData;
}

/** The model's data in the public scope: extras split off, features dropped or borrowed, fixed hours, weeks. */
export function resolveScope(copy: OfferingCopy, model: PricingOfferings): { data: OfferingData; addOns: AddOn[] } {
  const find = (slug: string) => {
    const d = model.offerings.find((o) => o.slug === slug);
    if (!d) throw new Error(`content/pricing.json offering "${slug}" has no model data (run bun run pricing:sync)`);
    return d;
  };
  const base = find(copy.id);
  const { scope } = copy;
  const hoursOf = (f: OfferingData["features"][number]) => ({ ...f, hours: scope.hours[f.id] ?? f.hours });
  const borrowed = scope.borrow.map((b) => {
    const f = find(b.from).features.find((x) => x.id === b.id);
    if (!f) throw new Error(`content/pricing.json: ${copy.id} borrows unknown feature ${b.id}`);
    if (!base.epics.some((e) => e.name === b.epic)) throw new Error(`content/pricing.json: ${copy.id} has no epic "${b.epic}"`);
    return { ...f, epic: b.epic };
  });
  const all = [...base.features, ...borrowed].map(hoursOf);
  const byId = new Map(all.map((f) => [f.id, f]));
  for (const id of [...scope.drop, ...scope.addOns.map((a) => a.id), ...Object.keys(scope.hours)]) {
    if (!byId.has(id)) throw new Error(`content/pricing.json: ${copy.id} names unknown feature ${id}`);
  }
  if (scope.paymentWeeks && scope.paymentWeeks.length !== base.payments.length) throw new Error(`content/pricing.json: ${copy.id} needs ${base.payments.length} paymentWeeks`);
  const outside = new Set([...scope.drop, ...scope.addOns.map((a) => a.id)]);
  const line = (component: string) => {
    const l = base.infra.find((i) => i.component === component);
    if (!l) throw new Error(`content/pricing.json: ${copy.id} names unknown monthly line "${component}"`);
    return l;
  };
  const extraLines = new Set(scope.addOns.flatMap((a) => a.infra.map((c) => line(c).component)));
  const weeks = scope.weeks ?? base.weeks;
  const stretch = weeks / base.weeks;
  return {
    addOns: scope.addOns.map((a) => ({ ...a, hours: byId.get(a.id)!.hours, monthlyIdr: a.infra.reduce((n, c) => n + (line(c).standard ?? 0), 0) })),
    data: {
      ...base,
      weeks,
      features: all.filter((f) => !outside.has(f.id)),
      infra: base.infra.filter((l) => !extraLines.has(l.component)),
      schedule: base.schedule.map((t) => ({ ...t, start: t.start * stretch, duration: t.duration * stretch, finish: t.finish * stretch })),
      payments: base.payments.map((p, i) => ({ ...p, week: scope.paymentWeeks?.[i] ?? p.week })),
    },
  };
}

let cachedOfferings: Offering[] | undefined;

/** Offerings in page order, each joined with its model data in the public scope. */
export function getOfferings(): Offering[] {
  cachedOfferings ??= getPricing().offerings.map((copy) => ({ ...copy, ...resolveScope(copy, getPricingData()) }));
  return cachedOfferings;
}

/** The lowest build price of the offerings ("Projects from ..."). */
export function lowestBuild(currency: Currency): number {
  return Math.min(...getOfferings().map((o) => buildFrom(getPricing(), o, currency)));
}

export function getOffering(slug: string): Offering | undefined {
  return getOfferings().find((o) => o.id === slug);
}

/** Offerings whose "Built before" list names this Labs pod (the pod's "Similar scope" link). */
export function offeringsForPod(podSlug: string): Offering[] {
  return getOfferings().filter((o) => o.proof.includes(podSlug));
}
