import type { scheduleView } from "@/content/pricing";

type View = ReturnType<typeof scheduleView>;

/** Left offset and width of a day span on the board, in percent. */
const span = (start: number, finish: number, days: number) => ({
  left: `${(start / days) * 100}%`,
  width: `${Math.max(((finish - start) / days) * 100, 1.2)}%`,
});

/**
 * The timeline as a week board: one bar per phase from its first task's start to its last task's finish.
 * Server-rendered CSS, no chart library; each phase also says its weeks in text for readers without the drawing.
 */
export function ScheduleBars({ view, labels, tr }: { view: View; labels: { phase: string; week: (n: number) => string; range: (from: number, to: number) => string }; tr: (s: string) => string }) {
  const { days, weeks, phases } = view;
  const row = "grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)] items-center gap-3 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)]";
  const line = `calc(100% / ${weeks})`;
  return (
    <div>
      <div className={row} aria-hidden="true">
        <span className="pv-meta">{labels.phase}</span>
        <div className="grid text-center text-xs text-ink-3" style={{ gridTemplateColumns: `repeat(${weeks}, minmax(0, 1fr))` }}>
          {Array.from({ length: weeks }, (_, i) => (
            <span key={i} className="border-l border-line py-1 first:border-l-0">
              {labels.week(i + 1)}
            </span>
          ))}
        </div>
      </div>
      <ul className="mt-1 grid gap-2">
        {phases.map((p) => (
          <li key={p.id} className={row}>
            <span className="text-sm text-ink">
              {tr(p.name)}
              <span className="sr-only">, {labels.range(Math.floor(p.start / 7) + 1, Math.max(1, Math.ceil(p.finish / 7)))}</span>
            </span>
            <div aria-hidden="true" className="relative h-6" style={{ backgroundImage: `repeating-linear-gradient(to right, transparent 0, transparent calc(${line} - 1px), var(--color-line) calc(${line} - 1px), var(--color-line) ${line})` }}>
              <span className="absolute inset-y-1 rounded-sm bg-[var(--color-cyan)]/70" style={span(p.start, p.finish, days)} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
