import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { LOCALES } from "@/content/locales";
import { buildFrom, defaultCurrency, formatCompact, formatExact, getPricing, paymentSplit, runningFrom } from "@/content/pricing";
import { collectStrings, findForbiddenPatterns } from "@/content/safety";
import { titleCase } from "@/content/title-case";
import { hasFirstPerson } from "@/lib/first-person";

const root = process.cwd();
const rawJson = readFileSync(path.join(root, "content", "pricing.json"), "utf8");

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? files(full) : /\.(ts|tsx)$/.test(name) ? [full] : [];
  });
}

/** Example pricing (content/pricing.json, owner decision 2026-12-15): money only as numbers, computed at build time. */
describe("example pricing page", () => {
  const page = getPricing();
  const poc = page.offerings[0];

  it("keeps every title in Title Case and free of the first person", () => {
    const titles = [page.title, ...page.offerings.map((o) => o.title), ...page.method.map((m) => m.title)];
    for (const title of titles) {
      for (const locale of LOCALES) {
        expect(hasFirstPerson(title[locale], locale), title[locale]).toBe(false);
        expect(titleCase(title[locale]), title[locale]).toBe(title[locale]);
      }
    }
  });

  it("stores money only as numbers: no string in the file passes the public-copy lint's money rule", () => {
    const hits = collectStrings(JSON.parse(rawJson)).flatMap(({ path: at, value }) => findForbiddenPatterns(value).map((name) => `${at}: ${name}`));
    expect(hits).toEqual([]);
  });

  it("publishes the owner's starting rates, never the private negotiated or list rates", () => {
    expect(page.rates).toEqual({ usd: 30, idr: 300000 });
    expect(rawJson).not.toMatch(/\b4[05]0000\b/);
  });

  it("computes hours x rate + contingency, and running cost from at-cost items plus maintenance hours", () => {
    expect(buildFrom(page, poc, "usd")).toBeCloseTo(43.27 * 30 * 1.1, 6);
    expect(buildFrom(page, poc, "idr")).toBeCloseTo(43.27 * 300000 * 1.1, 6);
    expect(runningFrom(page, poc, "usd")).toBe(poc.monthly.atCostUsd + poc.monthly.maintenanceHours * 30);
    expect(runningFrom(page, poc, "idr")).toBe(poc.monthly.atCostUsd * page.fxIdrPerUsd + poc.monthly.maintenanceHours * 300000);
  });

  it("formats rounded 'from' amounts: USD the same in both locales, IDR per locale", () => {
    expect(formatCompact(buildFrom(page, poc, "usd"), "usd", "en")).toBe("$1.4K");
    expect(formatCompact(buildFrom(page, poc, "usd"), "usd", "id")).toBe("$1.4K");
    expect(formatCompact(buildFrom(page, poc, "idr"), "idr", "id")).toMatch(/^Rp\s14\sjt$/);
    expect(formatCompact(buildFrom(page, poc, "idr"), "idr", "en")).toMatch(/^IDR\s14M$/);
    expect(formatExact(page.rates.idr, "idr", "id")).toMatch(/^Rp\s300\.000$/);
    expect(formatExact(page.rates.usd, "usd", "en")).toBe("$30");
  });

  it("shows USD first in English and IDR first in Indonesian, with a 30 / 40 / 30 split", () => {
    expect(defaultCurrency("en")).toBe("usd");
    expect(defaultCurrency("id")).toBe("idr");
    expect(paymentSplit(page)).toBe("30 / 40 / 30");
  });

  it("renders prices on /pricing only: no other module imports the pricing data, and Ask's pack never reads it", () => {
    const importers = [...files(path.join(root, "src")), ...files(path.join(root, "functions")), ...files(path.join(root, "scripts"))]
      .filter((file) => /@\/content\/pricing|content\/pricing(\.json)?["']/.test(readFileSync(file, "utf8")))
      .map((file) => path.relative(root, file))
      .filter((file) => file !== path.join("src", "content", "pricing.ts"));
    expect(importers).toEqual([path.join("src", "app", "[locale]", "pricing", "page.tsx")]);
  });
});
