# Pricing Revamp Plan

Status: in review

## Context

`/pricing` and `/pricing/{offering}` shipped in #455 as "Example Pricing": calm, table-led pages reachable only from
the footer and a small link on About. The owner wants (decisions, 2026-12-16):

- **Name:** "Pricing" / "Harga". URL stays `/pricing` (no redirects). A kicker under the title keeps the
  "starting points, not quotes" message.
- **Entry points (all four):** header nav, an About page card, a Quick view line, and Labs case studies linked both
  ways with the offerings ("Similar scope" on a pod, "Built before" on an offering).
- **WOW level:** live estimator plus server-drawn visuals (approved mockup: scope, scenario, horizon, currency, animated
  total with a build / running / maintenance bar, "where the hours go" blocks, savings bars).

Unchanged: the money rules from #455 (prices computed at build time from `content/pricing.json` and the synced model,
private rates never published), the sync script, the translations file, and full content without JavaScript.

## Design

### Overview `/pricing`
```
Pricing                                    [USD|IDR]
Starting points, not quotes. (kicker)
from $30 / hour  (large, hq-glow)    5 example scopes . 3 to 7 weeks . 10% contingency . 30/40/30
Effort scale: 0 h ----o PoC 43 h ----o Docs 104 h -o Agents 108 h -o Voice 118 h -------o Enterprise 165 h
Offering cards (glass, AccentDot, tier chip): title, summary, hours, weeks, build from, running from,
  mini phase bar (Discovery / Build / QA / Handover), "Open the breakdown ->"
How the price is built (4 method steps as a numbered flow: hours -> rate -> +10% -> milestones)
Maintenance packages (existing table, restyled) . Not included . CTA
```

### Detail `/pricing/{offering}`
```
< Pricing
Title  [tier]   summary . best for                                  [USD|IDR]
[Key numbers: effort, weeks, build from, running from]  |  ESTIMATOR (sticky on desktop)
                                                         | Scope: Must / Must + Should (+ Could when present)
                                                         | Scenario: Lean / Standard / Production
                                                         | Horizon: 3 / 6 / 12 months
                                                         | Total (animated) + stacked bar build/running/maint.
Contents chips
Where the hours go: epic blocks sized by hours (link to the epic's folded table below)
Savings: Manual -> With templates -> AI-assisted (-39%)
Brief (dl) . Features by epic (existing folds) . Schedule (Gantt restyled, milestone diamonds)
Running costs: per-scenario split bar + existing line table . Totals . Payments as a 3-node timeline
Built before: 1 to 3 Labs project cards . Assumptions . CTA
```

### Estimator mechanics (tiny island, zero math on the client)
- The server computes every combination (scope x scenario x horizon x currency, at most 3 x 3 x 3 x 2) with the
  existing `src/content/pricing.ts` functions and passes **formatted strings and bar shares** as props.
  The client only picks a row, so client and server numbers can never drift, and the island never imports
  `@/content/pricing`, `@/content/schema` or `@/content/load`.
- Currency follows the existing `CurrencySwitch`: the island renders both currencies with the `Money` span
  pattern and CSS shows one.
- Controls are native radio groups in fieldsets (keyboard and screen reader friendly); the total sits in an
  `aria-live="polite"` region. Labels are resolved on the server and passed as props (no new client namespace).
- Without JavaScript the default (Must + Should, Standard, 6 months) renders; the Totals table below still holds
  every scenario and horizon.
- Motion: bar widths transition, the total does a short fade/slide; `@variant motion-reduce` turns both off.

### Visuals
- Server-rendered HTML/CSS (no chart library): epic blocks, savings bars, Gantt, cost split, payment timeline,
  effort meters. Neon Grid tokens; `hq-glow` only on hover and focus (DESIGN.md); no glass, no colored edge stripes.
- No scroll or entrance effects (DESIGN.md: still by default): the only motion answers input (the estimator's bars
  and total after a choice), off under `motion-reduce`.

### Proof links (content is data)
- `content/pricing.json` offerings get `proof: string[]` (pod slugs), validated by a test (each slug exists). Proposed
  mapping, for the owner to check in the PR:
  - `rag-chatbot-poc`: `ai-solutions-assistant`, `mining-coa-assistant`
  - `enterprise-rag-mvp`: `bank-genai-governance`, `ai-app-accelerator`, `ai-solutions-assistant`
  - `multi-agent-workflow`: `ticketing-assistant-replatform`, `ai-code-security-platform`, `agent-orchestrated-delivery`
  - `document-processing`: `bank-statement-analyzer`, `fraud-review-platform`, `ai-cv-screening-platform`
  - `voice-agent`: `voice-ai-contact-center`
- Pod pages derive their "Similar scope: see pricing" link by reverse lookup (`offeringsForPod(slug)`), shown on
  the Labs case study page only for mapped pods. Cards on the offering page use pod titles and sector labels only
  (no client names), in `orderPods` order.

### Entry points
- **Header:** `PRIMARY_NAV` stays the four floors; a separate `SECONDARY_NAV = [{ href: "/pricing", key: "pricing" }]`
  renders after a thin divider on desktop (no floor code) and as a fifth tab on mobile (`grid-cols-5`). The footer
  keeps one Pricing link (no duplicate).
- **About (`/contact`):** the small link becomes a compact card under the intro links: "From $30 / hour . 5 example
  scopes . USD or IDR", button "See pricing". Never near the availability line; links to `/pricing` top.
- **Quick view:** one line in the contact block: "Rates from $30 / hour" + link.
- Rates shown in teasers come from `getPricing()` (never typed), and show IDR on `/id`.

## Steps

1. Branch `feat/pricing-revamp` from `main`. Commit this plan as
   `docs/superpowers/plans/2026-12-16-pricing-revamp.md` (Status: in review) and a decision file
   `docs/decisions/2026-12-16-pricing-rename-and-entry-points.md`.
2. **Rename:** `content/pricing.json` title + kicker; `messages/{en,id}.json` (`meta.pricing`, `nav.pricing`,
   `pricing.back`, SEO strings); OG card text; README route row; `docs/content.md`, `docs/features.md`; tests that
   assert "Example Pricing". AGENTS.md money exception reworded to "prices computed from `content/pricing.json`
   (on `/pricing` and its teasers)".
3. **Data:** `proof` field + Zod + `offeringsForPod`; estimator matrix builder `estimatorMatrix(page, data, o, locale)`
   in `src/content/pricing.ts` with unit tests (totals equal `totalFor`, shares sum to 1, Could only when present).
4. **Components** in `src/components/pricing/`: `Estimator.tsx` (client), `EffortScale`, `OfferingCard`,
   `HoursBlocks`, `SavingsBars`, `CostSplit`, `PaymentTimeline`, `ProofCards`; restyle `ScheduleBars`.
5. **Pages:** rebuild `src/app/[locale]/pricing/page.tsx` and `[offering]/page.tsx` around the layouts above,
   keeping every existing section's content.
6. **Entry points:** `SiteHeader` secondary nav, `SiteFooter` dedupe, About card, Quick view line, Labs pod page
   "Similar scope" link.
7. **Docs:** `docs/agents/page-view.md` (header secondary nav), `docs/features.md`, `docs/content.md` (proof mapping),
   `docs/agents/content.md` if loaders change.
8. **Tests:** unit (matrix, proof slugs, nav), e2e `pageview.spec.ts` (estimator: pick Production + 12 months, total
   changes and matches the Totals table cell; currency switch flips the estimator; header Pricing link on desktop and
   mobile; pod "Similar scope" link opens the right offering), axe on overview and one detail page.

## Verification

- `PROTO_NODE_VERSION=24.13.1 bun run verify:quick`, then `bun run e2e:changed` (pageview, static-routes, seo,
  csp, a11y specs it selects).
- Lighthouse budgets on `/en/pricing` and one detail URL: JS stays within 240 KB (island target under 3 KB gzip),
  HTML within the 82 KB budget (report the largest detail page), CLS 0.01 (reserve the estimator's height).
- Header change: confirm the 3D gate pages and the HUD still lay out (mobile tab bar at 375 px with five tabs, both
  locales).
- Dev server review at 1440 px and 390 px, both locales and currencies, motion on and reduced; screenshots to the
  owner. Then PR, CI green, merge only on the owner's word.
