/**
 * bun run pricing:sync <workbook.xlsx>
 *
 * Reads the owner's private financial model and writes the public parts of it to
 * content/generated/pricing-offerings.json for the example pricing pages (owner decision 2026-12-15).
 *
 * - Reads only the five project sheets, Project Catalog, Maintenance Packages, Technical Assumptions section 1 and the
 *   volumes and token counts of the usage drivers.
 *   Never the Rate Card, the instructions, the quote calculator or any source / status column.
 * - Keeps hours, weeks, schedule, scenarios and at-cost infrastructure figures (IDR). Drops every amount the workbook
 *   derives from the private hourly rate: the site recomputes prices from hours at its public rates.
 * - Strips parenthetical unit prices from text and fails on anything the public-copy lint, a company prefix or the
 *   private rates would catch. Then lists English strings that content/pricing-id.json does not translate yet.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { readXlsx, type Sheet } from "./xlsx-read";
import { findForbiddenPatterns } from "../src/content/safety";
import { offeringTexts, PricingOfferingsSchema, PRIVATE_RATES, type PricingOfferings } from "../src/content/pricing-data";

export const OUT_FILE = path.join("content", "generated", "pricing-offerings.json");
export const ID_FILE = path.join("content", "pricing-id.json");

/** Workbook sheet name -> public slug (the route segment). */
export const SHEETS: Record<string, string> = {
  "AI RAG Chatbot PoC": "document-qa-chatbot",
  "Enterprise RAG MVP": "enterprise-knowledge-assistant",
  "Multi-Agent AI Workflow": "multi-agent-workflow",
  "AI Document Processing": "document-processing",
  "AI Voice Agent": "voice-agent",
};

const value = (ws: Sheet, row: number, col: number) => ws.get(row, col);

const COL = (letter: string) => letter.split("").reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0);

/** Workbook wording that only makes sense inside the workbook, rewritten for the public page. */
const PUBLIC_REWRITES: [RegExp, string][] = [
  [/\s*\(section [A-G] toggle = Yes\)/g, ""],
  [/^All prices in IDR\.\s*/, ""],
  [/\s*where marked on the Infrastructure Cost Model/g, ""],
  [/;\s*see Infrastructure Cost Model usage drivers\./g, "."],
  [/;\s*see usage drivers\./g, "."],
  [/;\s*usage drivers are editable on the Infrastructure Cost Model sheet\./g, "; usage is estimated from expected volumes."],
  [/\s*\(see Infrastructure Cost Model\)/g, ""],
  [/the Rate Card (maximum freelance hours)/g, "the $1"],
  [/at the Rate Card hourly rate/g, "at the hourly rate"],
  [/\bRate Card months x/g, "Planned months x"],
  // Only production projects are offered (owner decision 2026-12-31): the shown text never says PoC or MVP.
  [/^PoCs and low-change systems$/, "Systems that rarely change"],
  [/^MVPs in active use$/, "Systems in daily use"],
  [/^Signed-off PoC requirement brief$/, "Signed-off requirement brief"],
  [/^PoC environment live$/, "Production environment live"],
  [/^Responsive PoC UI$/, "Responsive chat interface"],
];

/** Removes unit prices such as "(Rp1.500/GB)" and workbook-internal references from a workbook sentence. */
export function scrub(text: string): string {
  const rewritten = PUBLIC_REWRITES.reduce((t, [pattern, to]) => t.replace(pattern, to), text);
  return rewritten
    .replace(/\s*\((?:[^()]*?)(?:Rp|IDR|US\$|\$)\s?\d[^()]*\)/gi, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function text(ws: Sheet, row: number, col: string): string {
  const v = value(ws, row, COL(col));
  return v === null ? "" : scrub(String(v).trim());
}

function num(ws: Sheet, row: number, col: string): number | null {
  const v = value(ws, row, COL(col));
  return typeof v === "number" ? Math.round(v * 1e6) / 1e6 : null;
}

function need(n: number | null, where: string): number {
  if (n === null) throw new Error(`Expected a number at ${where}`);
  return n;
}

/** First row at or after `from` whose cell in `col` satisfies `test`. */
function findRow(ws: Sheet, col: string, test: (s: string) => boolean, from = 1): number {
  for (let r = from; r <= ws.rowCount; r++) {
    const v = value(ws, r, COL(col));
    if (typeof v === "string" && test(v.trim())) return r;
  }
  throw new Error(`${ws.name}: no row in column ${col} after ${from} matches`);
}

const starts = (prefix: string) => (s: string) => s.startsWith(prefix);
const is = (label: string) => (s: string) => s === label;

/** Rows after a header row until `stop` says the block ended. */
function rowsAfter(ws: Sheet, header: number, stop: (r: number) => boolean): number[] {
  const rows: number[] = [];
  for (let r = header + 1; r <= ws.rowCount && !stop(r); r++) rows.push(r);
  return rows;
}

const scenarioCell = (ws: Sheet, row: number, col: string): number | null => {
  const v = value(ws, row, COL(col));
  return typeof v === "number" ? Math.round(v * 100) / 100 : null;
};

function readOffering(ws: Sheet, slug: string, stack: Record<string, string>) {
  const label = (col: string, l: string, from = 1) => findRow(ws, col, is(l), from);
  const brief = {
    problem: text(ws, label("B", "Business problem"), "D"),
    solution: text(ws, label("B", "Proposed solution"), "D"),
    users: text(ws, label("B", "Target users"), "D"),
    architecture: text(ws, label("B", "Technical architecture"), "D"),
    scope: text(ws, label("B", "Scope boundaries"), "D"),
    assumptions: text(ws, label("B", "Assumptions"), "D"),
    deliverables: text(ws, label("B", "Deliverables"), "D"),
    acceptance: text(ws, label("B", "Acceptance criteria"), "D"),
  };

  // B. Feature breakdown
  const fHead = findRow(ws, "A", is("ID"), findRow(ws, "A", starts("B. Feature breakdown")));
  const features = rowsAfter(ws, fHead, (r) => !/^[A-Z]+-\d+$/.test(String(value(ws, r, 1) ?? ""))).map((r) => ({
    id: text(ws, r, "A"),
    epic: text(ws, r, "B"),
    name: text(ws, r, "C"),
    implementation: text(ws, r, "D"),
    deliverable: text(ws, r, "E"),
    priority: text(ws, r, "F") as "Must" | "Should" | "Could",
    hours: need(num(ws, r, "G"), `${ws.name} G${r}`),
    phase: text(ws, r, "K"),
    baselineHours: need(num(ws, r, "L"), `${ws.name} L${r}`),
    aiEligible: text(ws, r, "M") === "Yes",
    reuse: text(ws, r, "N"),
    dependsOn: text(ws, r, "J") === "None" ? [] : text(ws, r, "J").split(/,\s*/).filter(Boolean),
  }));

  const costRow = (l: string) => findRow(ws, "C", is(l), fHead);
  const savings = {
    manualHours: need(num(ws, costRow("Manual baseline hours (from scratch)"), "G"), "manual"),
    reuseSavedHours: need(num(ws, costRow("Hours saved by reuse accelerators"), "G"), "reuse"),
    aiSavedHours: need(num(ws, costRow("Hours saved by AI assistance"), "G"), "ai"),
    aiAssisted: text(ws, costRow("AI-assisted delivery (client provides AI subscription)"), "G") === "Yes",
  };
  const contingencyRow = costRow("Contingency percentage");
  const contingency = need(num(ws, contingencyRow, "G"), "contingency");

  // C. Epics and phases
  const eHead = findRow(ws, "B", is("Epic"), findRow(ws, "A", starts("C. Work breakdown")));
  const epics = rowsAfter(ws, eHead, (r) => text(ws, r, "B") === "TOTAL").map((r) => ({ id: text(ws, r, "A"), name: text(ws, r, "B") }));
  const pHead = findRow(ws, "B", is("Development phase"), eHead);
  const phases = rowsAfter(ws, pHead, (r) => text(ws, r, "B") === "TOTAL").map((r) => ({ id: text(ws, r, "A"), name: text(ws, r, "B") }));

  // D. Schedule
  const dStart = findRow(ws, "A", starts("D. Detailed timeline"));
  const sHead = findRow(ws, "A", is("ID"), dStart);
  const schedule = rowsAfter(ws, sHead, (r) => !/^[A-Z]+-\d+$/.test(String(value(ws, r, 1) ?? ""))).map((r) => ({
    id: text(ws, r, "A"),
    allocation: need(num(ws, r, "F"), `F${r}`),
    start: need(num(ws, r, "K"), `K${r}`),
    duration: need(num(ws, r, "L"), `L${r}`),
    finish: need(num(ws, r, "M"), `M${r}`),
  }));
  const mHead = findRow(ws, "C", is("Milestone"), sHead);
  const milestones = rowsAfter(ws, mHead, (r) => !text(ws, r, "C") || text(ws, r, "C") === "Schedule summary").map((r) => ({
    name: text(ws, r, "C"),
    anchor: text(ws, r, "H"),
    finish: need(num(ws, r, "M"), `M${r}`),
  }));
  const calendarDays = need(num(ws, findRow(ws, "C", is("Calendar duration (schedule days)"), mHead), "G"), "days");
  const weeks = need(num(ws, findRow(ws, "C", is("Calendar duration (weeks, quoted)"), mHead), "G"), "weeks");

  // E. Infrastructure
  const iHead = findRow(ws, "A", is("Type"), findRow(ws, "A", starts("E. Infrastructure")));
  const infraEnd = findRow(ws, "C", starts("Monthly infrastructure (excl. AI APIs)"), iHead);
  const infra = rowsAfter(ws, iHead, (r) => r >= infraEnd)
    .filter((r) => text(ws, r, "C"))
    .map((r) => ({
      type: text(ws, r, "A"),
      category: text(ws, r, "B"),
      component: text(ws, r, "C"),
      note: text(ws, r, "D"),
      provider: text(ws, r, "E"),
      configuration: text(ws, r, "F"),
      purpose: text(ws, r, "K"),
      lean: scenarioCell(ws, r, "G"),
      standard: scenarioCell(ws, r, "H"),
      production: scenarioCell(ws, r, "I"),
    }));
  const setupHead = findRow(ws, "C", is("Item"), findRow(ws, "C", starts("Initial infrastructure setup"), iHead));
  const setupEnd = findRow(ws, "C", is("Total initial setup"), setupHead);
  const setup = rowsAfter(ws, setupHead, (r) => r >= setupEnd).map((r) => ({
    item: text(ws, r, "C"),
    basis: text(ws, r, "D"),
    lean: scenarioCell(ws, r, "G"),
    standard: scenarioCell(ws, r, "H"),
    production: scenarioCell(ws, r, "I"),
  }));

  // F. Maintenance package per scenario and payment milestones
  const fStart = findRow(ws, "A", starts("F. Total project cost"));
  const mp = findRow(ws, "C", is("Maintenance package"), fStart);
  const maintenance = { lean: text(ws, mp, "G"), standard: text(ws, mp, "H"), production: text(ws, mp, "I") };
  const payHead = findRow(ws, "B", is("#"), findRow(ws, "C", starts("Payment milestones"), fStart));
  const payEnd = findRow(ws, "C", is("Total development fee"), payHead);
  const payments = rowsAfter(ws, payHead, (r) => r >= payEnd).map((r) => ({
    name: text(ws, r, "C"),
    trigger: text(ws, r, "D"),
    week: text(ws, r, "E"),
    share: need(num(ws, r, "G"), `G${r}`),
  }));

  // G. Assumptions
  const gStart = findRow(ws, "A", starts("G. Assumptions"));
  const assumptions = rowsAfter(ws, gStart, () => false)
    .map((r) => text(ws, r, "D"))
    .filter(Boolean);

  return { slug, brief, stack, contingency, savings, epics, phases, features, schedule, milestones, calendarDays, weeks, infra, setup, maintenance, payments, assumptions };
}

/** Monthly volumes and tokens per unit from the usage drivers (section B); the unit prices beside them are not read. */
function readUsage(ws: Sheet, project: string) {
  const head = findRow(ws, "D", is("Driver"));
  const rows = rowsAfter(ws, head, (r) => !text(ws, r, "A")).filter((r) => text(ws, r, "A") === project && text(ws, r, "B") === "LLM API");
  if (rows.length === 0) throw new Error(`No LLM usage drivers for ${project}`);
  const sum = (test: RegExp) => rows.filter((r) => test.test(text(ws, r, "C"))).reduce((n, r) => n + need(num(ws, r, "I"), `usage I${r}`), 0);
  const first = rows[0];
  const planner = { inputTokens: sum(/^LLM_TERRA_IN/), outputTokens: sum(/^LLM_TERRA_OUT/) };
  return {
    unit: text(ws, first, "E").replace(/\s*\/\s*month$/, ""),
    volumes: { lean: need(num(ws, first, "F"), `usage F${first}`), standard: need(num(ws, first, "G"), `usage G${first}`), production: need(num(ws, first, "H"), `usage H${first}`) },
    inputTokens: sum(/^LLM_LUNA_IN/),
    outputTokens: sum(/^LLM_LUNA_OUT/),
    background: /_BG$/.test(text(ws, first, "C")),
    planner: planner.inputTokens ? planner : null,
  };
}

export function readWorkbook(file: string): PricingOfferings {
  const wb = readXlsx(file);
  const sheet = (name: string) => {
    const ws = wb.get(name);
    if (!ws) throw new Error(`Workbook has no sheet "${name}"`);
    return ws;
  };

  // Project Catalog: tier per offering.
  const catalog = sheet("Project Catalog");
  const cHead = findRow(catalog, "B", starts("Offering"));
  const tiers = Object.fromEntries(rowsAfter(catalog, cHead, (r) => !text(catalog, r, "B")).map((r) => [text(catalog, r, "B"), text(catalog, r, "C")]));

  // Technical Assumptions section 1: reference stack per offering.
  const tech = sheet("Technical Assumptions");
  const tHead = findRow(tech, "B", is("Offering"));
  const stacks = Object.fromEntries(
    rowsAfter(tech, tHead, (r) => !text(tech, r, "B")).map((r) => [
      text(tech, r, "B"),
      { frontend: text(tech, r, "C"), backend: text(tech, r, "D"), data: text(tech, r, "E"), ai: text(tech, r, "F") },
    ]),
  );

  // Maintenance Packages: hours, response target, best for; inclusions table.
  const maint = sheet("Maintenance Packages");
  const pkHead = findRow(maint, "B", is("Package"));
  const packages = rowsAfter(maint, pkHead, (r) => num(maint, r, "C") === null).map((r) => ({
    name: text(maint, r, "B"),
    hours: need(num(maint, r, "C"), `Maintenance C${r}`),
    response: text(maint, r, "F"),
    bestFor: text(maint, r, "G"),
  }));
  const inHead = findRow(maint, "B", is("Service"));
  const inclusions = rowsAfter(maint, inHead, (r) => !text(maint, r, "B")).map((r) => ({
    service: text(maint, r, "B"),
    basic: text(maint, r, "C"),
    standard: text(maint, r, "D"),
    extended: text(maint, r, "E"),
    definition: text(maint, r, "F"),
  }));
  const packageNote = text(maint, findRow(maint, "B", starts("Unused hours"), pkHead), "B");

  const offerings = Object.entries(SHEETS).map(([name, slug]) => ({ ...readOffering(sheet(name), slug, stacks[name]), usage: readUsage(sheet("Infrastructure Cost Model"), name), tier: tiers[name] ?? "" }));
  return PricingOfferingsSchema.parse({ source: path.basename(file), packages, packageNote, inclusions, offerings });
}

/** Every problem that keeps the data off the public site: lint hits, company prefixes and private rate numbers. */
export function safetyProblems(data: PricingOfferings): string[] {
  const problems: string[] = [];
  const json = JSON.stringify(data);
  for (const rate of PRIVATE_RATES) if (new RegExp(`(?<![\\d.])${rate}(?![\\d.])`).test(json)) problems.push(`private rate ${rate} appears`);
  for (const t of offeringTexts(data)) {
    for (const hit of findForbiddenPatterns(t)) problems.push(`${hit}: ${t}`);
    if (/\bPT\s+[A-Z]/.test(t)) problems.push(`company name: ${t}`);
    if (/Rate Card|Cost Model|Quote Calculator|\bsection [A-G]\b/.test(t)) problems.push(`workbook reference: ${t}`);
  }
  return problems;
}

async function main() {
  const file = process.argv[2];
  if (!file || !existsSync(file)) {
    console.error("Usage: bun run pricing:sync <path to Freelance_AI_Proposal_Financial_Model.xlsx>");
    process.exit(2);
  }
  const data = readWorkbook(file);
  const problems = safetyProblems(data);
  if (problems.length) {
    console.error(`pricing:sync refused: ${problems.length} problem(s)\n- ${problems.join("\n- ")}`);
    process.exit(1);
  }
  writeFileSync(OUT_FILE, `${JSON.stringify(data, null, 2)}\n`);
  const id = existsSync(ID_FILE) ? (JSON.parse(readFileSync(ID_FILE, "utf8")) as Record<string, string>) : {};
  const missing = [...new Set(offeringTexts(data, { translatable: true }))].filter((t) => !(t in id));
  console.log(`pricing:sync wrote ${OUT_FILE}: ${data.offerings.length} offerings, ${data.offerings.reduce((n, o) => n + o.features.length, 0)} features.`);
  if (missing.length) {
    console.log(`${missing.length} string(s) need an Indonesian translation in ${ID_FILE}:`);
    for (const t of missing) console.log(`  ${JSON.stringify(t)}`);
  }
}

if (import.meta.main) await main();
