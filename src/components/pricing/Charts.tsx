import type { ReactNode } from "react";
import { CURRENCIES, type Currency } from "@/content/pricing";

/**
 * Server-drawn pricing charts: plain HTML and CSS, every bar beside a text label or value, so the numbers read without
 * the drawing (bars are `aria-hidden`). One meaning per color, shared with the estimator: cyan build, violet running at
 * cost, amber maintenance, a muted ink for a baseline.
 */
export const TONE = { build: "bg-cyan", running: "bg-violet", maintenance: "bg-amber", base: "bg-ink-3/50" } as const;
export type Tone = keyof typeof TONE;

const BAR: Record<Currency, string> = { usd: "flex group-data-[currency=idr]/cur:hidden", idr: "hidden group-data-[currency=idr]/cur:flex" };

/** One horizontal meter: a hairline track with a fill of `share` (0 to 1). */
export function Meter({ share, tone = "build", className = "" }: { share: number; tone?: Tone; className?: string }) {
  return (
    <span aria-hidden="true" className={`block h-2 overflow-hidden rounded-full bg-line ${className}`}>
      <span className={`block h-full rounded-full ${TONE[tone]}`} style={{ width: `${Math.max(0, Math.min(1, share)) * 100}%` }} />
    </span>
  );
}

/** A stacked bar per currency (the shares differ: rates are set per currency, at-cost items are converted). */
export function SplitBar({ shares, tones }: { shares: Record<Currency, number[]>; tones: Tone[] }) {
  return (
    <span className="block">
      {CURRENCIES.map((c) => (
        <span key={c} aria-hidden="true" className={`h-2.5 gap-0.5 overflow-hidden rounded-full ${BAR[c]}`}>
          {shares[c].map((s, i) => (
            <span key={tones[i]} className={TONE[tones[i]]} style={{ width: `${s * 100}%` }} />
          ))}
        </span>
      ))}
    </span>
  );
}

/** A legend entry: a small swatch and its label. */
export function Swatch({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${TONE[tone]}`} />
      {children}
    </span>
  );
}

/** Labelled bars against one scale: label, bar, value. */
export function BarList({ rows }: { rows: { label: string; share: number; value: ReactNode; tone?: Tone; strong?: boolean }[] }) {
  return (
    <ul className="grid gap-3">
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)_auto] items-center gap-3 text-sm sm:grid-cols-[minmax(0,13rem)_minmax(0,1fr)_auto]">
          <span className={r.strong ? "text-ink" : "text-ink-2"}>{r.label}</span>
          <Meter share={r.share} tone={r.tone} />
          <span className={`pv-num text-right ${r.strong ? "text-ink" : "text-ink-2"}`}>{r.value}</span>
        </li>
      ))}
    </ul>
  );
}

/** Milestone payments as a rail with one node per payment (a list on a phone). */
export function PaymentTimeline({ items, weekLabel }: { items: { name: string; trigger: string; week: number; share: string; amount: ReactNode }[]; weekLabel: (n: number) => string }) {
  return (
    <div className="relative">
      <span aria-hidden="true" className="absolute top-[7px] right-0 left-0 hidden h-px bg-line-2 sm:block" />
      <ol className="relative grid gap-6 sm:grid-cols-3 sm:gap-4">
        {items.map((p) => (
          <li key={p.name} className="relative pl-6 sm:pt-7 sm:pl-0">
            <span aria-hidden="true" className="absolute top-1 left-0 size-3.5 rounded-full border-2 border-cyan bg-void sm:top-0" />
            <p className="pv-meta">{weekLabel(p.week)}</p>
            <p className="pv-num mt-1 text-2xl text-ink">{p.amount}</p>
            <p className="mt-1 text-sm text-ink">
              {p.share} {p.name}
            </p>
            <p className="pv-small mt-0.5">{p.trigger}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
