import type { scheduleView } from "@/content/pricing";

type View = ReturnType<typeof scheduleView>;

interface Labels {
  phase: string;
  week: (n: number) => string;
  weekOf: (n: number) => string;
  milestones: string;
  tasks: string;
  hours: (h: number) => string;
}

/** Left offset and width of a day span on the board, in percent. */
const span = (start: number, finish: number, days: number) => ({
  left: `${(start / days) * 100}%`,
  width: `${Math.max(((finish - start) / days) * 100, 1.2)}%`,
});

function WeekHeader({ weeks, label }: { weeks: number; label: (n: number) => string }) {
  return (
    <div className="grid text-center text-xs text-ink-3" style={{ gridTemplateColumns: `repeat(${weeks}, minmax(0, 1fr))` }} aria-hidden="true">
      {Array.from({ length: weeks }, (_, i) => (
        <span key={i} className="border-l border-line py-1 first:border-l-0">
          {label(i + 1)}
        </span>
      ))}
    </div>
  );
}

function Track({ weeks, children }: { weeks: number; children: React.ReactNode }) {
  return (
    <div className="relative h-6" style={{ backgroundImage: `repeating-linear-gradient(to right, transparent 0, transparent calc(100% / ${weeks} - 1px), var(--color-line) calc(100% / ${weeks} - 1px), var(--color-line) calc(100% / ${weeks}))` }}>
      {children}
    </div>
  );
}

/**
 * The schedule as a week board: one bar per phase from its first task's start to its last task's finish, milestones by
 * week, and the task-by-task board folded below. Server-rendered CSS, no chart library; every bar has a text label.
 */
export function ScheduleBars({ view, labels, tr }: { view: View; labels: Labels; tr: (s: string) => string }) {
  const { days, weeks, phases, tasks, milestones } = view;
  const row = "grid grid-cols-[minmax(0,10rem)_minmax(0,1fr)] items-center gap-3 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)]";
  return (
    <div>
      <div className={row}>
        <span className="pv-meta">{labels.phase}</span>
        <WeekHeader weeks={weeks} label={labels.week} />
      </div>
      <ul className="mt-1 grid gap-2">
        {phases.map((p) => (
          <li key={p.id} className={row}>
            <span className="text-sm text-ink">
              {tr(p.name)}
              <span className="block text-ink-3">{labels.hours(p.hours)}</span>
            </span>
            <Track weeks={weeks}>
              <span className="absolute inset-y-1 rounded-sm bg-[var(--color-cyan)]/70" style={span(p.start, p.finish, days)} />
            </Track>
          </li>
        ))}
      </ul>

      <h3 className="pv-h3 mt-8">{labels.milestones}</h3>
      <ol className="mt-3 grid gap-1.5 sm:grid-cols-2">
        {milestones.map((m) => (
          <li key={m.name} className="flex items-baseline gap-2 text-sm">
            <span aria-hidden="true" className="text-[var(--color-cyan)]">
              ◆
            </span>
            <span className="text-ink">{tr(m.name)}</span>
            <span className="text-ink-3">{labels.weekOf(m.week)}</span>
          </li>
        ))}
      </ol>

      <details className="mt-8">
        <summary className="pv-go cursor-pointer">{labels.tasks}</summary>
        <div className="mt-4 overflow-x-auto" role="region" aria-label={labels.tasks} tabIndex={0}>
          <div className="min-w-[36rem]">
            <div className={row}>
              <span />
              <WeekHeader weeks={weeks} label={labels.week} />
            </div>
            <ul className="mt-1 grid gap-1">
              {tasks.map((task) => (
                <li key={task.id} className={row}>
                  <span className="truncate text-xs text-ink-2" title={tr(task.name)}>
                    <span className="text-ink-3">{task.id}</span> {tr(task.name)}
                  </span>
                  <Track weeks={weeks}>
                    <span
                      className="absolute inset-y-1.5 rounded-sm bg-[var(--color-violet)]/70"
                      style={{ ...span(task.start, task.finish, days), opacity: task.allocation < 1 ? 0.6 : 1 }}
                    />
                  </Track>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </details>
    </div>
  );
}
