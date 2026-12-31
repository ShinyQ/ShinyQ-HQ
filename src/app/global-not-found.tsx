import Link from "next/link";
import type { Metadata } from "next";
import { DidYouMean } from "@/components/DidYouMean";
import { SiteMark } from "@/components/SiteMark";
import en from "../../messages/en.json";
import id from "../../messages/id.json";
import { fontClassName } from "./fonts";
import "./globals.css";
import styles from "./not-found.module.css";

export const metadata: Metadata = {
  title: `404 · ${en.meta.siteName}`,
  description: en.notFound.body,
  robots: { index: false, follow: true },
};

const card = "hq-glow relative rounded-[var(--radius-card)] border bg-surface p-5 text-left";

/**
 * The 404 (owner decisions 2026-10-25 and 2026-12-31): Rover took a wrong turn and stands in for the zero of the status
 * code. In English with one Indonesian line (the URL may carry no locale), three ways out with the CV first for
 * recruiters, and a "Did you mean" suggestion from the static route index. Works without JavaScript; only the
 * suggestion needs it.
 */
export default function GlobalNotFound() {
  return (
    <html lang="en" className={`${fontClassName} antialiased overflow-x-clip`}>
      <body className="flex min-h-dvh flex-col overflow-x-clip">
        <header className="pv-wrap flex h-[60px] shrink-0 items-center lg:h-[68px]">
          <Link href="/en" className="group/brand flex min-h-11 items-center gap-2.5 font-semibold text-ink">
            <SiteMark size={36} className="-ml-1 shrink-0 transition-colors group-hover/brand:text-cyan group-focus-visible/brand:text-cyan" />
            {en.meta.siteName}
          </Link>
        </header>
        <main className="pv-wrap my-auto w-full py-10 text-center">
          <div aria-hidden="true" className={`pv-num ${styles.code}`}>
            <span>4</span>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className={styles.rover} src="/brand/rover-mark-glyph.svg" alt="" width={120} height={120} />
            <span>4</span>
          </div>
          <h1 className="pv-h2 mt-8">{en.notFound.title}</h1>
          <p className="pv-lead mx-auto mt-3 text-ink-2">{en.notFound.body}</p>
          <p lang="id" className="mt-2 text-sm text-ink-3">
            {id.notFound.title}. {id.notFound.body}
          </p>
          <DidYouMean label={en.notFound.didYouMean} className="mt-5 min-h-6" />
          <nav aria-label={en.notFound.waysBack} className="mx-auto mt-5 grid max-w-3xl gap-3 sm:grid-cols-3 sm:gap-4">
            <div className={`${card} border-cyan/50`}>
              <Link className="pv-row-title pv-stretch block" href="/en/cv" data-testid="not-found-cv">
                {en.notFound.cv}
              </Link>
              <p className="pv-small mt-1 text-ink-2">{en.notFound.cvHint}</p>
            </div>
            <div className={`${card} border-line`}>
              <Link className="pv-row-title pv-stretch block" href="/en/labs" data-testid="not-found-work">
                {en.notFound.work}
              </Link>
              <p className="pv-small mt-1 text-ink-2">{en.notFound.workHint}</p>
            </div>
            <div className={`${card} border-line`}>
              <p className="pv-row-title">{en.notFound.home}</p>
              <p className="pv-small mt-1 flex flex-wrap gap-x-4">
                <Link href="/en" className={styles.home}>
                  English
                </Link>
                <Link href="/id" lang="id" className={styles.home}>
                  Bahasa Indonesia
                </Link>
              </p>
            </div>
          </nav>
        </main>
      </body>
    </html>
  );
}
