# Pricing: one clear price, production only, simple setup picker

Status: in review

## Context

Live check on 2026-12-30: a detail page was about 13 laptop screens (9,465 px, 12 headings) and one project showed four
competing prices before its brief. NN/g research (2006 to 2013, principles rather than tests of freelance pages) says to
show rough prices for typical cases, avoid complicated calculators and use at most two disclosure levels.

Owner decisions: `docs/decisions/2026-12-31-content-pricing-production-only.md`.

## Part 1: scope, prices and page flow

- `content/pricing.json` holds plain-language copy and a `scope` per offering (optional extras, dropped and borrowed
  features, fixed hours, weeks). `resolveScope` (`src/content/pricing.ts`) applies it once, so every price agrees. The
  private workbook is not edited.
- Overview: project cards with the price first, three steps, care packages, exclusions.
- Detail: price, weeks and monthly cost on the first screen; what you get, not included, what the client provides; extras;
  timeline and payments; built before; four closed folds (features, technical, costs, terms). No fold inside a fold.

## Part 2: setup picker and logos

- Two visible choices with logos: where it runs (VPS, Azure, AWS, Google Cloud) and how busy it is. Search database, AI
  model and extras sit in one closed "Customize" fold. The Large size includes the standby database, so there is no
  separate high-availability switch.
- `content/pricing-tech.json` stores option prices as numbers with a source URL and a checked date; an option without a
  verified official price does not ship. A pure module computes totals for the server and the browser.
- Missing stack logos are added only where the licence allows reuse.
