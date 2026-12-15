import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { JsonLd } from "@/components/JsonLd";
import { PageIntro, SectionSplit } from "@/components/page/Layout";
import { CurrencySwitch } from "@/components/pricing/CurrencySwitch";
import { buildFrom, CURRENCIES, defaultCurrency, formatCompact, formatExact, getPricing, paymentSplit, runningFrom, type Currency } from "@/content/pricing";
import type { Locale } from "@/content/schema";
import { assertLocale } from "@/i18n/locale";
import { Link } from "@/i18n/navigation";
import { pageJsonLd } from "@/lib/jsonld";
import { seoMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/[locale]/pricing">): Promise<Metadata> {
  return seoMetadata(assertLocale((await params).locale), "/pricing");
}

const SECTION_ID = "pricing";

/** One amount per currency; the section's `data-currency` shows one of them (see `CurrencySwitch`). */
function Money({ amounts, suffix }: { amounts: Record<Currency, string>; suffix?: string }) {
  return (
    <>
      {CURRENCIES.map((c) => (
        <span key={c} data-cur={c} className={c === "usd" ? "group-data-[currency=idr]/cur:hidden" : "hidden group-data-[currency=idr]/cur:inline"}>
          {amounts[c]}
          {suffix}
        </span>
      ))}
    </>
  );
}

const each = (fn: (c: Currency) => string) => Object.fromEntries(CURRENCIES.map((c) => [c, fn(c)])) as Record<Currency, string>;

/** Example pricing (content/pricing.json): how the owner prices, then five example offerings, in USD or IDR. */
export default async function PricingPage({ params }: PageProps<"/[locale]/pricing">) {
  const locale: Locale = assertLocale((await params).locale);
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "pricing" });
  const page = getPricing();
  const facts = [
    { label: t("rateFrom"), value: <Money amounts={each((c) => formatExact(page.rates[c], c, locale))} suffix={t("perHour")} /> },
    { label: t("contingency"), value: `${Math.round(page.contingency * 100)}%` },
    { label: t("payments"), value: paymentSplit(page) },
    { label: t("warranty"), value: t("days", { count: page.warrantyDays }) },
  ];
  const cols = "grid grid-cols-2 gap-x-6 gap-y-1 sm:grid-cols-[minmax(0,1fr)_5rem_5rem_7rem_9rem] sm:items-baseline sm:gap-x-4";

  return (
    <>
      <JsonLd data={pageJsonLd(locale, "/pricing")} />
      <PageIntro title={page.title[locale]} lead={page.lead[locale]} />

      <section id={SECTION_ID} aria-labelledby="offerings-title" data-currency={defaultCurrency(locale)} className="group/cur pv-wrap pv-sec">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 id="offerings-title" className="pv-h2">
            {t("offeringsTitle")}
          </h2>
          <CurrencySwitch target={SECTION_ID} initial={defaultCurrency(locale)} label={t("currency")} />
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
          {page.offerings.map((o) => (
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
                    {t("hours", { count: Math.round(o.hours) })}
                  </span>
                  <span>
                    <span className="pv-meta sm:sr-only">{t("colWeeks")} </span>
                    {t("weeks", { count: o.weeks })}
                  </span>
                  <span className="font-semibold text-ink">
                    <span className="pv-meta font-normal sm:sr-only">{t("colBuild")} </span>
                    <Money amounts={each((c) => formatCompact(buildFrom(page, o, c), c, locale))} />
                  </span>
                  <span>
                    <span className="pv-meta sm:sr-only">{t("colRunning")} </span>
                    <Money amounts={each((c) => formatCompact(runningFrom(page, o, c), c, locale))} suffix={t("perMonth")} />
                  </span>
                </summary>
                <div className="grid gap-2 pb-5 sm:max-w-[48rem]">
                  <p className="pv-body">{o.summary[locale]}</p>
                  <p className="pv-body text-ink-2">
                    <span className="text-ink">{t("bestFor")}</span> {o.bestFor[locale]}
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
    </>
  );
}
