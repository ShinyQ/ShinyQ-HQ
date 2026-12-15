import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { LOCALES } from "@/content/locales";
import {
  buildFrom,
  defaultCurrency,
  estimatorMatrix,
  formatCompact,
  formatExact,
  getOfferings,
  getPricing,
  getPricingData,
  HORIZONS,
  monthly,
  offeringsForPod,
  paymentSplit,
  priorities,
  runningFrom,
  roundEstimate,
  savings,
  SCENARIOS,
  scheduleView,
  setupCost,
  totalFor,
  totalHours,
  tr,
} from "@/content/pricing";
import { offeringTexts, PRIVATE_RATES } from "@/content/pricing-data";
import { collectStrings, findForbiddenPatterns } from "@/content/safety";
import { getContent } from "@/content/load";
import { titleCase } from "@/content/title-case";
import { hasFirstPerson } from "@/lib/first-person";
import { safetyProblems, scrub } from "../../scripts/pricing-sync";

const root = process.cwd();
const read = (...p: string[]) => readFileSync(path.join(root, ...p), "utf8");
const translations = JSON.parse(read("content", "pricing-id.json")) as Record<string, string>;

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? files(full) : /\.(ts|tsx)$/.test(name) ? [full] : [];
  });
}

/** Pricing (owner decisions 2026-12-15 and 2026-12-16): money only as numbers, computed at build time at the public rates. */
describe("pricing pages", () => {
  const page = getPricing();
  const data = getPricingData();
  const offerings = getOfferings();
  const poc = offerings[0];

  it("keeps every title in Title Case and free of the first person", () => {
    const titles = [page.title, ...page.offerings.map((o) => o.title), ...page.method.map((m) => m.title)];
    for (const title of titles) {
      for (const locale of LOCALES) {
        expect(hasFirstPerson(title[locale], locale), title[locale]).toBe(false);
        expect(titleCase(title[locale]), title[locale]).toBe(title[locale]);
      }
    }
    for (const locale of LOCALES) expect(hasFirstPerson(page.kicker[locale], locale)).toBe(false);
  });

  it("joins every page offering with its synced model data", () => {
    expect(offerings.map((o) => o.id)).toEqual(data.offerings.map((o) => o.slug));
  });

  it("stores money only as numbers: no string of the copy, the model data or the translations passes the money lint", () => {
    const strings = [...collectStrings(JSON.parse(read("content", "pricing.json"))).map((s) => s.value), ...offeringTexts(data), ...Object.values(translations)];
    const hits = strings.flatMap((s) => findForbiddenPatterns(s).map((name) => `${name}: ${s}`));
    expect(hits).toEqual([]);
    expect(safetyProblems(data)).toEqual([]);
  });

  it("publishes the owner's starting rates, never the private negotiated or list rates", () => {
    expect(page.rates).toEqual({ usd: 30, idr: 300000 });
    for (const file of [read("content", "pricing.json"), read("content", "generated", "pricing-offerings.json"), read("content", "pricing-id.json")]) {
      for (const rate of PRIVATE_RATES) expect(file).not.toMatch(new RegExp(`(?<![\\d.])${rate}(?![\\d.])`));
    }
  });

  it("translates every shown model string, and keeps no translation the model no longer uses", () => {
    const shown = new Set(offeringTexts(data, { translatable: true }));
    expect([...shown].filter((t) => !(t in translations))).toEqual([]);
    expect(Object.keys(translations).filter((t) => !shown.has(t))).toEqual([]);
    expect(tr(poc.data.brief.problem, "id")).not.toBe(poc.data.brief.problem);
  });

  it("reconciles with the workbook when fed its own rate: build price, monthly costs and multi-month totals", () => {
    const at400 = { ...page, rates: { usd: 30, idr: 400000 } };
    expect(buildFrom(at400, poc, "idr")).toBeCloseTo(19038800, 0);
    const lean = monthly(at400, data, poc, "lean", "idr");
    expect(lean.infra).toBeCloseTo(355833.33, 1);
    expect(lean.ai).toBeCloseTo(75000, 1);
    expect(lean.maintenance).toBe(1600000);
    expect(setupCost(at400, poc, "standard", "idr")).toBeCloseTo(315313.5, 0);
    expect(totalFor(at400, data, poc, "standard", 3, "idr")).toBeCloseTo(24712279.7, 0);
    expect(totalFor(at400, data, poc, "production", 12, "idr")).toBeCloseTo(82265734.63, 0);
    const voice = offerings.find((o) => o.id === "voice-agent")!;
    expect(totalFor(at400, data, voice, "standard", 3, "idr")).toBeCloseTo(82798056.99, 0);
  });

  it("prices at the public rates and formats rounded 'from' amounts per currency and locale", () => {
    expect(totalHours(poc)).toBeCloseTo(43.27, 6);
    expect(buildFrom(page, poc, "usd")).toBeCloseTo(43.27 * 30 * 1.1, 6);
    expect(formatCompact(buildFrom(page, poc, "usd"), "usd", "en")).toBe("$1.4K");
    expect(formatCompact(buildFrom(page, poc, "idr"), "idr", "id")).toMatch(/^Rp\s14\sjt$/);
    expect(formatCompact(buildFrom(page, poc, "idr"), "idr", "en")).toMatch(/^IDR\s14M$/);
    expect(formatExact(page.rates.idr, "idr", "id")).toMatch(/^Rp\s300\.000$/);
    expect(runningFrom(page, poc, "idr", data)).toBeCloseTo(430833.33 + 4 * 300000, 1);
    expect(defaultCurrency("en")).toBe("usd");
    expect(defaultCurrency("id")).toBe("idr");
    expect(paymentSplit(page)).toBe("30 / 40 / 30");
  });

  it("derives savings, the MoSCoW split and the schedule from the model", () => {
    const s = savings(poc);
    expect(s.manualHours).toBe(70);
    expect(s.final).toBeCloseTo(43.27, 6);
    const p = priorities(page, poc, "usd");
    expect(p.map((x) => x.priority)).toEqual(["Must", "Should", "Could"]);
    expect(p[1].cumulativePrice).toBeCloseTo(buildFrom(page, poc, "usd"), 6);
    expect(p[2].cumulativePrice).toBeNull();
    const view = scheduleView(poc);
    expect(view.weeks).toBe(3);
    expect(view.phases.every((ph) => ph.finish > ph.start)).toBe(true);
    expect(view.milestones.at(-1)!.week).toBe(3);
  });

  it("names only existing Labs pods as proof, and finds the offerings of a pod", () => {
    const pods = new Set(getContent().floors.labs.pods.map((p) => p.slug));
    for (const o of offerings) for (const slug of o.proof) expect(pods.has(slug), `${o.id}: ${slug}`).toBe(true);
    expect(offeringsForPod("voice-ai-contact-center").map((o) => o.id)).toEqual(["voice-agent"]);
    expect(offeringsForPod("no-such-pod")).toEqual([]);
  });

  it("precomputes every estimator combination, matching the totals table at full scope", () => {
    for (const o of offerings) {
      const m = estimatorMatrix(page, data, o, "en");
      expect(m.scopes[0]).toBe("Must");
      const full = m.scopes.at(-1);
      expect(Object.keys(m.cells)).toHaveLength(m.scopes.length * SCENARIOS.length * HORIZONS.length);
      for (const scenario of SCENARIOS) {
        for (const months of HORIZONS) {
          for (const c of ["usd", "idr"] as const) {
            const cell = m.cells[`${full}|${scenario}|${months}`][c];
            expect(cell.total).toBe(formatExact(roundEstimate(totalFor(page, data, o, scenario, months, c)), c, "en"));
            expect(cell.shares.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9);
          }
        }
      }
    }
    expect(roundEstimate(7412.4)).toBe(7410);
    expect(roundEstimate(136_480_000)).toBe(136_000_000);
    expect(estimatorMatrix(page, data, poc, "id").cells["Must|lean|3"].idr.total).toMatch(/^Rp\s?[\d.]+$/);
  });

  it("scrubs unit prices and workbook references from model text", () => {
    expect(scrub("PostgreSQL container on a Biznet elastic volume (Rp1.500/GB). Prod: managed")).toBe("PostgreSQL container on a Biznet elastic volume. Prod: managed");
    expect(scrub("Billed at the Rate Card hourly rate.")).toBe("Billed at the hourly rate.");
    expect(scrub("Driven by query volume; see usage drivers.")).toBe("Driven by query volume.");
  });

  it("renders prices on the pricing pages only: no other module reads the data, and Ask's pack never does", () => {
    const allowed = new Set([
      "src/app/[locale]/pricing/page.tsx",
      "src/app/[locale]/pricing/[offering]/page.tsx",
      // Teasers that show the starting rate (owner decision 2026-12-16) and the Labs "Similar scope" link:
      "src/app/[locale]/contact/page.tsx",
      "src/app/[locale]/quick/page.tsx",
      "src/app/[locale]/labs/[slug]/page.tsx",
      "src/content/pricing.ts",
      "src/content/pricing-data.ts",
      // Titles and summaries only, for the sitemap, search metadata, breadcrumbs and the 404 index:
      "src/lib/routes.ts",
      "src/lib/seo.ts",
      "src/lib/jsonld.ts",
      "src/lib/route-index.ts",
      "scripts/pricing-sync.ts",
    ]);
    const importers = [...files(path.join(root, "src")), ...files(path.join(root, "functions")), ...files(path.join(root, "scripts"))]
      .filter((file) => /@\/content\/pricing|content\/pricing(-data|-id)?(\.json)?["']|generated\/pricing-offerings/.test(readFileSync(file, "utf8")))
      .map((file) => path.relative(root, file).split(path.sep).join("/"));
    expect(importers.filter((f) => !allowed.has(f) && !f.startsWith("src/components/pricing/"))).toEqual([]);
    expect(importers.some((f) => f.startsWith("functions/") || f.startsWith("src/ask/"))).toBe(false);
  });
});
