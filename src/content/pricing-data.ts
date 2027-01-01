import { z } from "zod";

/**
 * Shape of content/generated/pricing-offerings.json, written by `bun run pricing:sync` from the owner's private financial
 * model (owner decision 2026-12-15). Numbers are hours, days, shares and at-cost IDR figures only: no amount derived
 * from the private hourly rate is ever stored. Indonesian text lives in content/pricing-id.json, keyed by the English
 * string. No zod-free consumer: server-side and scripts only.
 */

/** Rates of the private model that must never reach the public site (list and negotiated). */
export const PRIVATE_RATES = [400000, 450000] as const;

const Text = z.string();
/** A monthly or one-time IDR figure per scenario; null when the item is not needed in that scenario. */
const Scenarios = z.strictObject({ lean: z.number().nullable(), standard: z.number().nullable(), production: z.number().nullable() });
const Id = z.string().regex(/^[A-Z0-9]+(?:-\d+)?$/);

const FeatureSchema = z.strictObject({
  id: Id,
  epic: Text,
  name: Text,
  implementation: Text,
  deliverable: Text,
  priority: z.enum(["Must", "Should", "Could"]),
  hours: z.number().positive(),
  phase: Text,
  baselineHours: z.number().nonnegative(),
  aiEligible: z.boolean(),
  reuse: Text,
  dependsOn: z.array(Id),
});

export const OfferingDataSchema = z.strictObject({
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  tier: Text,
  brief: z.strictObject({
    problem: Text,
    solution: Text,
    users: Text,
    architecture: Text,
    scope: Text,
    assumptions: Text,
    deliverables: Text,
    acceptance: Text,
  }),
  stack: z.strictObject({ frontend: Text, backend: Text, data: Text, ai: Text }),
  contingency: z.number().min(0).max(0.5),
  savings: z.strictObject({ manualHours: z.number(), reuseSavedHours: z.number(), aiSavedHours: z.number(), aiAssisted: z.boolean() }),
  epics: z.array(z.strictObject({ id: Id, name: Text })).min(1),
  phases: z.array(z.strictObject({ id: Id, name: Text })).min(1),
  features: z.array(FeatureSchema).min(1),
  schedule: z.array(z.strictObject({ id: Id, allocation: z.number(), start: z.number(), duration: z.number(), finish: z.number() })),
  milestones: z.array(z.strictObject({ name: Text, anchor: Id, finish: z.number() })),
  calendarDays: z.number().positive(),
  weeks: z.number().int().positive(),
  infra: z.array(
    z.strictObject({ type: Text, category: Text, component: Text, note: Text, provider: Text, configuration: Text, purpose: Text, lean: z.number().nullable(), standard: z.number().nullable(), production: z.number().nullable() }),
  ),
  setup: z.array(z.strictObject({ item: Text, basis: Text, ...Scenarios.shape })),
  /** Monthly volumes and LLM tokens per unit (question, run, document, call minute): no prices. A web project has no tokens. */
  usage: z.strictObject({
    unit: z.enum(["queries", "workflow runs", "documents", "call minutes", "visits", "orders", "requests"]),
    volumes: z.strictObject({ lean: z.number().positive(), standard: z.number().positive(), production: z.number().positive() }),
    inputTokens: z.number().positive().optional(),
    outputTokens: z.number().positive().optional(),
    /** The calls run through a background (batch) API at a lower price. */
    background: z.boolean().default(false),
    planner: z.strictObject({ inputTokens: z.number().positive(), outputTokens: z.number().positive() }).nullable().default(null),
  }),
  maintenance: z.strictObject({ lean: Text, standard: Text, production: Text }),
  payments: z.array(z.strictObject({ name: Text, trigger: Text, week: Text, share: z.number().positive() })).min(1),
  assumptions: z.array(Text),
});
export type OfferingData = z.infer<typeof OfferingDataSchema>;

export const PricingOfferingsSchema = z.strictObject({
  source: z.string(),
  packages: z.array(z.strictObject({ name: Text, hours: z.number().nonnegative(), response: Text, bestFor: Text })).min(1),
  packageNote: Text,
  inclusions: z.array(z.strictObject({ service: Text, basic: Text, standard: Text, extended: Text, definition: Text })),
  offerings: z.array(OfferingDataSchema).min(1),
});
type Synced = z.infer<typeof PricingOfferingsSchema>;
/** The synced model joined with the web projects: each care service also says what the Light package covers. */
export type PricingOfferings = Omit<Synced, "inclusions"> & { inclusions: (Synced["inclusions"][number] & { light?: string })[] };

/** Shape of content/pricing-web.json: the projects without AI, written by hand (owner decision 2027-01-02). */
export const PricingWebSchema = z.strictObject({
  $comment: z.string(),
  /** The smallest care package, for these projects only. */
  package: PricingOfferingsSchema.shape.packages.element,
  /** What that package covers, by service name of the synced model. */
  coverage: z.record(z.string(), Text),
  offerings: z.array(OfferingDataSchema).min(1),
});

/** The synced model plus the web projects; throws when a care service has no Light coverage. */
export function joinWebProjects(model: Synced, web: z.infer<typeof PricingWebSchema>): PricingOfferings {
  const light = (service: string) => {
    const text = web.coverage[service];
    if (!text) throw new Error(`content/pricing-web.json has no coverage for "${service}"`);
    return text;
  };
  return { ...model, packages: [web.package, ...model.packages], inclusions: model.inclusions.map((i) => ({ ...i, light: light(i.service) })), offerings: [...web.offerings, ...model.offerings] };
}

/**
 * Every string of the data, for the safety lint; with `translatable`, only the prose the pages show in the reader's
 * language. Everything else (briefs, notes, tiers, technical specs, provider names) stays in English and off the page:
 * the plain-language copy lives in content/pricing.json.
 */
export function offeringTexts(data: PricingOfferings, options: { translatable?: boolean } = {}): string[] {
  const out: string[] = [];
  const add = (...texts: string[]) => out.push(...texts.filter((t) => t && t !== "N/A"));
  add(data.packageNote);
  for (const p of data.packages) add(p.response, p.bestFor);
  for (const i of data.inclusions) add(i.service, i.light ?? "", i.basic, i.standard, i.extended, i.definition);
  for (const o of data.offerings) {
    add(o.brief.architecture, o.brief.acceptance, ...o.epics.map((e) => e.name), ...o.phases.map((p) => p.name));
    for (const f of o.features) add(f.name, f.deliverable);
    for (const i of o.infra) add(i.category, i.component);
    for (const s of o.setup) add(s.item);
    for (const p of o.payments) add(p.name, p.trigger);
    if (!options.translatable) {
      add(o.tier, ...Object.values(o.brief), ...o.assumptions, ...o.milestones.map((m) => m.name));
      add(...Object.values(o.stack), o.maintenance.lean, o.maintenance.standard, o.maintenance.production);
      for (const f of o.features) add(f.implementation, f.reuse, f.epic, f.phase);
      for (const i of o.infra) add(i.type, i.provider, i.configuration, i.note, i.purpose);
      for (const s of o.setup) add(s.basis);
      for (const p of o.payments) add(p.week);
    }
  }
  for (const p of data.packages) if (!options.translatable) add(p.name);
  return out;
}
