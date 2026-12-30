import type { ReactNode } from "react";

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
