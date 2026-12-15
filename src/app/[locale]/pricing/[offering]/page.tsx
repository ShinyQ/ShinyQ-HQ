import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { JsonLd } from "@/components/JsonLd";
import { PageIntro, SectionSplit } from "@/components/page/Layout";
import { CurrencySwitch } from "@/components/pricing/CurrencySwitch";
import { CURRENCY_SCOPE_ID, each, Money } from "@/components/pricing/Money";
import { ScheduleBars } from "@/components/pricing/ScheduleBars";
import { ScrollTable } from "@/components/pricing/ScrollTable";
import { LOCALES } from "@/content/locales";
import {
  buildBreakdown,
  defaultCurrency,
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

const SECTIONS = ["brief", "features", "schedule", "running", "totals", "payments", "assumptions"] as const;

/** One example offering in full: brief, priced features by epic, schedule, running costs by scenario, totals, payments. */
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
    assumptions: t("assumptionsTitle"),
  };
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

      <section aria-label={t("featuresTitle")} className="pv-wrap mt-10">
        <div className="flex justify-end pb-3">
          <CurrencySwitch target={CURRENCY_SCOPE_ID} initial={defaultCurrency(locale)} label={t("currency")} />
        </div>
        <div>
          <dl className="grid grid-cols-2 border-y border-line md:grid-cols-4">
            {keyNumbers.map((k, i) => (
              <div key={k.label} className={`flex flex-col gap-1 py-4 md:pr-6 ${i % 2 ? "border-l border-line pl-4 md:pl-6" : ""} ${i > 1 ? "border-t border-line md:border-t-0" : ""} ${i === 2 ? "md:border-l md:pl-6" : ""}`}>
                <dt className="pv-meta">{k.label}</dt>
                <dd className="pv-num text-2xl">{k.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <nav aria-labelledby="toc-title" className="pv-wrap mt-8">
        <div className="pv-filters overflow-x-auto px-3 py-2">
          <h2 id="toc-title" className="sr-only">
            {t("toc")}
          </h2>
          <ul className="flex gap-1.5 whitespace-nowrap">
            {SECTIONS.map((id) => (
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
        <h3 className="pv-h3">{t("savingsTitle")}</h3>
        <ol className="mt-3 grid gap-3 sm:grid-cols-3">
          {[
            [t("manual"), sv.manualHours],
            [t("withReuse"), sv.withReuse],
            [t("final"), sv.final],
          ].map(([label, h], i) => (
            <li key={String(label)} className={`rounded-xl border p-4 ${i === 2 ? "border-line-2 bg-surface-2" : "border-line"}`}>
              <p className="pv-meta">{label}</p>
              <p className="pv-num mt-1 text-2xl">{t("hours", { count: hrs(Number(h)) })}</p>
            </li>
          ))}
        </ol>
        <p className="pv-small mt-2">{t("saved", { percent: formatPercent(sv.savedShare, locale) })}</p>

        <h3 className="pv-h3 mt-10">{t("prioritiesTitle")}</h3>
        <dl className="mt-3 grid gap-3 sm:grid-cols-3">
          {priorities(page, o, "usd").map((p) => (
            <div key={p.priority} className="rounded-xl border border-line p-4">
              <dt className="pv-meta">{t(p.priority)}</dt>
              <dd className="pv-num mt-1 text-xl">{p.hours ? t("hours", { count: hrs(p.hours) }) : t("none")}</dd>
              {p.cumulativePrice !== null && (
                <dd className="pv-small mt-1">
                  {t("stopsHere")}: {money((c) => priorities(page, o, c).find((x) => x.priority === p.priority)!.cumulativePrice!)}
                </dd>
              )}
            </div>
          ))}
        </dl>

        <ul className="mt-10 border-b border-line">
          {groupTotals(o, "epic").map((epic) => (
            <li key={epic.id} className="border-t border-line">
              <details className="group/row">
                <summary className="grid cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 py-3 sm:grid-cols-[minmax(0,1fr)_7rem_5rem_7rem] sm:items-baseline [&::-webkit-details-marker]:hidden">
                  <span className="pv-row-title">
                    {tr(epic.name, locale)}
                    <span aria-hidden="true" className="ml-2 inline-block text-ink-3 group-open/row:rotate-90">
                      ›
                    </span>
                  </span>
                  <span className="pv-meta hidden sm:block">{t("featureCount", { count: epic.features.length })}</span>
                  <span className="pv-meta text-right sm:text-left">{t("hours", { count: hrs(epic.hours) })}</span>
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
        <ScrollTable label={sectionTitle.running}>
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
        <ScrollTable label={sectionTitle.payments}>
          <thead>
            <tr>
              <th scope="col">{t("colMilestone")}</th>
              <th scope="col">{t("colWeek")}</th>
              <th scope="col" className="text-right">
                {t("colShare")}
              </th>
              <th scope="col" className="text-right">
                {t("colAmount")}
              </th>
            </tr>
          </thead>
          <tbody>
            {d.payments.map((p) => (
              <tr key={p.name}>
                <th scope="row" className="font-normal">
                  <span className="text-ink">{tr(p.name, locale)}</span>
                  <span className="mt-0.5 block text-ink-3">{tr(p.trigger, locale)}</span>
                </th>
                <td>{t("weekOf", { n: p.week.replace(/^W/, "") })}</td>
                <td className="text-right">{formatPercent(p.share, locale)}</td>
                <td className="whitespace-nowrap text-right">{money((c) => build[c].total * p.share)}</td>
              </tr>
            ))}
          </tbody>
        </ScrollTable>
        <p className="pv-small mt-3">
          {t("rateFrom")}: <Money amounts={each((c) => formatExact(page.rates[c], c, locale))} suffix={t("perHour")} />
        </p>
      </SectionSplit>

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
