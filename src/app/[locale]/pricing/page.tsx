import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { JsonLd } from "@/components/JsonLd";
import { SectionSplit } from "@/components/page/Layout";
import { Meter } from "@/components/pricing/Charts";
import { CurrencySwitch } from "@/components/pricing/CurrencySwitch";
import { CURRENCY_SCOPE_ID, each, Money } from "@/components/pricing/Money";
import { ScrollTable } from "@/components/pricing/ScrollTable";
import {
  buildFrom,
  defaultCurrency,
  formatCompact,
  formatExact,
  getOfferings,
  getPricing,
  getPricingData,
  paymentSplit,
  runningFrom,
  totalHours,
  tr,
} from "@/content/pricing";
import type { Locale } from "@/content/schema";
import { assertLocale } from "@/i18n/locale";
import { Link } from "@/i18n/navigation";
import { pageJsonLd } from "@/lib/jsonld";
import { seoMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/[locale]/pricing">): Promise<Metadata> {
  return seoMetadata(assertLocale((await params).locale), "/pricing");
}

/** Pricing (content/pricing.json + the synced model): the starting rate, the example offerings as cards, the method, in USD or IDR. */
export default async function PricingPage({ params }: PageProps<"/[locale]/pricing">) {
  const locale: Locale = assertLocale((await params).locale);
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "pricing" });
  const page = getPricing();
  const data = getPricingData();
  const offerings = getOfferings();
  const maxHours = Math.max(...offerings.map(totalHours));
  const facts = [
    { label: t("contingency"), value: `${Math.round(page.contingency * 100)}%` },
    { label: t("payments"), value: paymentSplit(page) },
    { label: t("warranty"), value: t("days", { count: page.warrantyDays }) },
  ];
  const card = "hq-glow relative flex flex-col rounded-[var(--radius-card)] border p-6";

  return (
    <div id={CURRENCY_SCOPE_ID} data-currency={defaultCurrency(locale)} className="group/cur">
      <JsonLd data={pageJsonLd(locale, "/pricing")} />
      <header className="pv-wrap pt-10 sm:pt-16 lg:pt-24">
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-8">
          <div className="min-w-0 lg:col-span-7">
            <h1 className="pv-d-l">{page.title[locale]}</h1>
            <p className="pv-lead mt-4 text-ink">{page.kicker[locale]}</p>
            <p className="pv-body mt-4 max-w-[52ch] text-ink-2">{page.lead[locale]}</p>
          </div>
          <aside aria-labelledby="rate-title" className="min-w-0 lg:col-span-5 lg:self-end">
            <div className="rounded-[var(--radius-card)] border border-line-2 bg-surface p-6 sm:p-7">
              <div className="flex items-start justify-between gap-4">
                <h2 id="rate-title" className="pv-meta">
                  {t("rateTitle")}
                </h2>
                <CurrencySwitch target={CURRENCY_SCOPE_ID} initial={defaultCurrency(locale)} label={t("currency")} />
              </div>
              <p className="mt-3 flex flex-wrap items-baseline gap-x-3" data-testid="pricing-rate">
                <span className="pv-num text-[length:var(--text-display)] leading-none text-ink">
                  <Money amounts={each((c) => formatExact(page.rates[c], c, locale))} />
                </span>
                <span className="pv-meta">{t("perHour").trim()}</span>
              </p>
              <dl className="mt-6 grid grid-cols-3 gap-4 border-t border-line pt-4">
                {facts.map((f) => (
                  <div key={f.label} className="min-w-0">
                    <dt className="pv-meta">{f.label}</dt>
                    <dd className="pv-num mt-1 text-lg text-ink">{f.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </aside>
        </div>
      </header>

      <section aria-labelledby="offerings-title" className="pv-wrap pv-sec-s">
        <div className="max-w-[48rem]">
          <h2 id="offerings-title" className="pv-h2">
            {t("offeringsTitle")}
          </h2>
          <p className="pv-body mt-3 text-ink-2">{page.running[locale]}</p>
        </div>
        <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" data-testid="offering-cards">
          {offerings.map((o) => {
            const hours = totalHours(o);
            return (
              <li key={o.id} id={o.id} className={`${card} border-line bg-surface`}>
                <p className="flex flex-wrap items-center justify-between gap-2">
                  <span className="chip">{tr(o.data.tier, locale)}</span>
                  <span className="pv-meta">{t("weeks", { count: o.data.weeks })}</span>
                </p>
                <h3 className="pv-h3 mt-5">
                  <Link href={`/pricing/${o.id}`} className="pv-stretch">
                    {o.title[locale]}
                  </Link>
                </h3>
                <p className="pv-small mt-2 text-ink-2">{o.summary[locale]}</p>
                <div className="mt-auto pt-6">
                  <p className="flex items-baseline justify-between text-sm">
                    <span className="text-ink-2">{t("colEffort")}</span>
                    <span className="pv-num text-ink">{t("hours", { count: Math.round(hours) })}</span>
                  </p>
                  <Meter share={hours / maxHours} className="mt-2" />
                  <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-line pt-4">
                    <div>
                      <dt className="pv-meta">{t("colBuild")}</dt>
                      <dd className="pv-num mt-1 text-2xl text-ink">
                        <Money amounts={each((c) => formatCompact(buildFrom(page, o, c), c, locale))} />
                      </dd>
                    </div>
                    <div>
                      <dt className="pv-meta">{t("colRunning")}</dt>
                      <dd className="pv-num mt-1 text-2xl text-ink">
                        <Money amounts={each((c) => formatCompact(runningFrom(page, o, c, data), c, locale))} suffix={t("perMonthShort")} />
                      </dd>
                    </div>
                  </dl>
                  <p className="pv-small mt-4">
                    <span className="text-ink">{t("bestFor")}</span> {o.bestFor[locale]}
                  </p>
                </div>
              </li>
            );
          })}
          <li className={`${card} justify-between border-dashed border-line-2`} data-testid="custom-scope">
            <div>
              <h3 className="pv-h3">{t("customTitle")}</h3>
              <p className="pv-small mt-2 text-ink-2">{t("customText")}</p>
            </div>
            <Link href="/contact" className="pv-go pv-stretch mt-6">
              {t("cta")}
            </Link>
          </li>
        </ul>
      </section>

      <SectionSplit id="method" title={t("methodTitle")}>
        <ol className="grid gap-x-8 gap-y-10 sm:grid-cols-2">
          {page.method.map((m, i) => (
            <li key={m.title.en}>
              <p aria-hidden="true" className="pv-num text-4xl text-ink-3">
                {String(i + 1).padStart(2, "0")}
              </p>
              <h3 className="pv-h3 mt-3">{m.title[locale]}</h3>
              <p className="pv-body mt-2">{m.text[locale]}</p>
            </li>
          ))}
        </ol>
      </SectionSplit>

      <SectionSplit id="maintenance" title={t("packagesTitle")} intro={t("packagesIntro")}>
        <ScrollTable label={t("packagesTitle")}>
          <thead>
            <tr>
              <th scope="col">{t("colPackage")}</th>
              <th scope="col" className="text-right">
                {t("colPackageHours")}
              </th>
              <th scope="col" className="text-right">
                {t("colPackagePrice")}
              </th>
              <th scope="col">{t("colResponse")}</th>
              <th scope="col">{t("colBestFor")}</th>
            </tr>
          </thead>
          <tbody>
            {data.packages.map((p) => (
              <tr key={p.name}>
                <th scope="row">{p.name}</th>
                <td className="text-right">{p.hours}</td>
                <td className="text-right">
                  <Money amounts={each((c) => formatExact(p.hours * page.rates[c], c, locale))} />
                </td>
                <td>{tr(p.response, locale)}</td>
                <td>{tr(p.bestFor, locale)}</td>
              </tr>
            ))}
          </tbody>
        </ScrollTable>
        <details className="mt-6">
          <summary className="pv-go cursor-pointer">{t("coverageTitle")}</summary>
          <ScrollTable label={t("coverageTitle")} className="mt-4">
            <thead>
              <tr>
                <th scope="col">{t("colService")}</th>
                {data.packages.map((p) => (
                  <th key={p.name} scope="col">
                    {p.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.inclusions.map((row) => (
                <tr key={row.service}>
                  <th scope="row">
                    {tr(row.service, locale)}
                    <span className="mt-1 block font-normal text-ink-3">{tr(row.definition, locale)}</span>
                  </th>
                  <td>{tr(row.basic, locale)}</td>
                  <td>{tr(row.standard, locale)}</td>
                  <td>{tr(row.extended, locale)}</td>
                </tr>
              ))}
            </tbody>
          </ScrollTable>
          <p className="pv-small mt-3">{tr(data.packageNote, locale)}</p>
        </details>
      </SectionSplit>

      <SectionSplit id="excluded" title={t("excludedTitle")} intro={t("quoteNote")}>
        <ul className="grid list-disc gap-2 pl-5">
          {page.excludes.map((e) => (
            <li key={e.en} className="pv-body">
              {e[locale]}
            </li>
          ))}
        </ul>
        <p className="mt-8">
          <Link href="/contact" className="pv-btn pv-btn-primary">
            {t("cta")}
          </Link>
        </p>
      </SectionSplit>
    </div>
  );
}
