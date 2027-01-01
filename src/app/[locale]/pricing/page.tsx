import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { TechLogoRow } from "@/components/Chip";
import { JsonLd } from "@/components/JsonLd";
import { SectionSplit } from "@/components/page/Layout";
import { CurrencySwitch } from "@/components/pricing/CurrencySwitch";
import { CURRENCY_SCOPE_ID, each, Money } from "@/components/pricing/Money";
import { ScrollTable } from "@/components/pricing/ScrollTable";
import { buildFrom, defaultCurrency, formatCompact, formatExact, getOfferings, getPricing, getPricingData, GROUPS, paymentSplit, runningFrom, tr } from "@/content/pricing";
import type { Locale } from "@/content/schema";
import { assertLocale } from "@/i18n/locale";
import { Link } from "@/i18n/navigation";
import { pageJsonLd } from "@/lib/jsonld";
import { seoMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/[locale]/pricing">): Promise<Metadata> {
  return seoMetadata(assertLocale((await params).locale), "/pricing");
}

/** Pricing (content/pricing.json + the synced model): projects with one fixed price each, how it works, care packages. */
export default async function PricingPage({ params }: PageProps<"/[locale]/pricing">) {
  const locale: Locale = assertLocale((await params).locale);
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "pricing" });
  const page = getPricing();
  const data = getPricingData();
  const card = "hq-glow relative flex flex-col rounded-[var(--radius-card)] border p-6";

  return (
    <div id={CURRENCY_SCOPE_ID} data-currency={defaultCurrency(locale)} className="group/cur">
      <JsonLd data={pageJsonLd(locale, "/pricing")} />
      <header className="pv-wrap pt-10 sm:pt-16">
        <h1 className="pv-d-l">{page.title[locale]}</h1>
        <p className="pv-lead mt-4 text-ink">{page.kicker[locale]}</p>
        <p className="pv-body mt-3 max-w-[60ch] text-ink-2">{page.lead[locale]}</p>
        <dl className="mt-6 flex flex-wrap items-baseline gap-x-4 gap-y-1" data-testid="hourly-rate">
          <dt className="pv-meta">{t("rateLabel")}</dt>
          <dd className="pv-num text-3xl text-ink">
            <Money amounts={each((c) => formatExact(page.rates[c], c, locale))} suffix={t("perHour")} />
          </dd>
          <dd className="pv-small basis-full text-ink-2">{t("rateNote")}</dd>
        </dl>
      </header>

      <section aria-labelledby="projects-title" className="pv-wrap mt-10">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 id="projects-title" className="pv-h2">
            {t("projectsTitle")}
          </h2>
          <CurrencySwitch target={CURRENCY_SCOPE_ID} initial={defaultCurrency(locale)} label={t("currency")} />
        </div>
        <div data-testid="offering-cards">
          {GROUPS.map((group) => (
            <section key={group} id={`${group}-projects`} aria-labelledby={`${group}-projects-title`} className="mt-8">
              <h3 id={`${group}-projects-title`} className="pv-num text-2xl text-ink">
                {t(`group.${group}.title`)}
              </h3>
              <p className="pv-small mt-1 text-ink-2">{t(`group.${group}.text`)}</p>
              <ul className={`mt-4 grid gap-4 sm:grid-cols-2 ${group === "web" ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>
                {getOfferings().filter((o) => o.group === group).map((o) => (
                  <li key={o.id} id={o.id} className={`${card} border-line bg-surface`}>
                    <h4 className="pv-h3">
                      <Link href={`/pricing/${o.id}`} className="pv-stretch">
                        {o.title[locale]}
                      </Link>
                    </h4>
                    <p className="mt-4 flex flex-wrap items-baseline justify-between gap-x-3">
                      <span className="pv-num text-4xl text-ink">
                        <Money amounts={each((c) => formatCompact(buildFrom(page, o, c), c, locale))} />
                      </span>
                      <span className="pv-meta">{t("weeks", { count: o.data.weeks })}</span>
                    </p>
                    <p className="pv-small mt-1 text-ink-2">
                      <Money amounts={each((c) => t("thenMonthly", { amount: formatCompact(runningFrom(page, o, c, data), c, locale) }))} />
                    </p>
                    <p className="pv-small mt-4 text-ink-2">{o.summary[locale]}</p>
                    <p className="pv-small mt-3">
                      <span className="text-ink">{t("bestFor")}</span> {o.bestFor[locale]}
                    </p>
                    <div className="mt-auto pt-5">
                      <TechLogoRow items={o.stack} max={7} />
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <div className={`${card} mt-4 border-dashed border-line-2 sm:flex-row sm:items-center sm:justify-between sm:gap-8`} data-testid="custom-scope">
          <div>
            <h3 className="pv-h3">{t("customTitle")}</h3>
            <p className="pv-small mt-2 text-ink-2">{t("customText")}</p>
          </div>
          <Link href="/contact" className="pv-go pv-stretch mt-5 shrink-0 sm:mt-0">
            {t("cta")}
          </Link>
        </div>
      </section>

      <SectionSplit id="how" title={t("howTitle")}>
        <ol className="grid gap-8 sm:grid-cols-3">
          {page.steps.map((s, i) => (
            <li key={s.title.en}>
              <p aria-hidden="true" className="pv-num text-3xl text-ink-3">
                {i + 1}
              </p>
              <h3 className="pv-h3 mt-2">{s.title[locale]}</h3>
              <p className="pv-body mt-2">{s.text[locale]}</p>
            </li>
          ))}
        </ol>
        <p className="pv-body mt-8 text-ink">{t("paymentsLine", { count: page.payments.length, split: paymentSplit(page) })}</p>
      </SectionSplit>

      <SectionSplit id="maintenance" title={t("packagesTitle")} intro={t("packagesIntro", { days: page.warrantyDays })}>
        <ScrollTable label={t("packagesTitle")}>
          <thead>
            <tr>
              <th scope="col">{t("colPackage")}</th>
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
                <td className="whitespace-nowrap text-right">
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
                  <td>{tr(row.light ?? "N/A", locale)}</td>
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

      <SectionSplit id="excluded" title={t("excludedTitle")}>
        <ul className="grid list-disc gap-2 pl-5">
          {page.excludes.map((e) => (
            <li key={e.en} className="pv-body">
              {e[locale]}
            </li>
          ))}
        </ul>
        <p className="pv-small mt-6">{t("termRates")}</p>
        <p className="mt-8">
          <Link href="/contact" className="pv-btn pv-btn-primary">
            {t("cta")}
          </Link>
        </p>
      </SectionSplit>
    </div>
  );
}
