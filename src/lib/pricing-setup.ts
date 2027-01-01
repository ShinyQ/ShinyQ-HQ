/**
 * The setup picker's arithmetic, used by the server (the pages' "from" figures) and the browser (the live totals), so the
 * two never disagree. Pure and dependency-free: the server prepares every number (`setupModel` in src/content/pricing.ts),
 * this file only adds the chosen parts.
 */
export const SIZES = ["small", "medium", "large"] as const;
export type Size = (typeof SIZES)[number];
type PerSize = Record<Size, number>;
type PerCurrency = { usd: number; idr: number };

export interface SetupModel {
  build: PerCurrency;
  /** One-time setup at cost. */
  setup: PerCurrency;
  fx: number;
  /** Months after launch covered by the warranty instead of a care package. */
  freeMaintenanceMonths: number;
  maintenance: Record<Size, PerCurrency>;
  /** At-cost IDR a month that no choice changes: storage, monitoring, telephony, speech, embeddings. */
  sharedIdr: PerSize;
  /** `vectorIdr`: what a separate search server costs there when the search database runs on its own node. */
  hosts: { id: string; idr: PerSize; vectorIdr: PerSize }[];
  /** Empty when the project has no document search. `hosts` limits an option to some hosts. */
  vectors: { id: string; hosts: string[] | null; ownNode: boolean; idr: PerSize }[];
  /** Empty when the project has no AI. */
  models: { id: string; idr: PerSize }[];
  extras: { id: string; build: PerCurrency; idr: number }[];
}

export interface SetupChoice {
  host: string;
  size: Size;
  vector: string | null;
  model: string | null;
  extras: string[];
}

export type SetupResult = Record<"usd" | "idr", { build: number; monthly: number; firstYear: number }>;

export function vectorsFor(model: SetupModel, host: string) {
  return model.vectors.filter((v) => !v.hosts || v.hosts.includes(host));
}

/** The first option of each list: the cheapest sensible setup, and the recommended one. */
export function defaultChoice(model: SetupModel): SetupChoice {
  const host = model.hosts[0].id;
  return { host, size: "small", vector: vectorsFor(model, host)[0]?.id ?? null, model: model.models[0]?.id ?? null, extras: [] };
}

/** A new host keeps the other choices; a search database it cannot run falls back to that host's first one. */
export function withHost(model: SetupModel, choice: SetupChoice, host: string): SetupChoice {
  const options = vectorsFor(model, host);
  return { ...choice, host, vector: options.some((v) => v.id === choice.vector) ? choice.vector : (options[0]?.id ?? null) };
}

function pick<T extends { id: string }>(list: T[], id: string): T {
  const found = list.find((x) => x.id === id);
  if (!found) throw new Error(`Unknown setup option "${id}"`);
  return found;
}

export function computeSetup(model: SetupModel, choice: SetupChoice): SetupResult {
  const { size } = choice;
  const host = pick(model.hosts, choice.host);
  const vector = choice.vector === null ? null : pick(model.vectors, choice.vector);
  const extras = choice.extras.map((id) => pick(model.extras, id));
  const atCostIdr =
    model.sharedIdr[size] + host.idr[size] + (vector ? vector.idr[size] + (vector.ownNode ? host.vectorIdr[size] : 0) : 0) + (choice.model === null ? 0 : pick(model.models, choice.model).idr[size]) + extras.reduce((n, e) => n + e.idr, 0);
  const result = (c: "usd" | "idr") => {
    const build = model.build[c] + extras.reduce((n, e) => n + e.build[c], 0);
    const running = c === "idr" ? atCostIdr : atCostIdr / model.fx;
    const care = model.maintenance[size][c];
    return { build, monthly: running + care, firstYear: build + model.setup[c] + 12 * running + (12 - model.freeMaintenanceMonths) * care };
  };
  return { usd: result("usd"), idr: result("idr") };
}
