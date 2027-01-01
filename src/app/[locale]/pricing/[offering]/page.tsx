import type { Metadata } from "next";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ChipList } from "@/components/Chip";
import { JsonLd } from "@/components/JsonLd";
import { CrumbLink, SectionSplit } from "@/components/page/Layout";
import { PaymentTimeline } from "@/components/pricing/Charts";
import { CurrencySwitch } from "@/components/pricing/CurrencySwitch";
import { CURRENCY_SCOPE_ID, each, Money } from "@/components/pricing/Money";
import { ScheduleBars } from "@/components/pricing/ScheduleBars";
import { ScrollTable } from "@/components/pricing/ScrollTable";
import { SetupPicker, type Totals } from "@/components/pricing/SetupPicker";
import { getPod } from "@/content/load";
import { LOCALES } from "@/content/locales";
import {
  addOnPrice,
  atCost,
  buildFrom,
  defaultCurrency,
  featureGroups,
  formatCompact,
  formatExact,
  formatPercent,
  formatTable,
  getOffering,
  getOfferings,
  getPricing,
  getPricingData,
  getPricingTech,
  maintenanceHours,
  monthly,
  runningFrom,
  scheduleView,
  setupCost,
  setupModel,
  SHOWN_SCENARIOS,
  tr,
  type Currency,
} from "@/content/pricing";
import type { Locale, LocalizedText } from "@/content/schema";
import { getTechLogo } from "@/content/tech";
import { assertLocale } from "@/i18n/locale";
import { Link } from "@/i18n/navigation";
import { pageJsonLd } from "@/lib/jsonld";
import { computeSetup, defaultChoice } from "@/lib/pricing-setup";
import { seoMetadata } from "@/lib/seo";

export const dynamicParams = false;

export function generateStaticParams() {
  return LOCALES.flatMap((locale) => getOfferings().map((o) => ({ locale, offering: o.id })));
}

export async function generateMetadata({ params }: PageProps<"/[locale]/pricing/[offering]">): Promise<Metadata> {
  const { locale, offering } = await params;
  return getOffering(offering) ? seoMetadata(assertLocale(locale), `/pricing/${offering}`) : {};
}

function Points({ id, title, items, locale }: { id: string; title: string; items: LocalizedText[]; locale: Locale }) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="pv-h3">
        {title}
      </h2>
      <ul className="mt-4 grid list-disc gap-2 pl-5">
        {items.map((item) => (
          <li key={item.en} className="pv-body">
            {item[locale]}
          </li>
        ))}
      </ul>
    </section>
  );
}

const USAGE_KEYS = { queries: "usageQueries", "workflow runs": "usageRuns", documents: "usageDocuments", "call minutes": "usageMinutes", visits: "usageVisits", orders: "usageOrders", requests: "usageRequests" } as const;

/** One closed fold of the full breakdown. Folds never contain another fold. */
function Fold({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <details id={id} className="group/fold border-t border-line">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 [&::-webkit-details-marker]:hidden">
        <h3 className="pv-row-title">{title}</h3>
        <span aria-hidden="true" className="text-ink-3 group-open/fold:rotate-90">
          ›
        </span>
      </summary>
      <div className="pt-2 pb-8">{children}</div>
    </details>
  );
}

/** One project: the price, time and monthly cost first, then what it contains; the full breakdown stays in closed folds. */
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
  const web = o.group === "web";
  const shown: readonly (typeof SHOWN_SCENARIOS)[number][] = o.staticSite ? ["standard"] : SHOWN_SCENARIOS;
  const money = (fn: (c: Currency) => number, format = formatTable, suffix?: string) => <Money amounts={each((c) => format(fn(c), c, locale))} suffix={suffix} />;
  const proof = o.proof.map((s) => getPod(s)).filter((pod) => pod !== undefined);
  const lines = d.infra.filter((l) => shown.some((s) => l[s] !== null));
  const categories = [...new Set(lines.map((l) => l.category))];
  const setup = d.setup.filter((l) => shown.some((s) => l[s] !== null));
  const terms = [
    ...(["termTax", "termFeedback", "termRates"] as const).map((k) => t(k)),
    t("termWarranty", { days: page.warrantyDays }),
  ];
  const tech = getPricingTech();
  const model = setupModel(page, data, o);
  const start = computeSetup(model, defaultChoice(model));
  const total = (key: keyof Totals) => each((c) => formatCompact(start[c][key], c, locale));
  const initial: Totals = { build: total("build"), monthly: total("monthly"), firstYear: total("firstYear") };
  const option = (x: { id: string; label: string; text: LocalizedText; logo: string | null }) => ({ id: x.id, label: x.label, text: x.text[locale], logo: x.logo ? (getTechLogo(x.logo)?.src ?? null) : null });
  const { unit, volumes } = d.usage;
  const volume = (count: number) => t(USAGE_KEYS[unit], { count });
  const sizes = {
    small: { label: t("sizeSmall"), text: volume(volumes.lean) },
    medium: { label: t("sizeMedium"), text: volume(volumes.standard) },
    large: { label: t("sizeLarge"), text: `${volume(volumes.production)}. ${t("sizeLargeNote")}` },
  };
  const checked = new Intl.DateTimeFormat(locale === "id" ? "id-ID" : "en-GB", { dateStyle: "long", timeZone: "UTC" }).format(new Date(tech.hosts[1].checked));
  const scenarioHead = (
    <thead>
      <tr>
        <th scope="col">{t("colComponent")}</th>
        {shown.map((s) => (
          <th key={s} scope="col" className="text-right">
            {t(o.staticSite ? "everyMonth" : s === "standard" ? "typical" : "larger")}
          </th>
        ))}
      </tr>
    </thead>
  );
  const totalRow = (label: string, amount: (s: (typeof SHOWN_SCENARIOS)[number], c: Currency) => number) => (
    <tr>
      <th scope="row" className="text-ink">
        {label}
      </th>
      {shown.map((s) => (
        <td key={s} className="whitespace-nowrap text-right font-semibold text-ink">
          {money((c) => amount(s, c))}
        </td>
      ))}
    </tr>
  );

  return (
    <div id={CURRENCY_SCOPE_ID} data-currency={defaultCurrency(locale)} className="group/cur">
      <JsonLd data={pageJsonLd(locale, `/pricing/${o.id}`)} />
      <header className="pv-wrap pt-6 sm:pt-10">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <CrumbLink crumb={{ href: "/pricing", label: t("back") }} />
          <CurrencySwitch target={CURRENCY_SCOPE_ID} initial={defaultCurrency(locale)} label={t("currency")} />
        </div>
        <h1 className="pv-h2 mt-4">{o.title[locale]}</h1>
        <p className="pv-body mt-3 max-w-[60ch] text-ink-2">{o.summary[locale]}</p>
        <dl className="mt-6 grid gap-x-8 gap-y-5 border-y border-line py-6 sm:grid-cols-3" data-testid="price-summary">
          <div>
            <dt className="pv-meta">{t("build")}</dt>
            <dd className="pv-num mt-1 text-4xl text-ink sm:text-5xl" data-testid="build-price">
              {money((c) => buildFrom(page, o, c), formatCompact)}
            </dd>
            <dd className="pv-small mt-1">
              {t("buildOnce")}
              {setup.length > 0 && (
                <>
                  {", "}
                  <Money amounts={each((c) => t("setupPlus", { amount: formatCompact(setupCost(page, o, "standard", c), c, locale) }))} />
                </>
              )}
            </dd>
          </div>
          <div>
            <dt className="pv-meta">{t("ready")}</dt>
            <dd className="pv-num mt-1 text-4xl text-ink sm:text-5xl">{t("weeks", { count: d.weeks })}</dd>
          </div>
          <div>
            <dt className="pv-meta">{t("monthly")}</dt>
            <dd className="pv-num mt-1 text-4xl text-ink sm:text-5xl">{money((c) => runningFrom(page, o, c, data), formatCompact)}</dd>
            <dd className="pv-small mt-1">{t(o.staticSite ? "monthlyNoteStatic" : "monthlyNote")}</dd>
          </div>
        </dl>
        <p className="mt-6">
          <Link href="/contact" className="pv-btn pv-btn-primary">
            {t("ctaProject")}
          </Link>
        </p>
      </header>

      <div className="pv-wrap mt-12 grid gap-10 lg:grid-cols-2 lg:gap-12">
        <Points id="includes-title" title={t("includesTitle")} items={o.includes} locale={locale} />
        <div className="grid content-start gap-10">
          <Points id="excluded-title" title={t("excludedTitle")} items={o.notIncluded} locale={locale} />
          <Points id="provides-title" title={t("providesTitle")} items={o.clientProvides} locale={locale} />
        </div>
      </div>

      {!o.staticSite && (
        <SectionSplit id="setup" title={t("setupTitle")} intro={t("setupIntro")} className="pv-sec-s">
          <SetupPicker
            model={model}
            locale={locale}
            hosts={tech.hosts.map(option)}
            sizes={sizes}
            vectors={model.vectors.length > 0 ? tech.vectors.map(option) : []}
            models={web ? [] : tech.models.map(option)}
            extras={o.addOns.map((a) => ({
              id: a.id,
              label: a.title[locale],
              text: a.text[locale],
              price: each((c) => formatCompact(addOnPrice(page, o, a, c), c, locale)),
              monthly: a.monthlyIdr > 0 ? each((c) => formatCompact(atCost(page, a.monthlyIdr, c), c, locale)) : null,
            }))}
            labels={{
              host: t("setupHost"),
              size: t("setupSize"),
              customize: t("setupCustomize"),
              customizeHint: t(web ? "setupCustomizeHintExtras" : model.vectors.length > 0 ? "setupCustomizeHint" : "setupCustomizeHintNoSearch"),
              vector: t("setupVector"),
              model: t("setupModel"),
              extras: t("extrasTitle"),
              build: t("build"),
              monthly: t("setupMonthly"),
              firstYear: t("firstYear"),
              firstYearNote: t(web ? "firstYearNoteWeb" : "firstYearNote", { days: page.warrantyDays, date: checked }),
              result: t("setupResult"),
              perMonth: t("perMonthShort"),
            }}
            initial={initial}
          />
        </SectionSplit>
      )}

      <SectionSplit id="timeline" title={t("timelineTitle")} className="pv-sec-s">
        <ScheduleBars view={scheduleView(o)} labels={{ phase: t("phaseCol"), week: (n) => t("weekShort", { n }), range: (a, b) => (a === b ? t("weekOf", { n: a }) : `${t("weekOf", { n: a })} - ${b}`) }} tr={(s) => tr(s, locale)} />
        <h3 className="pv-h3 mt-10 mb-5">{t("payments")}</h3>
        <PaymentTimeline
          weekLabel={(n) => t("weekOf", { n })}
          items={d.payments.map((p) => ({
            name: tr(p.name, locale),
            trigger: tr(p.trigger, locale),
            week: Number(p.week.replace(/^W/, "")),
            share: formatPercent(p.share, locale),
            amount: money((c) => buildFrom(page, o, c) * p.share),
          }))}
        />
      </SectionSplit>

      {proof.length > 0 && (
        <SectionSplit id="proof" title={t("builtBeforeTitle")} intro={t("builtBeforeIntro")} className="pv-sec-s">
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

      <SectionSplit id="breakdown" title={t("breakdownTitle")} intro={t("breakdownIntro")} className="pv-sec-s">
        <div className="border-b border-line">
          <Fold id="features" title={t("featuresTitle")}>
            <dl className="grid gap-6 sm:grid-cols-2">
              {featureGroups(o).map((g) => (
                <div key={g.id}>
                  <dt className="pv-meta">{tr(g.name, locale)}</dt>
                  {g.features.map((f) => (
                    <dd key={f.id} className="mt-2 text-sm">
                      <span className="text-ink">{tr(f.name, locale)}</span>
                      <span className="block text-ink-2">{tr(f.deliverable, locale)}</span>
                    </dd>
                  ))}
                </div>
              ))}
            </dl>
          </Fold>
          <Fold id="technical" title={t("technicalTitle")}>
            <h4 className="pv-meta">{t("stackTitle")}</h4>
            <div className="mt-3" data-testid="stack">
              <ChipList items={o.stack} label={t("stackTitle")} logos />
            </div>
            <h4 className="pv-meta mt-6">{t("architecture")}</h4>
            <p className="pv-body mt-2">{o.architecture?.[locale] ?? tr(d.brief.architecture, locale)}</p>
          </Fold>
          <Fold id="costs" title={t("costsTitle")}>
            <p className="pv-body">{t(o.staticSite ? "largerNoteStatic" : web ? "largerNoteWeb" : "largerNote")}</p>
            <ScrollTable label={t("costsTitle")} className="mt-6">
              {scenarioHead}
              {categories.map((cat) => (
                <tbody key={cat}>
                  <tr>
                    <th colSpan={shown.length + 1} scope="colgroup" className="pv-meta pt-4">
                      {tr(cat, locale)}
                    </th>
                  </tr>
                  {lines
                    .filter((l) => l.category === cat)
                    .map((l) => (
                      <tr key={l.component}>
                        <th scope="row" className="font-normal">
                          <span className="text-ink">{tr(l.component, locale)}</span>
                          <span className="block text-ink-3">{l.provider}</span>
                        </th>
                        {shown.map((s) => (
                          <td key={s} className="whitespace-nowrap text-right">
                            {l[s] === null ? <span className="text-ink-3">{t("included")}</span> : money((c) => atCost(page, l[s]!, c))}
                          </td>
                        ))}
                      </tr>
                    ))}
                </tbody>
              ))}
              <tbody>
                <tr>
                  <th scope="row">{t("maintenance")}</th>
                  {shown.map((s) => (
                    <td key={s} className="whitespace-nowrap text-right">
                      {money((c) => monthly(page, data, o, s, c).maintenance)}
                      <span className="block text-ink-3">{t("maintenanceHours", { name: maintenanceHours(data, o, s).name })}</span>
                    </td>
                  ))}
                </tr>
                {totalRow(t("totalMonthly"), (s, c) => monthly(page, data, o, s, c).total)}
              </tbody>
            </ScrollTable>
            {setup.length > 0 && (
              <ScrollTable label={t("setupTotal")} className="mt-8">
                {scenarioHead}
                <tbody>
                  {setup.map((l) => (
                    <tr key={l.item}>
                      <th scope="row" className="font-normal text-ink">
                        {tr(l.item, locale)}
                      </th>
                      {shown.map((s) => (
                        <td key={s} className="whitespace-nowrap text-right">
                          {l[s] === null ? <span className="text-ink-3">{t("na")}</span> : money((c) => atCost(page, l[s]!, c))}
                        </td>
                      ))}
                    </tr>
                  ))}
                  {totalRow(t("setupTotal"), (s, c) => setupCost(page, o, s, c))}
                </tbody>
              </ScrollTable>
            )}
          </Fold>
          <Fold id="terms" title={t("termsTitle")}>
            <h4 className="pv-meta">{t("acceptance")}</h4>
            <p className="pv-body mt-2">{o.acceptance?.[locale] ?? tr(d.brief.acceptance, locale)}</p>
            <ul className="mt-6 grid list-disc gap-2 pl-5">
              {terms.map((term) => (
                <li key={term} className="pv-body">
                  {term}
                </li>
              ))}
              <li className="pv-body">
                <Money amounts={each((c) => t("termChanges", { rate: formatExact(page.rates[c], c, locale) }))} />
              </li>
            </ul>
          </Fold>
        </div>
        <p className="mt-8 flex flex-wrap items-center gap-6">
          <Link href="/contact" className="pv-btn pv-btn-primary">
            {t("ctaProject")}
          </Link>
          <Link href="/pricing" className="pv-go">
            {page.title[locale]}
          </Link>
        </p>
      </SectionSplit>
    </div>
  );
}
