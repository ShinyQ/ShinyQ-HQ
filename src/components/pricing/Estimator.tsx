"use client";

import { useId, useState } from "react";

type Currency = "usd" | "idr";
type Cell = { total: string; build: string; running: string; maintenance: string; shares: [number, number, number] };

export interface EstimatorOption {
  value: string;
  label: string;
}

export interface EstimatorLabels {
  title: string;
  scope: string;
  scenario: string;
  horizon: string;
  /** "Estimated total" heading of the result. */
  total: string;
  build: string;
  running: string;
  maintenance: string;
  note: string;
}

export interface EstimatorProps {
  scopes: EstimatorOption[];
  scenarios: EstimatorOption[];
  horizons: EstimatorOption[];
  /** Keyed `${scope}|${scenario}|${months}`, every combination formatted on the server (`estimatorMatrix`). */
  cells: Record<string, Record<Currency, Cell>>;
  initial: { scope: string; scenario: string; horizon: string };
  labels: EstimatorLabels;
}

const CURRENCIES: Currency[] = ["usd", "idr"];
/** The classes of `Money`: the pricing scope's `data-currency` shows one currency with CSS. */
const SHOW: Record<Currency, string> = { usd: "group-data-[currency=idr]/cur:hidden", idr: "hidden group-data-[currency=idr]/cur:inline" };
const BAR: Record<Currency, string> = { usd: "flex group-data-[currency=idr]/cur:hidden", idr: "hidden group-data-[currency=idr]/cur:flex" };
const CHOICE =
  "inline-flex min-h-11 cursor-pointer items-center rounded-full border border-line px-4 text-sm text-ink-2 transition-colors hover:border-line-2 hover:text-ink has-[:checked]:border-ink has-[:checked]:bg-ink has-[:checked]:text-void has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-cyan motion-reduce:transition-none";
/** One meaning per color, shared with the server charts: cyan build, violet running at cost, amber maintenance. */
const PARTS = [
  { key: "build", tone: "bg-cyan" },
  { key: "running", tone: "bg-violet" },
  { key: "maintenance", tone: "bg-amber" },
] as const;

function Amount({ cell, part }: { cell: Record<Currency, Cell>; part: "total" | "build" | "running" | "maintenance" }) {
  return (
    <>
      {CURRENCIES.map((c) => (
        <span key={c} className={SHOW[c]}>
          {cell[c][part]}
        </span>
      ))}
    </>
  );
}

function Choice({ name, legend, options, value, onChange }: { name: string; legend: string; options: EstimatorOption[]; value: string; onChange: (v: string) => void }) {
  return (
    <fieldset className="min-w-0">
      <legend className="pv-meta mb-2">{legend}</legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => (
          <label key={o.value} className={CHOICE}>
            <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} className="sr-only" />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/**
 * The offering estimator: scope, running scenario and horizon pick one of the combinations the server already computed,
 * so the browser does no math and can never disagree with the tables. Both currencies are in the markup; the page's
 * currency switch shows one. Without JS the initial combination stays readable (the totals table holds the rest).
 */
export function Estimator({ scopes, scenarios, horizons, cells, initial, labels }: EstimatorProps) {
  const id = useId();
  const [scope, setScope] = useState(initial.scope);
  const [scenario, setScenario] = useState(initial.scenario);
  const [horizon, setHorizon] = useState(initial.horizon);
  // The total settles in only after a choice (a response to input); the first paint stays still (no entrance motion).
  const [changed, setChanged] = useState(false);
  const pick = (set: (v: string) => void) => (v: string) => {
    set(v);
    setChanged(true);
  };
  const key = `${scope}|${scenario}|${horizon}`;
  const cell = cells[key] ?? cells[`${initial.scope}|${initial.scenario}|${initial.horizon}`];
  const horizonLabel = horizons.find((h) => h.value === horizon)?.label ?? horizon;

  return (
    <section aria-labelledby={`${id}-title`} className="rounded-[var(--radius-card)] border border-line-2 bg-surface p-5 sm:p-7" data-testid="estimator">
      <h2 id={`${id}-title`} className="pv-h3">
        {labels.title}
      </h2>
      <div className="mt-5 grid gap-4">
        {scopes.length > 1 && <Choice name={`${id}-scope`} legend={labels.scope} options={scopes} value={scope} onChange={pick(setScope)} />}
        <Choice name={`${id}-scenario`} legend={labels.scenario} options={scenarios} value={scenario} onChange={pick(setScenario)} />
        <Choice name={`${id}-horizon`} legend={labels.horizon} options={horizons} value={horizon} onChange={pick(setHorizon)} />
      </div>

      <div className="mt-6 border-t border-line pt-5" aria-live="polite">
        <p className="pv-meta">
          {labels.total}, {horizonLabel}
        </p>
        <p
          key={key}
          className={`pv-num mt-1 text-[length:var(--text-display-s)] leading-none text-ink ${changed ? "animate-[pricing-pop_240ms_ease-out] motion-reduce:animate-none" : ""}`}
          data-testid="estimator-total"
        >
          <Amount cell={cell} part="total" />
        </p>
        {CURRENCIES.map((c) => (
          <div key={c} aria-hidden="true" className={`mt-4 h-2.5 gap-0.5 overflow-hidden rounded-full ${BAR[c]}`}>
            {PARTS.map((p, i) => (
              <span key={p.key} className={`transition-[width] duration-300 ease-out motion-reduce:transition-none ${p.tone}`} style={{ width: `${cell[c].shares[i] * 100}%` }} />
            ))}
          </div>
        ))}
        <dl className="mt-4 grid gap-1.5 text-sm">
          {PARTS.map((p) => (
            <div key={p.key} className="flex items-baseline justify-between gap-4">
              <dt className="flex items-center gap-2 text-ink-2">
                <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${p.tone}`} />
                {labels[p.key]}
              </dt>
              <dd className="pv-num text-ink">
                <Amount cell={cell} part={p.key} />
              </dd>
            </div>
          ))}
        </dl>
        <p className="pv-small mt-4">{labels.note}</p>
      </div>
    </section>
  );
}
