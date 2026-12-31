import { getTranslations } from "next-intl/server";
import type { Locale } from "@/content/schema";
import { HudLaunchers } from "@/hud/HudLaunchers";
import { FLOOR_ACCENT } from "@/lib/accent";
import { HeaderAutoHide } from "./HeaderAutoHide";
import { LocaleSwitch } from "./LocaleSwitch";
import { NavLink } from "./NavLink";
import { QuietLink } from "./QuietLink";
import { SiteMark } from "./SiteMark";

/** Primary sections, in reading order; each one is a floor of the tower (its floor code rides before the label). */
export const PRIMARY_NAV = [
  { href: "/labs", key: "work", floor: "L3" },
  { href: "/journey", key: "journey", floor: "L2" },
  { href: "/library", key: "writing", floor: "L4" },
  { href: "/contact", key: "about", floor: "RF" },
] as const;

/** Pages that are not floors (owner decision 2026-12-16): after the floors, behind a hairline, without a floor code. */
export const SECONDARY_NAV = [{ href: "/pricing", key: "pricing", accent: "cyan" }] as const;

export async function SiteHeader({ locale }: { locale: Locale }) {
  const t = await getTranslations({ locale, namespace: "nav" });
  const tm = await getTranslations({ locale, namespace: "meta" });
  return (
    <header className="pv-header no-print sticky top-0 z-30 border-b border-line bg-void/75 backdrop-blur-[18px] backdrop-saturate-[1.4]">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-cyan focus:px-3 focus:py-2 focus:text-void"
      >
        {t("skip")}
      </a>
      <HeaderAutoHide />
      <div className="pv-wrap flex h-[60px] items-center gap-2 lg:h-[68px] lg:gap-6">
        <QuietLink href="/" className="group/brand mr-auto flex min-h-11 min-w-0 items-center gap-2.5">
          <SiteMark size={36} className="-ml-1 shrink-0 text-ink transition-colors group-hover/brand:text-cyan group-focus-visible/brand:text-cyan" />
          <span className="min-w-0 font-semibold text-ink">{tm("siteName")}</span>
          <span className="sr-only">: {t("backToHq")}</span>
        </QuietLink>
        <nav aria-label={t("label")} className="hidden lg:block">
          <ul className="flex gap-1">
            {PRIMARY_NAV.map((item) => (
              <li key={item.key}>
                <NavLink href={item.href} accent={FLOOR_ACCENT[item.floor]}>
                  <span aria-hidden="true" className="text-xs text-ink-3 tabular-nums">
                    {item.floor}
                  </span>
                  {t(item.key)}
                </NavLink>
              </li>
            ))}
            {SECONDARY_NAV.map((item) => (
              <li key={item.key} className="ml-2 flex items-center border-l border-line pl-2">
                <NavLink href={item.href} accent={item.accent}>
                  {t(item.key)}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex shrink-0 items-center gap-1.5">
          <HudLaunchers buttonClassName="pv-tool" />
          <LocaleSwitch label={t("language")} />
        </div>
      </div>
      <nav aria-label={t("mobile")} className="border-t border-line lg:hidden">
        <ul className="pv-wrap grid grid-cols-5">
          {PRIMARY_NAV.map((item) => (
            <li key={item.key}>
              <NavLink href={item.href} accent={FLOOR_ACCENT[item.floor]} variant="tab">
                {t(item.key)}
              </NavLink>
            </li>
          ))}
          {SECONDARY_NAV.map((item) => (
            <li key={item.key}>
              <NavLink href={item.href} accent={item.accent} variant="tab">
                {t(item.key)}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
