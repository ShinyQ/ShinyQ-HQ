# Content style and safety

The hard rules in full, the editorial voice and title rules for content, and the public-safety lint (forbidden patterns) that keeps private data out of the repo. Index: [AGENTS.md](../../AGENTS.md).

## Hard rules

### No em dashes

- No em dashes (U+2014) anywhere: code, comments, copy, docs, commits, PR text.
- A unit test scans the repo.
- Use commas, colons, parentheses or "to" instead.

### No first person in mottos, taglines or titles (owner decision)

- No "I", "my", "me" (EN) or "saya", "aku" (ID) in:
  - `profile.headline` and `profile.subheadline` (the motto)
  - pod titles and taglines, post titles
  - page titles and OG card text
- Body text and stories keep the first person.
- Guards:

  | What | Check |
  |---|---|
  | Headline and titles | `hasFirstPerson` (`src/lib/first-person.ts`) in `tests/content/first-person.test.ts` |
  | Page titles | `tests/unit/seo-copy.test.ts` |
  | Share card text | `tests/unit/og-cards.test.ts` |
  | The motto and every pod tagline | `tests/content/taglines.test.ts` |

### Public repo

- Never commit:
  - private evidence, private repository names, cloud resource names
  - phone numbers, addresses, ID numbers (the owner's own phone number in the CV PDF is the one exception, owner decision 2026-12-15)
  - money amounts, salary or review text (exception: the prices computed from the numbers in `content/pricing.json` and `content/pricing-tech.json`, shown on `/pricing`, its offering pages and the lowest project price on About and Quick view; owner decisions 2026-12-15 and 2026-12-31)
  - the Master's degree
  - 2026 hackathon entries (see below)
  - any photo (see the exception below)
- 2026 hackathon entries are excluded by default.
  - An entry the owner approves explicitly may appear, and is named openly as a hackathon entry.
  - Approved today: the made-to-measure sewing pattern generator, allowlisted by its stable ID in `tests/content/dataset.test.ts`.
- Photo exception (owner decision): the owner's own portrait only:
  - `public/og-assets/kurniadi-photo.png` for share cards and JSON-LD
  - the web sizes under `public/brand/`

### No client company names (C3)

- Clients of the owner's employers (for example the bank, automotive, bakery, mining, lender and insurer clients) never appear on the site.
  - Not in text, alt text, slugs, metadata, OG cards, JSON-LD, search, room views or 3D labels.
  - Use a sector label instead: `Pod.client` as `{ en, id }`, e.g. "National digital bank" / "Bank digital nasional".
- Employers stay named: Metrodata / PT Mitra Integrasi Informatika, Jenius (SMBC Indonesia) for the 2024 to 2025 job only, Jatis, MNC, internships.
- The freelance clients in C8 stay named too.
- Public website copy uses capability-based project names instead of project/product brands, including
  personal and hackathon projects. Relevant technologies, employers, site identity and official publication
  titles remain.
  - Original screenshots, PDFs, quotations, URL destinations and technical identifiers are preserved
    exceptions. The complete Sun/Moon essay family stays unchanged.
  - Owner stories explain the owner's decisions, spec/plan review and accountability without erasing factual
    AI or team contributions. Never claim an entire colleague-led platform for work on one component.
- Sole exception: the owner's CV PDF in `public/cv/`, committed byte for byte at the owner's request.
  - It may list items the site text hides. Never edit or regenerate it.
  - Its page images in `public/cv/pages/` (rendered by `bun run cv:pages`; page 1 is the CV cover) share that exception.
  - Never OCR them into site text or alt text (alt text is "CV page N of M").

### Content is data

- Pages, rooms, pods and missions are generated from `content/site-content.json`.
- Never hardcode career facts in components.

### Bilingual

- Every user-facing content string is `{ en, id }`.
- Indonesian is natural and professional ("saya"); technical terms stay in English.
- UI strings live in `messages/en.json` and `messages/id.json` with identical keys.

### Static export

- `output: "export"`: no server runtime, no middleware/proxy, no API routes, no `next/image` optimization.
- Every route must pre-render through `generateStaticParams` and set `dynamicParams = false` on dynamic segments.

### Every route works without WebGL

- 3D mounts client-side on top of the HTML pages and must never replace their content.

### Quiet availability line

The open-to-work line (`floors.roof.availability`) stays a quiet element the visitor finds on their own.
Classic contact blocks use a short `floors.roof.contactCta`; explicit freelance and part-time availability stays
in the profile facts and Ask knowledge. The same navigation restrictions apply to both lines.

- Navigation, search and palette results, missions, deep links, CTAs and auto-scroll never land on it or scroll to
  it. A result opens its own content at the top of that content.
- Contact targets open the About and contact page at its top (`/{locale}/contact`): never `#availability` (the
  contact panel heading) and never the closing `#contact` section (`ClosingCta`, whose heading is the hiring CTA). The Highlights Hall Contact station's Classic path is `/contact` (`src/experience/missions/rooms.ts`), and
  so is the boot card's Contact link (`bootQuickLinks` in `src/components/BootCard.tsx`).
- `<html>` in `src/app/[locale]/layout.tsx` carries `data-scroll-behavior="smooth"`, so Next turns the smooth scroll in
  `globals.css` off during route changes. Without it a soft navigation (a palette result, a mission) could end its
  scroll-to-top on the page's last section, the closing `#contact` and its availability line. Never remove it while
  `html` scrolls smoothly.
- Showing the line where it already sits (the hero, the closing section, the contact panel, the roof sign) is fine;
  only jumping a visitor to it is not.

## Content style

### Bilingual editorial voice

- Review every public source in context, including unchanged passages. Edit EN and ID independently, then reconcile factual equivalence.
- Prefer warm, direct, professional sentences without unnecessary `Anda` or `kamu`.
- Keep strong existing passages rather than rewriting every line.
- Preserve facts, measurement caveats, negative results, team credit, official names, citations, code, URLs and identifiers.
- Never use promotional hype or AI-detector scores as editorial evidence.
- Later benchmark evidence is explicitly dated, generalized and separated from the original ten-day
  population. Preserve the original publication date and historical results; significant revisions use
  each translation's frontmatter `updated`. Never expose a reconstructable private task mechanism,
  identifying combination of details, individual result or reviewer quotation, or describe approval
  on an open contribution as a merge. Later hard-rated work is not all very hard.

For an English-only editorial pass, leave Indonesian sources and their rendered
fallbacks unchanged. Review the full source inventory, not just changed files.
Add depth through supported constraints, decisions and limits, not invented
outcomes or longer labels. Shared unlocalized prose stays unchanged if editing
it would also change Indonesian output. Preserve historical measurement dates
and counts, and refresh Ask embeddings through the existing authenticated tool.

| Context | Voice |
|---|---|
| Navigation and actions | Short, literal, action-led, usually pronoun-free |
| Rover guidance | Friendly host, explicit controls and useful next steps; Rover is not the owner |
| Owner stories and technical writing | Natural `saya` / `I`, concrete decisions, outcomes and limitations |
| Titles, mottos, taglines and share cards | No first person; existing Title Case rules apply |
| Personal essays and poetry | Preserve `aku`, imagery, rhythm, quotations and attribution; literary changes need author approval |
| Ask AI | Site assistant, not the owner speaking; third-person attribution, grounded and short: at most three short sentences, or one sentence and a bullet list of at most five items, with bold titles and site links only |
| Errors and refusals | State the real boundary or failure and an available next action |
| Empty and offline states | Always name a next step (clear a filter, open the CV or a page, check back in a minute); never only "unavailable" |
| Privacy and stats | Neutral, implementation-backed wording; distinguish anonymous analytics from the 30-minute anti-bot cookie |

### Contextual glossary

- The boost control is `Boost` / `Turbo`.
- Use navigation's localized page names.
- Keep `Rover menu` / `Menu Rover`, `Ask Rover Assistant` / `Asisten Rover`, `Classic site` / `Situs klasik` and all three wing names unchanged.
- Use `makalah` for reader-facing paper controls, `repositori` for public code links, and `situs aktif` for a live-site action when appropriate.
- Keep `paper`, `repo`, `live`, `production`, RAG, backend, guardrail, observability and shadow mode where technical prose needs them.
- Never apply global term replacements.
- Keep the complete Sun/Moon essay family unchanged: body, frontmatter, registry title/excerpt, quotations, footnote and essay-specific accessible text. Do not create an EN translation.

### Copy compatibility

- Preserve dictionary keys, interpolation variables and ICU semantics.
- Preserve the existing limits:
  - 40 characters per line of Rover's mission and terminal lines (`tests/unit/ui-copy.test.ts`);
  - 110 characters per Rover dialog line (`tests/unit/dialog-copy.test.ts`);
  - 120/640-character perspective question/answer (`PerspectivesFileSchema`);
  - 140 to 160-character SEO descriptions (`src/lib/seo.ts`).
- Edit authoritative sources, and align hosted-post frontmatter with the registry.
- Keep sample limits in the registry excerpt plus first paragraph used by Ask.
- Put essential measurement boundaries in compact result labels too: strips and share cards omit the longer result context.
- Do not change retrieval compression, scope, safety checks, routes or behavior to accommodate wording.
- Bump `PROMPT_VERSION` for prompt changes.

### Title Case for titles (owner decision)

- Stored in Title Case in both locales, never cased with CSS `text-transform`:
  - pod, post (`site-content.json` and the MDX frontmatter `title`), L4 reader track (`floors.library.tracks[].title`), publication, talk, side project, award and principle titles.
- Not titles: role titles, org and certification names, skill group labels (rendered uppercase), mission labels (sentence-case actions) and body text.
- The rules live in `titleCase` (`src/content/title-case.ts`):
  - Capitalize every word except minor words that are not first, last or right after a colon.
  - English minor words: a, an, and, as, at, but, by, for, in, of, on, or, the, to, vs, via, with.
  - Indonesian minor words: dan, di, ke, dari, untuk, yang, dengan, atau, pada, plus the PUEBI prepositions dalam, bagi, oleh, serta, tentang, sebagai, terhadap, kepada.
  - Both lists apply in both locales, because titles mix languages.
  - Keep words with an inner capital as written (AI, SaaS, PoC, IndoBERT).
  - Fix brands through `BRAND_CASING` (iOS, e2e, .NET); common words such as "it" or "line" are never in it.
  - Case each part of a compound (E-Commerce, Chart-of-Accounts, Error-nya).
  - Creative titles the author styled on purpose go in `TITLE_CASE_KEEP`.
- Checks and fixes:
  - `tests/content/title-case.test.ts` and `bun run validate:content` fail on a title that `titleCase` would change.
  - `bun scripts/title-case.ts` lists them; `bun scripts/title-case.ts --write` fixes `site-content.json` and the MDX frontmatter.
- A post's frontmatter title must equal its `site-content.json` title.
- Slugs and URLs never change with a title.

### Gallery first (owner decision)

- Every project list uses one order: `orderPods` / `comparePods` in `@/content/selectors`.
  - Order: pods with at least one gallery image first, then hero, featured, listed, then `order`.
  - Lists: Page View Work, Home, Quick view, Cmd-K, drawer prev/next, the L3 docking order, the wing boards and the "Browse my projects" palette.
- Never hard-code slugs to reorder; add a gallery or change `tier`/`order` in content.
- Topic questions in `content/ask/suggestions.json` that ask about one project follow the same order (`tests/ask/suggestions.test.ts`).
- Exception: the Ask "Projects summary" chunk keeps its own hero-first order on purpose; it answers "best project" questions.

### Wing names in mission labels

- The `work` mission's Rover line names every wing exactly as `common.wing` ("Product Engineering", "AI Engineering", "Data and ML" / "Data dan ML").
- `tests/content/dataset.test.ts` checks the `work` mission.

## Public-safety lint

### Forbidden patterns

- `FORBIDDEN_PATTERNS` in `src/content/safety.ts`: em dash, money amounts, phone numbers, Azure resource hostnames, Master's degree.
- `tests/content/safety.test.ts` scans every string of `site-content.json`, `perspectives.json` (drafts included), `ask/site-build.json`, `blog/diagrams.json`, `build-story.json`, `study-guides.json`, `security.json` and both message files for them; the MDX posts for em dashes only. It also checks that the dataset carries no photo.
- `tests/content/production.test.ts` adds GUIDs, resource paths and URLs for the `production` block.
- Validate content edits quickly with `bun run validate:content` (`scripts/validate-fragment.ts full`): the schemas of the dataset, perspectives, the Ask site-build note and the study guides (each `certId` a known certification), Title Case, and the forbidden patterns across all four.
- The unit test `tests/unit/safety.test.ts` covers the patterns, the live-link exemption, the allowlist and the build scan helpers.

### PDFs

- The CV PDF and its page images are exempt (committed as the owner gave them).
- `bun run paper:pages` refuses a paper PDF whose text matches `PERSONAL_DATA_PATTERNS` (`scripts/paper-pages.ts`: NIM, NIP, NIK/NPWP, RT/RW address, phone); `tests/content/papers.test.ts` repeats it where `pdftotext` exists.
- `bun scripts/study-guides.ts prepare` refuses a study guide whose text holds an Indonesian phone number; anything else in a guide is checked by reading it ([study guides runbook](../study-guides-runbook.md#safety-scan)).

### Live links

- The Azure hostname pattern stays forbidden in all copy, except a pod's `liveUrl` leaf whose URL passes `isPublicLiveUrl` (`PUBLIC_LIVE_HOSTS` in `src/content/live-links.ts`).
  - `leafForbiddenPatterns(leaf)` in `src/content/safety.ts`, used by the content test and `validate:content`.

### Build output scan

- `scanBuildOutput(out, terms)` in `src/content/safety.ts` is a generic term scanner of the export: every `.html`, `.txt`, `.json`, `.xml`, `.webmanifest`, `.js`, `.mjs`, `.css`, `.svg` and `.md` file (`BUILD_TEXT_FILE`).
- Machine-made tokens are masked before matching (`maskBuildTokens`): CSP and SRI hashes, base64 data URIs, the Next.js build id and the hash segment of chunk and media file names, so a per-build hash never spells a term by chance.
- `e2e/pageview.spec.ts` uses it to prove perspective fingerprints never reach `out/`.
- `scripts/scan-export.ts` does not scan terms: it runs only the per-page script policy check (`exportPolicyProblems`), see [ci-and-deploy.md](ci-and-deploy.md).

### Client names (C3)

- There is no automated list of client names (owner decision 2026-10-22, [`docs/decisions/2026-10-22-safety-blocklist-removed.md`](../decisions/2026-10-22-safety-blocklist-removed.md)).
- The C3 rule stays: review keeps client names out of the repo and the export, and Ask prompt rule 6 names clients only by sector.
- `content/safety-allowlist.txt` lists canonical capability names and retained technical/bibliographic exceptions;
  it feeds the Ask knowledge pack's `products`, part of the entity allowlist of the Ask output entity check.
  - Never add a client name.
  - Public live hosts (`mii-microsoft`, for example) stay out of it: there `mii-microsoft` would let "worked at Microsoft" pass the employer check.
