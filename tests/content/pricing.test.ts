import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { LOCALES } from "@/content/locales";
import {
  addOnPrice,
  buildFrom,
  defaultCurrency,
  featureGroups,
  formatCompact,
  formatExact,
  getOfferings,
  getPricing,
  getPricingData,
  getPricingTech,
  lowestBuild,
  monthly,
  offeringsForPod,
  paymentSplit,
  resolveScope,
  runningFrom,
  scheduleView,
  setupCost,
  setupModel,
  totalHours,
  tr,
  WEEKLY_HOURS,
  type Offering,
} from "@/content/pricing";
import { offeringTexts, PRIVATE_RATES } from "@/content/pricing-data";
import { collectStrings, findForbiddenPatterns } from "@/content/safety";
import { getContent } from "@/content/load";
import { getTechLogo, isTextOnlyTech } from "@/content/tech";
import { titleCase } from "@/content/title-case";
import { hasFirstPerson } from "@/lib/first-person";
import { computeSetup, defaultChoice, SIZES, vectorsFor, withHost } from "@/lib/pricing-setup";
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

/** Pricing (owner decisions 2026-12-15, 2026-12-16, 2026-12-31 and 2027-01-02): money only as numbers, computed at build time at the public rates. */
describe("pricing pages", () => {
  const page = getPricing();
  const data = getPricingData();
  const offerings = getOfferings();
  const chatbot = offerings.find((o) => o.id === "document-qa-chatbot")!;
  /** The model without the public scope, to reconcile with the workbook. */
  const model = (slug: string) => ({ data: data.offerings.find((o) => o.slug === slug)! }) as Offering;

  it("keeps every title in Title Case and free of the first person", () => {
    const titles = [page.title, ...page.offerings.map((o) => o.title), ...page.steps.map((m) => m.title), ...page.offerings.flatMap((o) => o.scope.addOns.map((a) => a.title))];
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
    const strings = [...["pricing.json", "pricing-tech.json", "pricing-web.json"].flatMap((f) => collectStrings(JSON.parse(read("content", f))).map((s) => s.value)), ...offeringTexts(data), ...Object.values(translations)];
    const hits = strings.flatMap((s) => findForbiddenPatterns(s).map((name) => `${name}: ${s}`));
    expect(hits).toEqual([]);
    expect(safetyProblems(data)).toEqual([]);
  });

  it("publishes the owner's public rates, never the private negotiated or list rates", () => {
    expect(page.rates).toEqual({ usd: 30, idr: 250000 });
    for (const file of [read("content", "pricing.json"), read("content", "pricing-web.json"), read("content", "generated", "pricing-offerings.json"), read("content", "pricing-id.json")]) {
      for (const rate of PRIVATE_RATES) expect(file).not.toMatch(new RegExp(`(?<![\\d.])${rate}(?![\\d.])`));
    }
  });

  it("translates every shown model string, and keeps no translation the model no longer uses", () => {
    const shown = new Set(offeringTexts(data, { translatable: true }));
    expect([...shown].filter((t) => !(t in translations))).toEqual([]);
    expect(Object.keys(translations).filter((t) => !shown.has(t))).toEqual([]);
    expect(tr(chatbot.data.phases[1].name, "id")).toBeTruthy();
  });

  it("offers production projects only: no shown text says PoC, MVP or proof of concept", () => {
    const copy = collectStrings({ ...page, $comment: undefined }).map((s) => s.value);
    const model = offerings.flatMap((o) => [...o.data.features.flatMap((f) => [f.name, f.deliverable]), ...o.data.infra.map((i) => i.component)]);
    const ui = LOCALES.flatMap((l) => collectStrings(JSON.parse(read("messages", `${l}.json`)).pricing).map((s) => s.value));
    const shown = [...copy, ...model, ...ui, ...offeringTexts(data, { translatable: true }), ...Object.values(translations)];
    expect(shown.filter((s) => !/^[A-Z]+-\d+$/.test(s) && /\b(PoCs?|MVPs?|proof of concept)\b/i.test(s))).toEqual([]);
  });

  it("reconciles with the workbook when fed its own rate and full scope: build price, monthly costs and setup", () => {
    const at400 = { ...page, rates: { usd: 30, idr: 400000 } };
    const full = model("document-qa-chatbot");
    expect(buildFrom(at400, full, "idr")).toBeCloseTo(19038800, 0);
    const lean = monthly(at400, data, full, "lean", "idr");
    expect(lean.infra).toBeCloseTo(355833.33, 1);
    expect(lean.ai).toBeCloseTo(75000, 1);
    expect(lean.maintenance).toBe(1600000);
    expect(setupCost(at400, full, "standard", "idr")).toBeCloseTo(315313.5, 0);
  });

  it("prices the public scope: fixed kickoff and UAT hours, extras apart", () => {
    const hours = Object.fromEntries(offerings.map((o) => [o.id, Math.round(totalHours(o) * 10) / 10]));
    expect(hours).toEqual({ "document-qa-chatbot": 54.3, "enterprise-knowledge-assistant": 146.5, "multi-agent-workflow": 99.9, "document-processing": 94.7, "voice-agent": 106.9, "one-page-website": 15.9, "company-website": 31, "event-ticketing-website": 37.8, "online-store": 41.7, "internal-approval-app": 41 });
    expect(offerings.map((o) => formatCompact(buildFrom(page, o, "idr"), "idr", "en").replace(/\s/g, " "))).toEqual(["IDR 4.4M", "IDR 8.5M", "IDR 10M", "IDR 11M", "IDR 11M", "IDR 15M", "IDR 40M", "IDR 27M", "IDR 26M", "IDR 29M"]);
    expect(offerings.map((o) => formatCompact(buildFrom(page, o, "usd"), "usd", "en"))).toEqual(["$530", "$1K", "$1.2K", "$1.4K", "$1.4K", "$1.8K", "$4.8K", "$3.3K", "$3.1K", "$3.5K"]);
    expect(lowestBuild("usd")).toBeCloseTo(buildFrom(page, offerings.find((o) => o.id === "one-page-website")!, "usd"), 6);
    expect(formatCompact(buildFrom(page, chatbot, "idr"), "idr", "id")).toMatch(/^Rp\s15\sjt$/);
    expect(formatExact(page.rates.idr, "idr", "id")).toMatch(/^Rp\s250\.000$/);
    expect(defaultCurrency("en")).toBe("usd");
    expect(defaultCurrency("id")).toBe("idr");
    expect(paymentSplit(page)).toBe("30 / 40 / 30");
  });

  it("keeps an extra out of the build and its monthly line out of the running cost, and prices it like the build", () => {
    for (const o of offerings) {
      for (const a of o.addOns) {
        expect(o.data.features.some((f) => f.id === a.id), a.id).toBe(false);
        const withExtra = { ...o, data: { ...o.data, features: [...o.data.features, data.offerings.flatMap((x) => x.features).find((f) => f.id === a.id)!] } };
        expect(buildFrom(page, withExtra, "idr") - buildFrom(page, o, "idr")).toBeCloseTo(addOnPrice(page, o, a, "idr"), 4);
      }
    }
    const enterprise = offerings.find((o) => o.id === "enterprise-knowledge-assistant")!;
    const ranking = enterprise.addOns.find((a) => a.id === "ER-16")!;
    expect(ranking.monthlyIdr).toBeGreaterThan(0);
    expect(monthly(page, data, model(enterprise.id), "standard", "idr").total - monthly(page, data, enterprise, "standard", "idr").total).toBeCloseTo(ranking.monthlyIdr, 4);
  });

  it("makes the chatbot a production project: login, monitoring, staging, go-live and UAT", () => {
    const ids = chatbot.data.features.map((f) => f.id);
    expect(ids).toEqual(expect.arrayContaining(["ER-22", "ER-26", "ER-29", "ER-30", "ER-32"]));
    expect(ids).not.toContain("POC-15");
    expect(featureGroups(chatbot).flatMap((g) => g.features)).toHaveLength(ids.length);
  });

  it("refuses a scope that names something the model does not have", () => {
    const copy = page.offerings.find((o) => o.id === chatbot.id)!;
    const scope = (patch: object) => () => resolveScope({ ...copy, scope: { ...copy.scope, ...patch } }, data);
    expect(scope({ drop: ["POC-99"] })).toThrow(/POC-99/);
    expect(scope({ hours: { "POC-99": 1 } })).toThrow(/POC-99/);
    expect(scope({ paymentWeeks: ["W1"] })).toThrow(/paymentWeeks/);
    expect(scope({ borrow: [{ from: "voice-agent", id: "VA-01", epic: "Nowhere" }] })).toThrow(/Nowhere/);
  });

  it("fits every phase and payment inside the delivery weeks", () => {
    for (const o of offerings) {
      const view = scheduleView(o);
      expect(view.phases.every((p) => p.finish > p.start && p.finish <= view.days), o.id).toBe(true);
      for (const p of o.data.payments) expect(Number(p.week.slice(1)), o.id).toBeLessThanOrEqual(view.weeks);
    }
    expect(offerings.map((o) => o.data.weeks)).toEqual([1, 2, 2, 2, 2, 3, 5, 4, 4, 4]);
  });

  it("never promises more than one engineer's weekly hours", () => {
    for (const o of offerings) expect(totalHours(o) / o.data.weeks, o.id).toBeLessThanOrEqual(WEEKLY_HOURS);
  });

  describe("web projects without AI", () => {
    const web = offerings.filter((o) => o.group === "web");

    it("lists them first, each under 12 million IDR and one under 8 million, away from the workbook sync", () => {
      expect(web.map((o) => o.id)).toEqual(["one-page-website", "company-website", "event-ticketing-website", "online-store", "internal-approval-app"]);
      expect(offerings.slice(0, web.length)).toEqual(web);
      expect(buildFrom(page, web[0], "idr")).toBeLessThan(8_000_000);
      const synced = (JSON.parse(read("content", "generated", "pricing-offerings.json")) as { offerings: { slug: string }[] }).offerings.map((o) => o.slug);
      for (const o of web) {
        expect(buildFrom(page, o, "idr"), o.id).toBeLessThan(12_000_000);
        expect(synced).not.toContain(o.id);
      }
      expect(synced).toEqual(offerings.filter((o) => o.group === "ai").map((o) => o.id));
    });

    it("never mentions AI: no model choice, no AI cost line, no AI subscription, no AI tool in the copy", () => {
      for (const o of web) {
        expect(setupModel(page, data, o).models).toEqual([]);
        expect(defaultChoice(setupModel(page, data, o)).model).toBeNull();
        expect(monthly(page, data, o, "production", "idr").ai).toBe(0);
        const shown = [...collectStrings({ ...o, data: undefined, proof: undefined }).map((s) => s.value), ...o.data.features.flatMap((f) => [f.name, f.deliverable]), ...o.data.infra.map((i) => i.component), ...o.data.setup.map((s) => s.item)];
        expect(shown.filter((s) => /\b(AI|LLM|Claude|OpenAI)\b/.test(s)), o.id).toEqual([]);
      }
      for (const l of LOCALES) {
        const ui = JSON.parse(read("messages", `${l}.json`)).pricing as Record<string, string>;
        for (const key of ["largerNoteWeb", "largerNoteStatic", "firstYearNoteWeb", "setupCustomizeHintExtras"]) expect(ui[key], key).not.toMatch(/\bAI\b/);
      }
    });

    it("keeps the Light care package to these projects, with coverage for every service", () => {
      expect(data.packages[0]).toMatchObject({ name: "Light", hours: 2 });
      expect(data.inclusions.every((i) => i.light)).toBe(true);
      for (const o of offerings) expect(Object.values(o.data.maintenance).includes("Light"), o.id).toBe(o.group === "web");
    });
  });

  it("redirects the retired offering URLs to pages that exist", () => {
    const rules = read("public", "_redirects").split("\n").filter((l) => l.includes("/pricing/") && !l.startsWith("#")).map((l) => l.split(" "));
    expect(rules).toHaveLength(4);
    for (const [from, to, status] of rules) {
      expect(status).toBe("301");
      expect(offerings.some((o) => to.endsWith(`/pricing/${o.id}`)), to).toBe(true);
      expect(offerings.some((o) => from.endsWith(`/pricing/${o.id}`)), from).toBe(false);
    }
  });

  it("names only existing Labs pods as proof, and finds the offerings of a pod", () => {
    const pods = new Set(getContent().floors.labs.pods.map((p) => p.slug));
    for (const o of offerings) for (const slug of o.proof) expect(pods.has(slug), `${o.id}: ${slug}`).toBe(true);
    expect(offeringsForPod("voice-ai-contact-center").map((o) => o.id)).toEqual(["voice-agent"]);
    expect(offeringsForPod("no-such-pod")).toEqual([]);
  });

  describe("setup picker", () => {
    const tech = getPricingTech();
    const models = offerings.map((o) => ({ o, m: setupModel(page, data, o) }));

    it("reproduces the owner's model on a VPS: medium is its Standard column, large its Production column", () => {
      for (const { o, m } of models) {
        for (const [size, scenario] of [["medium", "standard"], ["large", "production"]] as const) {
          const ours = computeSetup(m, { ...defaultChoice(m), size });
          for (const c of ["usd", "idr"] as const) expect(ours[c].monthly / monthly(page, data, o, scenario, c).total, `${o.id} ${size} ${c}`).toBeCloseTo(1, 4);
        }
      }
    });

    it("shows its first choice as the pages' monthly figure and the plain build price", () => {
      for (const { o, m } of models) {
        const r = computeSetup(m, defaultChoice(m));
        expect(defaultChoice(m)).toMatchObject({ host: "vps", size: "small", extras: [] });
        expect(runningFrom(page, o, "idr")).toBe(r.idr.monthly);
        expect(r.idr.build).toBeCloseTo(buildFrom(page, o, "idr"), 6);
      }
    });

    it("gives a sensible total for every combination: larger never costs less, the first year adds up", () => {
      for (const { o, m } of models) {
        for (const h of m.hosts) {
          const vectors = m.vectors.length ? vectorsFor(m, h.id).map((v) => v.id) : [null];
          for (const vector of vectors) {
            for (const model of m.models.length ? m.models.map((x) => x.id) : [null]) {
              const at = SIZES.map((size) => computeSetup(m, { host: h.id, size, vector, model, extras: m.extras.map((e) => e.id) }));
              const name = `${o.id} ${h.id} ${vector} ${model}`;
              for (const c of ["usd", "idr"] as const) {
                expect(at[0][c].monthly, name).toBeGreaterThan(0);
                expect(at[1][c].monthly, name).toBeGreaterThanOrEqual(at[0][c].monthly);
                expect(at[2][c].monthly, name).toBeGreaterThan(at[1][c].monthly);
                SIZES.forEach((size, i) => expect(at[i][c].firstYear, name).toBeCloseTo(at[i][c].build + m.setup[c] + 12 * at[i][c].monthly - m.maintenance[size][c], 4));
              }
            }
          }
        }
      }
    });

    it("adds an extra's own build and monthly price", () => {
      for (const { m } of models) {
        const base = computeSetup(m, defaultChoice(m));
        for (const e of m.extras) {
          const r = computeSetup(m, { ...defaultChoice(m), extras: [e.id] });
          expect(r.idr.build - base.idr.build).toBeCloseTo(e.build.idr, 4);
          expect(r.idr.monthly - base.idr.monthly).toBeCloseTo(e.idr, 4);
        }
      }
    });

    it("drops a search database the new host cannot run, and offers none where the project has no search", () => {
      const m = models.find((x) => x.o.id === chatbot.id)!.m;
      const azure = { ...withHost(m, defaultChoice(m), "azure"), vector: "azure-ai-search" };
      expect(withHost(m, azure, "aws").vector).toBe("qdrant");
      expect(withHost(m, { ...azure, vector: "pgvector" }, "aws").vector).toBe("pgvector");
      expect(models.filter((x) => x.m.vectors.length > 0).map((x) => x.o.id)).toEqual(["document-qa-chatbot", "enterprise-knowledge-assistant"]);
      expect(() => computeSetup(m, { ...azure, host: "nowhere" })).toThrow(/nowhere/);
    });

    it("lists no paid option without an official source, and no logo name that does not resolve", () => {
      for (const x of [...tech.hosts.filter((h) => h.hourlyUsd), ...tech.vectors.filter((v) => !v.onServer), ...tech.models]) expect(x.sources.length, x.id).toBeGreaterThan(0);
      for (const v of tech.vectors.filter((x) => x.onServer)) expect(v.monthlyUsd).toEqual({ small: 0, medium: 0, large: 0 });
      for (const x of [...tech.hosts, ...tech.vectors, ...tech.models]) if (x.logo) expect(getTechLogo(x.logo), x.logo).toBeTruthy();
      const stack = [...new Set(offerings.flatMap((o) => o.stack))];
      expect(stack.filter((name) => !getTechLogo(name) && !isTextOnlyTech(name))).toEqual([]);
    });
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
      // Teasers that show the lowest project price (owner decision 2026-12-31) and the Labs "Similar scope" link:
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
      .filter((file) => /@\/content\/pricing|content\/pricing(-data|-id|-tech|-web)?(\.json)?["']|generated\/pricing-offerings/.test(readFileSync(file, "utf8")))
      .map((file) => path.relative(root, file).split(path.sep).join("/"));
    expect(importers.filter((f) => !allowed.has(f) && !f.startsWith("src/components/pricing/"))).toEqual([]);
    expect(importers.some((f) => f.startsWith("functions/") || f.startsWith("src/ask/"))).toBe(false);
  });
});
