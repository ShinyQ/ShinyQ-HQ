import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { JsonLd } from "@/components/JsonLd";
import { PageIntro, SectionSplit } from "@/components/page/Layout";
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

/** Example pricing (content/pricing.json + the synced model): how the owner prices, then five example offerings, in USD or IDR. */
export default async function PricingPage({ params }: PageProps<"/[locale]/pricing">) {
  const locale: Locale = assertLocale((await params).locale);
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "pricing" });
  const page = getPricing();
  const data = getPricingData();
  const offerings = getOfferings();
  const facts = [
    { label: t("rateFrom"), value: <Money amounts={each((c) => formatExact(page.rates[c], c, locale))} suffix={t("perHour")} /> },
    { label: t("contingency"), value: `${Math.round(page.contingency * 100)}%` },
    { label: t("payments"), value: paymentSplit(page) },
    { label: t("warranty"), value: t("days", { count: page.warrantyDays }) },
  ];
  const cols = "grid grid-cols-2 gap-x-6 gap-y-1 sm:grid-cols-[minmax(0,1fr)_5rem_5rem_7rem_9rem] sm:items-baseline sm:gap-x-4";

  return (
    <div id={CURRENCY_SCOPE_ID} data-currency={defaultCurrency(locale)} className="group/cur">
      <JsonLd data={pageJsonLd(locale, "/pricing")} />
      <PageIntro title={page.title[locale]} lead={page.lead[locale]} />

      <section aria-labelledby="offerings-title" className="pv-wrap pv-sec">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 id="offerings-title" className="pv-h2">
            {t("offeringsTitle")}
          </h2>
          <CurrencySwitch target={CURRENCY_SCOPE_ID} initial={defaultCurrency(locale)} label={t("currency")} />
        </div>

        <dl className="mt-6 grid grid-cols-2 border-y border-line md:grid-cols-4">
          {facts.map((f, i) => (
            <div key={f.label} className={`flex flex-col gap-1 py-4 md:pr-6 ${i % 2 ? "border-l border-line pl-4 md:pl-6" : ""} ${i > 1 ? "border-t border-line md:border-t-0" : ""} ${i === 2 ? "md:border-l md:pl-6" : ""}`}>
              <dt className="pv-meta">{f.label}</dt>
              <dd className="pv-num text-2xl">{f.value}</dd>
            </div>
          ))}
        </dl>

        <div className={`${cols} pv-meta mt-8 hidden pb-2 sm:grid`} aria-hidden="true">
          <span>{t("colOffering")}</span>
          <span>{t("colEffort")}</span>
          <span>{t("colWeeks")}</span>
          <span>{t("colBuild")}</span>
          <span>{t("colRunning")}</span>
        </div>
        <ul className="border-b border-line">
          {offerings.map((o) => (
            <li key={o.id} id={o.id} className="border-t border-line">
              <details className="group/row">
                <summary className={`${cols} cursor-pointer list-none py-4 [&::-webkit-details-marker]:hidden`}>
                  <span className="pv-row-title col-span-2 sm:col-span-1">
                    {o.title[locale]}
                    <span aria-hidden="true" className="ml-2 inline-block text-ink-3 group-open/row:rotate-90">
                      ›
                    </span>
                  </span>
                  <span>
                    <span className="pv-meta sm:sr-only">{t("colEffort")} </span>
                    {t("hours", { count: Math.round(totalHours(o)) })}
                  </span>
                  <span>
                    <span className="pv-meta sm:sr-only">{t("colWeeks")} </span>
                    {t("weeks", { count: o.data.weeks })}
                  </span>
                  <span className="font-semibold text-ink">
                    <span className="pv-meta font-normal sm:sr-only">{t("colBuild")} </span>
                    <Money amounts={each((c) => formatCompact(buildFrom(page, o, c), c, locale))} />
                  </span>
                  <span>
                    <span className="pv-meta sm:sr-only">{t("colRunning")} </span>
                    <Money amounts={each((c) => formatCompact(runningFrom(page, o, c, data), c, locale))} suffix={t("perMonth")} />
                  </span>
                </summary>
                <div className="grid gap-2 pb-5 sm:max-w-[48rem]">
                  <p className="pv-body">{o.summary[locale]}</p>
                  <p className="pv-body text-ink-2">
                    <span className="text-ink">{t("bestFor")}</span> {o.bestFor[locale]}
                  </p>
                  <p className="mt-1">
                    <Link href={`/pricing/${o.id}`} className="pv-go">
                      {t("fullBreakdown")}
                    </Link>
                  </p>
                </div>
              </details>
            </li>
          ))}
        </ul>
        <p className="pv-small mt-4 max-w-[48rem]">{page.running[locale]}</p>
      </section>

      <SectionSplit id="method" title={t("methodTitle")}>
        <ul className="grid gap-8 sm:grid-cols-2">
          {page.method.map((m) => (
            <li key={m.title.en}>
              <h3 className="pv-h3">{m.title[locale]}</h3>
              <p className="pv-body mt-2">{m.text[locale]}</p>
            </li>
          ))}
        </ul>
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
