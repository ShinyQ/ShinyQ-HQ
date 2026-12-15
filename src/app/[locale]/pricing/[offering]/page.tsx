import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { JsonLd } from "@/components/JsonLd";
import { PageIntro, SectionSplit } from "@/components/page/Layout";
import { BarList, Meter, PaymentTimeline, SplitBar, Swatch } from "@/components/pricing/Charts";
import { CurrencySwitch } from "@/components/pricing/CurrencySwitch";
import { Estimator } from "@/components/pricing/Estimator";
import { CURRENCY_SCOPE_ID, each, Money } from "@/components/pricing/Money";
import { ScheduleBars } from "@/components/pricing/ScheduleBars";
import { ScrollTable } from "@/components/pricing/ScrollTable";
import { getPod } from "@/content/load";
import { LOCALES } from "@/content/locales";
import {
  buildBreakdown,
  CURRENCIES,
  defaultCurrency,
  estimatorMatrix,
  featurePrice,
  formatCompact,
  formatExact,
  formatHours,
  formatPercent,
  formatTable,
  getOffering,
  getOfferings,
  getPricing,
  getPricingData,
  groupTotals,
  HORIZONS,
  maintenanceHours,
  monthly,
  priorities,
  runningFrom,
  savings,
  SCENARIOS,
  scheduleView,
  setupCost,
  totalFor,
  totalHours,
  tr,
  warrantyMonths,
  type Currency,
} from "@/content/pricing";
import type { Locale } from "@/content/schema";
import { assertLocale } from "@/i18n/locale";
import { Link } from "@/i18n/navigation";
import { pageJsonLd } from "@/lib/jsonld";
import { seoMetadata } from "@/lib/seo";

export const dynamicParams = false;

export function generateStaticParams() {
  return LOCALES.flatMap((locale) => getOfferings().map((o) => ({ locale, offering: o.id })));
}

export async function generateMetadata({ params }: PageProps<"/[locale]/pricing/[offering]">): Promise<Metadata> {
  const { locale, offering } = await params;
  return getOffering(offering) ? seoMetadata(assertLocale(locale), `/pricing/${offering}`) : {};
}

const SECTIONS = ["brief", "features", "schedule", "running", "totals", "payments", "proof", "assumptions"] as const;

/** One example offering in full: an estimator, brief, priced features by epic, schedule, running costs, totals, payments, proof. */
export default async function PricingOfferingPage({ params }: PageProps<"/[locale]/pricing/[offering]">) {
  const { locale: raw, offering: slug } = await params;
  const locale: Locale = assertLocale(raw);
  setRequestLocale(locale);
  const o = getOffering(slug);
  if (!o) notFound();
  const t = await getTranslations({ locale, namespace: "pricing" });
  const page = getPricing();
  const data = getPricingData();
  const d = o.data;
  const money = (fn: (c: Currency) => number, format = formatTable, suffix?: string) => <Money amounts={each((c) => format(fn(c), c, locale))} suffix={suffix} />;
  const hrs = (h: number) => formatHours(h, locale);
  const sv = savings(o);
  const build = { usd: buildBreakdown(page, o, "usd"), idr: buildBreakdown(page, o, "idr") };
  const sectionTitle: Record<(typeof SECTIONS)[number], string> = {
    brief: t("briefTitle"),
    features: t("featuresTitle"),
    schedule: t("scheduleTitle"),
    running: t("runningTitle"),
    totals: t("totalsTitle"),
    payments: t("paymentsTitle"),
    proof: t("builtBeforeTitle"),
    assumptions: t("assumptionsTitle"),
  };
  const proof = o.proof.map((slug) => getPod(slug)).filter((pod) => pod !== undefined);
  const sections = SECTIONS.filter((id) => id !== "proof" || proof.length > 0);
  const matrix = estimatorMatrix(page, data, o, locale);
  const scopeLabel = { Must: t("scopeMust"), Should: t("scopeShould"), Could: t("scopeCould") };
  const epics = groupTotals(o, "epic");
  const maxEpic = Math.max(...epics.map((e) => e.hours));
  const monthlySplit = (s: (typeof SCENARIOS)[number]) =>
    Object.fromEntries(
      CURRENCIES.map((c) => {
        const m = monthly(page, data, o, s, c);
        return [c, [(m.infra + m.ai) / m.total, m.maintenance / m.total]];
      }),
    ) as Record<Currency, number[]>;
  const keyNumbers = [
    { label: t("colEffort"), value: t("hours", { count: Math.round(totalHours(o)) }) },
    { label: t("colWeeks"), value: t("weeks", { count: d.weeks }) },
    { label: t("colBuild"), value: money((c) => build[c].total, formatCompact) },
    { label: t("colRunning"), value: money((c) => runningFrom(page, o, c, data), formatCompact, t("perMonthShort")) },
  ];
  const brief = [
    ["problem", d.brief.problem],
    ["solution", d.brief.solution],
    ["users", d.brief.users],
    ["architecture", d.brief.architecture],
    ["scope", d.brief.scope],
    ["inputs", d.brief.assumptions],
    ["deliverables", d.brief.deliverables],
    ["acceptance", d.brief.acceptance],
  ] as const;
  const stack = [
    ["stackFrontend", d.stack.frontend],
    ["stackBackend", d.stack.backend],
    ["stackData", d.stack.data],
    ["stackAi", d.stack.ai],
  ] as const;
  const neededLines = d.infra.filter((l) => SCENARIOS.some((s) => l[s] !== null));
  const notNeeded = d.infra.filter((l) => SCENARIOS.every((s) => l[s] === null));
  const categories = [...new Set(neededLines.map((l) => l.category))];
  const na = <span className="text-ink-3">{t("na")}</span>;
  const scenarioCols = SCENARIOS.map((s) => (
    <th key={s} scope="col" className="text-right">
      {t(s)}
    </th>
  ));

  return (
    <div id={CURRENCY_SCOPE_ID} data-currency={defaultCurrency(locale)} className="group/cur">
      <JsonLd data={pageJsonLd(locale, `/pricing/${o.id}`)} />
      <PageIntro title={o.title[locale]} lead={o.summary[locale]} crumb={{ href: "/pricing", label: page.title[locale] }}>
        <p className="pv-body mt-4 text-ink-2">
          <span className="chip mr-2 align-middle">{tr(d.tier, locale)}</span>
          <span className="text-ink">{t("bestFor")}</span> {o.bestFor[locale]}
        </p>
      </PageIntro>

      <section aria-label={t("atAGlance")} className="pv-wrap mt-10 grid gap-10 lg:grid-cols-12 lg:gap-8">
        <div className="min-w-0 lg:col-span-7">
          <div className="flex justify-end pb-3 lg:justify-start">
            <CurrencySwitch target={CURRENCY_SCOPE_ID} initial={defaultCurrency(locale)} label={t("currency")} />
          </div>
          <dl className="grid grid-cols-2 border-y border-line">
            {keyNumbers.map((k, i) => (
              <div key={k.label} className={`flex flex-col gap-1 py-5 pr-4 ${i % 2 ? "border-l border-line pl-4 sm:pl-6" : ""} ${i > 1 ? "border-t border-line" : ""}`}>
                <dt className="pv-meta">{k.label}</dt>
                <dd className="pv-num text-3xl text-ink sm:text-4xl">{k.value}</dd>
              </div>
            ))}
          </dl>
          <h2 className="pv-h3 mt-10">{t("savingsTitle")}</h2>
          <div className="mt-4">
            <BarList
              rows={[
                { label: t("manual"), share: 1, value: t("hours", { count: hrs(sv.manualHours) }), tone: "base" },
                { label: t("withReuse"), share: sv.withReuse / sv.manualHours, value: t("hours", { count: hrs(sv.withReuse) }), tone: "base" },
                { label: t("final"), share: sv.final / sv.manualHours, value: t("hours", { count: hrs(sv.final) }), tone: "build", strong: true },
              ]}
            />
          </div>
          <p className="pv-small mt-3">{t("saved", { percent: formatPercent(sv.savedShare, locale) })}</p>
          <h2 className="pv-h3 mt-10">{t("prioritiesTitle")}</h2>
          <dl className="mt-3 grid gap-3 sm:grid-cols-3">
            {priorities(page, o, "usd").map((p) => (
              <div key={p.priority} className="rounded-[var(--radius-card)] border border-line p-4">
                <dt className="pv-meta">{t(p.priority)}</dt>
                <dd className="pv-num mt-1 text-xl text-ink">{p.hours ? t("hours", { count: hrs(p.hours) }) : t("none")}</dd>
                {p.cumulativePrice !== null && (
                  <dd className="pv-small mt-1">
                    {t("stopsHere")}: {money((c) => priorities(page, o, c).find((x) => x.priority === p.priority)!.cumulativePrice!)}
                  </dd>
                )}
              </div>
            ))}
          </dl>
        </div>
        <div className="min-w-0 lg:col-span-5">
          <div className="lg:sticky lg:top-24">
            <Estimator
              scopes={matrix.scopes.map((v) => ({ value: v, label: scopeLabel[v] }))}
              scenarios={SCENARIOS.map((v) => ({ value: v, label: t(v) }))}
              horizons={HORIZONS.map((n) => ({ value: String(n), label: t("months", { count: n }) }))}
              cells={matrix.cells}
              initial={{ scope: matrix.scopes.at(-1)!, scenario: "standard", horizon: "6" }}
              labels={{
                title: t("estimatorTitle"),
                scope: t("scopeLabel"),
                scenario: t("scenarioLabel"),
                horizon: t("horizonLabel"),
                total: t("estimateTotal"),
                build: t("estimateBuild"),
                running: t("estimateRunning"),
                maintenance: t("estimateMaintenance"),
                note: t("estimateNote", { days: page.warrantyDays }),
              }}
            />
          </div>
        </div>
      </section>

      <nav aria-labelledby="toc-title" className="pv-wrap mt-8">
        <div className="pv-filters overflow-x-auto px-3 py-2">
          <h2 id="toc-title" className="sr-only">
            {t("toc")}
          </h2>
          <ul className="flex gap-1.5 whitespace-nowrap">
            {sections.map((id) => (
              <li key={id}>
                <a href={`#${id}`} className="chip min-h-11">
                  {sectionTitle[id]}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </nav>

      <SectionSplit id="brief" title={sectionTitle.brief}>
        <dl className="grid gap-6">
          {brief.map(([key, text]) => (
            <div key={key}>
              <dt className="pv-h3">{t(key)}</dt>
              {(key === "scope" ? tr(text, locale).split(/\s(?=OUT:|TIDAK TERMASUK:)/) : [tr(text, locale)]).map((part) => (
                <dd key={part} className="pv-body mt-1.5">
                  {part}
                </dd>
              ))}
            </div>
          ))}
          <div>
            <dt className="pv-h3">{t("stackTitle")}</dt>
            <dd className="mt-2">
              <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
                {stack.map(([key, text]) => (
                  <div key={key}>
                    <dt className="pv-meta">{t(key)}</dt>
                    <dd className="pv-body">{text}</dd>
                  </div>
                ))}
              </dl>
            </dd>
          </div>
        </dl>
      </SectionSplit>

      <SectionSplit id="features" title={sectionTitle.features}>
        <ul className="border-b border-line">
          {epics.map((epic) => (
            <li key={epic.id} id={`epic-${epic.id}`} className="border-t border-line">
              <details className="group/row">
                <summary className="grid cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 py-3 sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)_4.5rem_6rem] [&::-webkit-details-marker]:hidden">
                  <span className="pv-row-title">
                    {tr(epic.name, locale)}
                    <span aria-hidden="true" className="ml-2 inline-block text-ink-3 group-open/row:rotate-90">
                      ›
                    </span>
                  </span>
                  <span className="col-span-2 row-start-2 sm:col-span-1 sm:row-start-auto">
                    <Meter share={epic.hours / maxEpic} />
                    <span className="pv-meta mt-1 block sm:hidden">{t("featureCount", { count: epic.features.length })}</span>
                  </span>
                  <span className="pv-meta text-right">{t("hours", { count: hrs(epic.hours) })}</span>
                  <span className="hidden text-right font-semibold text-ink sm:block">{money((c) => featurePrice(page, epic.hours, c))}</span>
                </summary>
                <ScrollTable label={tr(epic.name, locale)} className="pb-4">
                  <thead>
                    <tr>
                      <th scope="col">{t("colId")}</th>
                      <th scope="col">{t("colFeature")}</th>
                      <th scope="col">{t("colPriority")}</th>
                      <th scope="col" className="text-right">
                        {t("colHours")}
                      </th>
                      <th scope="col" className="text-right">
                        {t("colPrice")}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {epic.features.map((f) => (
                      <tr key={f.id}>
                        <td className="whitespace-nowrap text-ink-3">{f.id}</td>
                        <th scope="row" className="font-normal">
                          <span className="text-ink">{tr(f.name, locale)}</span>
                          <span className="mt-0.5 block text-ink-2">{tr(f.deliverable, locale)}</span>
                          <span className="mt-0.5 block text-ink-3">{f.implementation}</span>
                        </th>
                        <td className="whitespace-nowrap">{t(f.priority)}</td>
                        <td className="text-right">{hrs(f.hours)}</td>
                        <td className="whitespace-nowrap text-right">{money((c) => featurePrice(page, f.hours, c))}</td>
                      </tr>
                    ))}
                  </tbody>
                </ScrollTable>
              </details>
            </li>
          ))}
        </ul>
        <dl className="mt-4 grid max-w-md gap-1.5 text-sm">
          {[
            [t("subtotal"), (c: Currency) => build[c].subtotal],
            [t("contingencyLine", { percent: formatPercent(d.contingency, locale) }), (c: Currency) => build[c].contingency],
          ].map(([label, fn]) => (
            <div key={String(label)} className="flex justify-between gap-4">
              <dt className="text-ink-2">{label as string}</dt>
              <dd className="pv-num">{money(fn as (c: Currency) => number)}</dd>
            </div>
          ))}
          <div className="flex justify-between gap-4 border-t border-line pt-1.5 font-semibold text-ink">
            <dt>{t("buildPrice")}</dt>
            <dd className="pv-num">{money((c) => build[c].total)}</dd>
          </div>
        </dl>
      </SectionSplit>

      <SectionSplit id="schedule" title={sectionTitle.schedule}>
        <ScheduleBars
          view={scheduleView(o)}
          labels={{
            phase: t("phaseCol"),
            week: (n) => t("weekShort", { n }),
            weekOf: (n) => t("weekOf", { n }),
            milestones: t("milestones"),
            tasks: t("taskSchedule"),
            hours: (h) => t("hours", { count: hrs(h) }),
          }}
          tr={(s) => tr(s, locale)}
        />
      </SectionSplit>

      <SectionSplit id="running" title={sectionTitle.running} intro={t("scenarioNote")}>
        <h3 className="pv-h3">{t("costSplitTitle")}</h3>
        <ul className="mt-4 grid gap-4" data-testid="cost-split">
          {SCENARIOS.map((sc) => (
            <li key={sc} className="grid grid-cols-[6rem_minmax(0,1fr)] items-center gap-x-4 gap-y-1 sm:grid-cols-[8rem_minmax(0,1fr)_8rem]">
              <span className="text-sm text-ink">{t(sc)}</span>
              <SplitBar shares={monthlySplit(sc)} tones={["running", "maintenance"]} />
              <span className="pv-num col-start-2 text-sm text-ink sm:col-start-auto sm:text-right">{money((c) => monthly(page, data, o, sc, c).total, formatTable, t("perMonthShort"))}</span>
            </li>
          ))}
        </ul>
        <p className="pv-small mt-3 flex flex-wrap gap-x-5 gap-y-1">
          <Swatch tone="running">{t("atCost")}</Swatch>
          <Swatch tone="maintenance">{t("maintenance")}</Swatch>
        </p>
        <ScrollTable label={sectionTitle.running} className="mt-10">
          <thead>
            <tr>
              <th scope="col">{t("colComponent")}</th>
              {scenarioCols}
            </tr>
          </thead>
          {categories.map((cat) => (
            <tbody key={cat}>
              <tr>
                <th colSpan={4} scope="colgroup" className="pv-meta pt-4">
                  {tr(cat, locale)}
                </th>
              </tr>
              {neededLines
                .filter((l) => l.category === cat)
                .map((l) => (
                  <tr key={l.component}>
                    <th scope="row" className="font-normal">
                      <details>
                        <summary className="cursor-pointer text-ink">{tr(l.component, locale)}</summary>
                        <span className="mt-1 block text-ink-2">{tr(l.purpose, locale)}</span>
                        <span className="mt-1 block text-ink-3">
                          {l.provider}. {l.configuration}
                        </span>
                        {l.note && <span className="mt-1 block text-ink-3">{tr(l.note, locale)}</span>}
                      </details>
                    </th>
                    {SCENARIOS.map((s) => (
                      <td key={s} className="whitespace-nowrap text-right">
                        {l[s] === null ? na : money((c) => (c === "idr" ? l[s]! : l[s]! / page.fxIdrPerUsd))}
                      </td>
                    ))}
                  </tr>
                ))}
            </tbody>
          ))}
          <tbody>
            {(["infra", "ai"] as const).map((k) => (
              <tr key={k}>
                <th scope="row">{t(k === "infra" ? "monthlyInfra" : "monthlyAi")}</th>
                {SCENARIOS.map((s) => (
                  <td key={s} className="whitespace-nowrap text-right">
                    {money((c) => monthly(page, data, o, s, c)[k])}
                  </td>
                ))}
              </tr>
            ))}
            <tr>
              <th scope="row">{t("maintenance")}</th>
              {SCENARIOS.map((s) => {
                const m = maintenanceHours(data, o, s);
                return (
                  <td key={s} className="whitespace-nowrap text-right">
                    {money((c) => monthly(page, data, o, s, c).maintenance)}
                    <span className="block text-ink-3">
                      {m.name}, {t("hours", { count: m.hours })}
                    </span>
                  </td>
                );
              })}
            </tr>
            <tr>
              <th scope="row" className="text-ink">
                {t("totalMonthly")}
              </th>
              {SCENARIOS.map((s) => (
                <td key={s} className="whitespace-nowrap text-right font-semibold text-ink">
                  {money((c) => monthly(page, data, o, s, c).total)}
                </td>
              ))}
            </tr>
          </tbody>
        </ScrollTable>

        {notNeeded.length > 0 && (
          <details className="mt-4">
            <summary className="pv-go cursor-pointer">
              {t("notNeeded")} ({notNeeded.length})
            </summary>
            <ul className="mt-3 grid gap-2">
              {notNeeded.map((l) => (
                <li key={l.component} className="pv-small">
                  <span className="text-ink">{tr(l.component, locale)}</span>: {tr(l.note, locale)}
                </li>
              ))}
            </ul>
          </details>
        )}

        <h3 className="pv-h3 mt-10">{t("setupTitle")}</h3>
        <ScrollTable label={t("setupTitle")} className="mt-3">
          <thead>
            <tr>
              <th scope="col">{t("colComponent")}</th>
              {scenarioCols}
            </tr>
          </thead>
          <tbody>
            {d.setup.map((s) => (
              <tr key={s.item}>
                <th scope="row" className="font-normal">
                  <span className="text-ink">{tr(s.item, locale)}</span>
                  <span className="mt-0.5 block text-ink-3">{tr(s.basis, locale)}</span>
                </th>
                {SCENARIOS.map((sc) => (
                  <td key={sc} className="whitespace-nowrap text-right">
                    {s[sc] === null ? na : money((c) => (c === "idr" ? s[sc]! : s[sc]! / page.fxIdrPerUsd))}
                  </td>
                ))}
              </tr>
            ))}
            <tr>
              <th scope="row" className="text-ink">
                {t("setupTotal")}
              </th>
              {SCENARIOS.map((sc) => (
                <td key={sc} className="whitespace-nowrap text-right font-semibold text-ink">
                  {money((c) => setupCost(page, o, sc, c))}
                </td>
              ))}
            </tr>
          </tbody>
        </ScrollTable>
      </SectionSplit>

      <SectionSplit id="totals" title={sectionTitle.totals} intro={t("totalsNote", { count: warrantyMonths(page) + 1 })}>
        <ScrollTable label={sectionTitle.totals}>
          <thead>
            <tr>
              <th scope="col" />
              {scenarioCols}
            </tr>
          </thead>
          <tbody>
            {HORIZONS.map((n) => (
              <tr key={n}>
                <th scope="row">{t("months", { count: n })}</th>
                {SCENARIOS.map((s) => (
                  <td key={s} className={`whitespace-nowrap text-right ${s === "standard" ? "font-semibold text-ink" : ""}`}>
                    {money((c) => totalFor(page, data, o, s, n, c))}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </ScrollTable>
      </SectionSplit>

      <SectionSplit id="payments" title={sectionTitle.payments}>
        <PaymentTimeline
          weekLabel={(n) => t("weekOf", { n })}
          items={d.payments.map((p) => ({
            name: tr(p.name, locale),
            trigger: tr(p.trigger, locale),
            week: Number(p.week.replace(/^W/, "")),
            share: formatPercent(p.share, locale),
            amount: money((c) => build[c].total * p.share),
          }))}
        />
        <p className="pv-small mt-8">
          {t("rateFrom")}: <Money amounts={each((c) => formatExact(page.rates[c], c, locale))} suffix={t("perHour")} />
        </p>
      </SectionSplit>

      {proof.length > 0 && (
        <SectionSplit id="proof" title={sectionTitle.proof} intro={t("builtBeforeIntro")}>
          <ul className="grid gap-4 sm:grid-cols-2" data-testid="built-before">
            {proof.map((pod) => (
              <li key={pod.slug} className="hq-glow relative rounded-[var(--radius-card)] border border-line bg-surface p-5">
                <h3 className="pv-h3">
                  <Link href={`/labs/${pod.slug}`} className="pv-stretch">
                    {pod.title[locale]}
                  </Link>
                </h3>
                <p className="pv-small mt-2 text-ink-2">{pod.tagline[locale]}</p>
              </li>
            ))}
          </ul>
        </SectionSplit>
      )}

      <SectionSplit id="assumptions" title={sectionTitle.assumptions} intro={t("quoteNote")}>
        <ol className="grid list-decimal gap-2 pl-5">
          {d.assumptions.map((a) => (
            <li key={a} className="pv-body">
              {tr(a, locale)}
            </li>
          ))}
        </ol>
        <p className="mt-8 flex flex-wrap items-center gap-6">
          <Link href="/contact" className="pv-btn pv-btn-primary">
            {t("cta")}
          </Link>
          <Link href="/pricing" className="pv-go">
            {page.title[locale]}
          </Link>
        </p>
      </SectionSplit>
    </div>
  );
}
