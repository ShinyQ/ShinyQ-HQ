# ABT Rewrite of the Blog Plan

Status: in review

## Context

The owner wants every post to "feel more alive" using ABT (And, But, Therefore; Randy Olson): setup, conflict,
resolution. Today the posts open result-first and read like reports: accurate, hedged, but flat. Decisions
(2026-12-16):

- **Voice:** story-first ABT. Open on the situation (And), hit the problem with the headline number (But), turn to
  the action (Therefore). Every section ends on its own "therefore" that opens the next section (chained ABT).
- **Scope:** 11 posts in EN and ID (22 files, about 40,000 words). "Before It Looked Like Talent" gets a light ABT
  touch only (memories, imagery, rhythm and voice kept; the owner reviews it line by line). The Sun/Moon essay is
  untouched (protected by the site rules).
- **Rollout:** all posts in one PR.
- **Metadata:** titles stay. Each excerpt becomes a one-line ABT (frontmatter and the `PostRef` registry kept in
  step). No `updated` date: facts do not change.

## Narration rules

1. **Post spine first.** For each post, write one ABT sentence in both languages ("X, and Y. But Z. So W.") from what
   the post already says. It decides the order of sections and is kept in the PR description for review, not on the
   page.
2. **Opening (the first 1 to 3 paragraphs):** And = who used what, on what (facts from the post); But = the failure
   or tension with its headline number; Therefore = what the owner decided to do next. The honesty lines that today
   sit in the opening (sample sizes, "measured once", "no rerun", "shadow mode only") stay in the first two
   paragraphs, because Ask reads the excerpt plus the first paragraph and the site rules require limits there.
3. **Sections:** each opens on its situation, turns on its problem, and closes on the decision that the next section
   carries out. Headings may be reworded to carry the turn, in Title Case or the post's existing heading case.
4. **Ending:** the final "therefore" is the lesson and the limits (what was not measured, what I would do
   differently); never a new claim.
5. **Natural, not formulaic:** never the literal "And... But... Therefore" in every paragraph. Vary the turn words
   and let some turns ride on a full stop.
   - EN: but, yet, the problem was, it did not; so, that is why, which meant.
   - ID: dan, lalu; tetapi, namun, masalahnya, sayangnya, ternyata; jadi, karena itu, akhirnya, maka. Keep "Oleh
     karena itu" rare.
6. **Indonesian is written, not translated.** Each ID text is written from the ID original, using the
   humanizer-indonesia draft, audit, final method (calques, diction, personification, repeated openings, fragmented
   prose). Semiformal, "saya", no "Anda"/"kamu", technical terms in English.
7. **Nothing new.** Every number, sample size, date, quote, code identifier, link, `<Architecture>` tag, table and
   footnote is kept. No invented scenes, motives or outcomes: the "And" uses only context the post already has.
   Capability names and no client names, as today.

## Special cases

- **"Ten Very Hard Benchmark Tasks in Ten Days":** keep the original title, the ten/five results as published, the
  dated update note and the "How it ended" section (owner decision); ABT only on the narration around them.
- **"Before It Looked Like Talent":** the ABT is already there (a jealous memory, effort, then what talent looks like
  later); tighten only where the turn and the lesson land. EN and ID.
- **The Sun/Moon essay:** not edited.
- **AI Summaries** (`PostRef.summary`): keep their neutral synopsis voice; edit one only if a fact it cites moved.

## Steps

1. Branch `content/abt-rewrite` from `main`; commit this plan to `docs/superpowers/plans/2026-12-16-abt-rewrite.md`
   and an owner decision file.
2. Write the 11 spines (EN and ID).
3. Rewrite post by post, EN then ID, excerpt included; keep the frontmatter and registry excerpts the same.
4. **Preservation check** (a script in the scratchpad, not committed): per file, the set of numbers, links, inline
   code, `<Architecture>` tags and table rows before and after must match; list any difference for a manual look.
5. Ask: rebuild the knowledge pack, refresh embeddings (`bun scripts/ask-embed.ts --cli`), update
   `tests/ask/golden.json` if retrieval moved, run the Ask tests.
6. `bun run validate:content`, `bun run verify:quick`, `bun run e2e:changed`.
7. PR with the spines, a before/after of each opening, and the essay changes highlighted for line-by-line review.
