<!-- markdownlint-disable MD024 -->
# Feature Delta — welcome-to-the-jungle-source

Narrative record of the DISCUSS wave. Doc type: Explanation plus Reference (same mix as the sibling `search-yield-summary` delta). Assumed background: the harvester fetches alert mail from Gmail into a local cache (`fetch`), derives a tracker from the whole cache (`build`, DR-0009 whole-cache derivation), and `harvest update` runs both from a 05:30 LaunchAgent (DR-0016 update owns the sequence). A source is a plain-data descriptor whose extractor returns an array (DR-0006 registry descriptors are data).

Mode: lean plus ask-intelligent (human decision). Feature type: backend, brownfield. No walking skeleton (human decision). UX depth: lightweight (no UI; the outputs are Sheet rows and stderr/stdout lines). JTBD: yes. Nothing under `src/` or `test/` was written. Nothing was committed.

Warnings carried by this wave:

- Revised 2026-11-04 (DISCUSS revision) after DESIGN. The spike (`spike/findings.md`, verdict PARTIAL) read the HTML of 100 messages and DR-0019 (HTML read path), DR-0020 (cache form), DR-0021 (HTML scanning), DR-0022 (coverage commit) and DR-0023 (registry routing) are accepted. Every changed assumption is listed in *Changed Assumptions* below. Nothing under `src/` or `tests/` was touched by the revision.
- Originally one Welcome to the Jungle message was read, in plain text only, through the Gmail connector's own conversion. That text does not exist in the mail (the spike found no `text/plain` part). Claims about field boundaries now rest on the spike, which sampled one template over one period.
- No interview was run. The persona and the job scores are the operator's brief restated (`docs/product/personas/dan-job-seeker.yaml`, `docs/product/jobs.yaml`).
- No shell was available. The density resolver, `nwave-ai outcomes check-delta` and telemetry events were not run. Density is the human's stated default.
- No raw message body, token or tracking link appears in any file written. Employer names, taglines and titles in the examples below are invented to match the observed shapes.

---

## Wave: DISCUSS / [REF] Prior Wave Consultation

- ✓ `docs/decisions/DR-0006-source-registry-descriptors-are-data.md` (read in full)
- ✓ `docs/decisions/DR-0002-coverage-intervals-not-a-watermark.md`, `DR-0009-build-derives-from-the-whole-cache.md`, `DR-0010-every-derived-tab-merges-by-its-own-key.md`, `DR-0014-role-family-is-a-derived-column-...md`, `DR-0015-search-yield-is-derived-in-harvest-and-printed-never-stored.md`, `DR-0016-update-subcommand-owns-the-fetch-then-build-sequence.md` (read in full)
- ✓ `docs/product/architecture/brief.md` (read in full, sections 4, 5, 7, 12, 15 and 16 closely)
- ✓ `docs/feature/search-yield-summary/feature-delta.md` (lines 1 to 484 of 584: DESIGN and DISTILL sections; the AT audit tail not read)
- ◐ `docs/feature/job-alert-harvester/feature-delta.md` (headings and the rows for D-14 source descriptors, D-15 unmatched bucket and Q5 truncation check only), `spike/findings.md` (F1 to F5 headings and F5 body)
- ✓ `src/core/sources/registry.mjs`, `sources/linkedin.mjs`, `parse-linkedin.mjs`, `gmail-query.mjs`, `dedup.mjs`, `harvest.mjs`, `search-yield.mjs`, `slim.mjs`, `gmail-message.mjs`; `src/adapters/gmail-api-source.mjs` (lines 40 to 159); `src/cli/harvest.mjs` (lines 150 to 279 plus greps for the source id); `src/cli/fetch-loop.mjs`; `src/core/update-plan.mjs` (grep)
- ✓ the redacted real-message sample (scratchpad `w2tj-sample-redacted.md`)
- ⊘ `docs/product/vision.md`, `docs/project-brief.md`, `docs/stakeholders.yaml`, any `discover/` or `diverge/` directory for this feature (not found or not present)
- ⊘ `docs/reference/cli.md`, `docs/how-to/run-update-on-a-schedule.md`, `DR-0018` body (not read; named below as docs that go stale)
- ⊘ `.cache/` (personal data, never read)

DISCOVER contradictions: none, because there is no DISCOVER for this feature. Contradictions between the decision records and the code are in *Upstream Contradictions* below.

## Wave: DISCUSS / [REF] Persona ID

`dan-job-seeker` (`docs/product/personas/dan-job-seeker.yaml`): a UK-based senior agile and delivery professional who is also the sole operator of the harvester. Works in the Google Sheet after the 05:30 run.

## Wave: DISCUSS / [REF] JTBD One-liner

J-001 (capture every advertised job in one tracker, `docs/product/jobs.yaml`): when job-alert emails arrive from several senders, Dan wants every job each one advertises to appear once in his tracker, so he can decide which to pursue without opening the emails. The feature also touches J-002 (know which alert searches earn their place) and J-003 (have the tracker current without attention).

Journey: `docs/product/journeys/morning-update.yaml`.

---

## Wave: DISCUSS / [REF] Scope Assessment

PASS, borderline (original assessment, before the 2026-11-04 revision below): 5 stories, 5 modules touched (source descriptor and registry, `harvest()`, `slim` and the fetch path, `search-yield`, `update`), about 5 days. Two oversized signals are arguably present (more than three modules; one independently shippable outcome, US-05 salary). The slices below are the split. US-05 (salary where stated) can ship after, or apart from, the rest.

Revised 2026-11-04: seven slices (01a, 01b, 02, 03a, 03b, 04, 05) in three releases (see *Release Cut*). DESIGN's table sums to about 4.25 to 6.5 days, although its own text says about 5.5 to 7.5; the totals are unreconciled. Two slices (01b, 04) can reach 1.5 days. Slice 05 stays the separable one.

## Wave: DISCUSS / [REF] What the Code Says (premise checks)

The brief said the seam exists. Four things that the human's brief treats as given were checked against the code, and they matter to slicing.

| # | Finding | Evidence | Consequence |
|---|---|---|---|
| P1 | `build` does not use the registry. `harvest()` calls `extractJobs` (LinkedIn) on every message, and the unmatched bucket is never read outside a unit test. A Welcome to the Jungle message put in the cache today parses to zero rows with no report. | `src/core/harvest.mjs:198`; `extractAll` is called only from `tests/acceptance/job-alert-harvester/source-registry.test.mjs` | This is finding F1 at message scale. DR-0006 rules 2 and 5 are not yet true of the build path. US-01 (digest to rows) must route through the registry first. |
| P2 | `Source` is a constant in the build. Every Jobs and Sources row says `LinkedIn`, and the LinkedIn parser writes `linkedin:` into the dedup key itself. | `src/core/harvest.mjs:11,123,159`; `src/core/parse-linkedin.mjs:134` | New rows would be mislabelled unless the label comes from the descriptor (DR-0006 rule 5). |
| P3 | `slim` is LinkedIn-shaped. It quarantines a body under 1,024 characters or without `/jobs/view/`. The fetch loop then commits that day as covered. | `src/core/slim.mjs:10,17,45`; `src/cli/fetch-loop.mjs:53-57,67` | Revised: for the real messages the first failure comes earlier. `source.read` calls `toMessage`, which throws `gmail.missing-plaintext-body` (`src/core/gmail-message.mjs:40`, called from `src/adapters/gmail-api-source.mjs:131`), so a fetch stops with an error and commits nothing for that day. The defect stands for any message that reaches `slim`: `fetch-loop.mjs:62-65` counts a quarantined id as satisfied and `:67-73` commits the day. Once the HTML read path exists, a quarantined message commits its day, for LinkedIn too. Slice 03a (coverage integrity) fixes this before any real fetch. |
| P4 | `update` is single-source. `source` is `DEFAULT_SOURCE` (`'linkedin'`) at both call sites, and the range plan refuses a source with no ledger (`update.no-baseline`). DR-0016 already lists "a second source is added" as a revisit trigger. | `src/cli/harvest.mjs:74,547,609`; `src/core/update-plan.mjs:22,56`; DR-0016 Exceptions | The 05:30 run needs a decision on how it covers a second source and on first-run baseline (US-04, morning update brings both). |

Facts that help (revised): `fetch --source` already resolves a descriptor (`harvest.mjs:169`) and the cache is keyed by message id, so two senders do not collide in it. Coverage intervals are keyed by `source` when read and stamped (`fetch-loop.mjs:35,68`). The original premise that this made a second sender safe was wrong: the ledger merge ignored `source` (`src/core/coverage.mjs:54-71`, `src/adapters/ledger-store.mjs:62`), so a second source's interval could be absorbed into LinkedIn's or extend its end date. DR-0022 (coverage commit) rule 1 fixed that, and it shipped in PR 13. What remains is quarantine (P3) and `update` (P4). OQ-06 (coverage and cache per sender) is resolved by DR-0022 (shared cache, coverage per source).

Also relevant (revised): spike finding F5 (plain text is the parse target) does not carry over. The messages have no plain-text part. The `title salary location` run seen earlier was the Gmail connector's conversion. In the HTML each card holds employer, tagline, title, optional salary and location in separate positional elements (spike evidence items 2 and 5). This sender needs an HTML read path (DR-0019) and a way to read HTML in `src/core` (DR-0021). OQ-01 (HTML spike) is answered.

---

## Wave: DISCUSS / [REF] Locked Decisions

| ID | Decision | Status | Source |
|---|---|---|---|
| D-01 | Backend, brownfield; lightweight UX; no walking skeleton; JTBD on; density lean plus ask-intelligent | LOCKED (human) | task brief |
| D-02 | Welcome to the Jungle (sender `help@welcometothejungle.com`) is a new source behind the existing registry seam | LOCKED (human) | task brief |
| D-03 | A job seen on two sources is two rows; keys are namespaced by source | LOCKED | DR-0006 rule 3 |
| D-04 | `extract` returns an array; no source shape field | LOCKED | DR-0006 rule 1 |
| D-05 | A message matching no source is reported, never dropped | LOCKED in the record, not yet true in the build (P1) | DR-0006 rule 2 |
| D-06 | A source with no search term produces no Sources-tab rows | LOCKED | DR-0006 rule 4 |
| D-07 | `Source Type` classification stays global | LOCKED | DR-0006 Consequences |
| D-08 | The fuzzy key (company, title, location, normalised) is the dedup fallback for a source with no canonical id | LOCKED as strategy. The spike confirmed this sender has no job id or readable link, so the key applies. Risk: location was identical on all 197 sampled cards, so the key is effectively company plus title (DDD-09, fuzzy key without salary) | DR-0006 rule 3; spike evidence item 3 |
| D-09 | Build derives every row from the whole cache; nothing derived is stored | LOCKED | DR-0009 |
| D-10 | Slices: seven, in this story order: 01a registry routing, 01b HTML cards to rows (both from US-01), 02 yield stays truthful, 03a coverage integrity, 03b HTML-only fetch (both from US-03), 04 morning update brings both, 05 salary where stated. Supersedes the original five-slice list. | PROPOSED (Luna); the order is regrouped into releases by D-13 (release cut) | this wave; `design/upstream-changes.md` (slice list and size) |
| D-11 | Slice 01b is "one digest produces all its jobs as rows", not "one job per message", because the sample digest held three jobs under a subject naming one | PROPOSED | F1 lesson (spike findings) |
| D-12 | Slice 01b is proven offline with `harvest --in <dir> --out <file>` on a synthetic fixture folder, so it touches neither the real cache nor the Sheet | PROPOSED | `--in` rebuild form |
| D-13 | Release cut. R1 Rows offline = 01a + 01b + 05 (no live impact, about 1.75 to 2.5 days). R2 Fetch and count = 02 + 03a + 03b (the cache gains Welcome to the Jungle mail, so 02 must land first; about 1.25 to 2.25 days as the human stated). R3 Unattended = 04 (changes the 05:30 job, merges only on green, about 1 to 1.5 days). Each release ends with a human review stop. Slice 05 stays the separable one. | LOCKED (human, accepted 2026-11-04) | human decision |
| D-14 | DR-0019 (HTML read path), DR-0020 (cache form), DR-0021 (HTML scanning), DR-0022 (coverage commit) and DR-0023 (registry routing) are accepted. Rule 1 of DR-0022 (ledger merge per source) shipped in PR 13. | LOCKED (human) | the five records |

## Wave: DISCUSS / [REF] Open Questions (the human's domain)

Each carries my recommendation. None is decided here.

| ID | Question | Recommendation | If you choose otherwise |
|---|---|---|---|
| OQ-01 (HTML spike) | ANSWERED by the spike (2026-10-26). Plain text does not exist in these messages. The HTML separates employer, tagline, title, salary and location positionally. It holds no job id and no direct advert link; the link is an opaque click-tracking token. | Closed. The fuzzy key from extracted fields is the dedup strategy (D-08). | n/a |
| OQ-02 (cache holds HTML?) | ANSWERED: DR-0020 (cache form, accepted) keeps the raw HTML as `htmlBody`, and the build re-parses it. DR-0019 (HTML read path, accepted) lets the record carry it beside `plaintextBody`. | Closed. This went against the earlier DISCUSS preference for a structured form, because a structured form cannot be re-derived (DR-0001) and two spike unknowns need raw markup. The spike measured 42,984 to 64,847 characters a message. The yearly size depends on volume, which is unreconciled (OQ-09, backfill depth). | n/a |
| OQ-03 (non-GBP salary) | Salary appears as `$229-258K`, `£90-110K`, `£118K`, `€100-110K`, `Salary above your minimum`, or nothing (six forms). The Jobs columns are annual min and max with no currency, and the existing parser is GBP only. | US-05 writes GBP into the annual columns and leaves every other form blank. Writing 229000 under a column that reads as pounds would mislead. DDD-14 (sterling only, raw salary text kept on the row, accepted) agrees. | A currency column, which is a column-ownership decision under DR-0004 (one owner per column) and a header migration. |
| OQ-04 (Advert Link) | ANSWERED: re-checked against the HTML. There is no direct link, only a per-card, probably per-recipient click-tracking URL of about 1,100 characters. DDD-13 (store the card link, accepted) stores it. | Closed. The row is actionable only with the link. The link is never committed. Requesting it registers a click, so no code may fetch it. | n/a |
| OQ-05 (yield treatment) | RESOLVED by DDD-11 (per-source term-less row, accepted 2026-10-27). | One `(no search term) <source label>` row per source (38 of 40 characters for this label), `unique` shown `-`. LinkedIn's row keeps its label. A refinement of DR-0015 (search yield) is raised at slice 02. | n/a |
| OQ-06 (coverage and cache per sender) | RESOLVED by DR-0022 (coverage commit, accepted): one shared cache keyed by message id, coverage per source. Rule 1 (merge per source) shipped in PR 13; rules 2 and 3 are slice 03a. | Closed. Note only; the DESIGN text is unchanged. | n/a |
| OQ-07 (unreadable card) | RESOLVED by DDD-10 (contained for the new source only, accepted) and DR-0023 (registry routing, accepted). An unreadable Welcome to the Jungle message is reported and the build continues. LinkedIn behaviour for an unreadable message is unchanged. | Closed. Note only; the DESIGN text is unchanged. | n/a |
| OQ-08 (`update` and a second source) | RESOLVED by DDD-12 (`update` loops every source, accepted). `--from` overrides every source's start. A source with no ledger and no `--from` refuses before any fetch, naming the source. | Closed. Note only; the DESIGN text is unchanged. | n/a |
| OQ-09 (backfill depth) | UNRECONCILED volume. The discovery brief counted about 10 messages in about 45 days. The spike re-read 100 messages (197 cards) from the same query. Either the mailbox reaches much further back than 45 days or the earlier count was a page limit. | Start from the earliest message available, after the volume is reconciled by a count. Raw cache growth is about 5 MB per 100 messages. Nothing in this wave states a yearly figure. | A fixed shorter window. |
| OQ-10 (spike is yours to call) | Whether any spike beyond OQ-01 is needed, for example a live check that a second-sender `fetch` leaves LinkedIn coverage unchanged. | Cover it by an acceptance scenario in US-03 (fetch into the cache) rather than a spike. | A spike. |
| OQ-11 (Sources tab) | W2tJ yields no Sources rows (D-06). Dan then has no per-source "is this alert still arriving" signal in the Sheet. | Accept for now; the closing fetch line shows message counts. | A Sources row keyed on source with an empty term, which DR-0010 would need extending. |
| OQ-12 (source naming) | Source id and label: `wttj` and `Welcome to the Jungle`. The label is a cell value Dan's filters will use. | Accept. Treat the label as a contract once shipped (as DR-0014 does for family labels). | Another label. |

## Wave: DISCUSS / [REF] Out-of-Scope

| Item | Placement | Reason |
|---|---|---|
| Google Jobs, Cord, BBC and ITV alerts | out | other senders; each is its own feature behind the same seam. Nothing found here changes that. |
| Jobs/Redefined, Built In, LinkedIn `jobs-noreply` | out | DR-0006 queue; separate features |
| `Source Type` classification per source | out | stays global (DR-0006 Consequences) |
| Role Family table changes (DR-0014 classified from title) | out, verify only | US-01 checks Welcome to the Jungle titles classify; no pattern is added |
| Fit-scorer defect (Capgemini case) | out | carried-forward known defect (DR-0006) |
| Yield summary (DR-0015) | in, US-02 (yield stays truthful) | W2tJ would otherwise fill the `(no search term)` row |
| Sources tab | out | no rows by rule (D-06); see OQ-11 (Sources tab) |
| Cross-source duplicate detection | out | two rows is deliberate (D-03) |
| Deriving `Onsite/Hybrid/Remote` from location | out | human-owned column (DR-0004) |
| Hourly or day-rate salary | out | human-owned columns |
| "See all top matches" page, email frequency settings | out | not in the alert body's job data |
| Changing LinkedIn behaviour | out | LinkedIn rows must stay identical (guardrail) |

## Wave: DISCUSS / [REF] WS Strategy

No new walking skeleton (human decision; the seam exists). Test approach for DISTILL, by recommendation: the real CLI in a subprocess against a synthetic or redacted cache, with the Gmail and Sheets loopback fakes, as `search-yield-summary` and `sheets-api-target` did. The strategy letter is DISTILL's to assign.

## Wave: DISCUSS / [REF] Driving Ports

| Port | Used by |
|---|---|
| `harvest --in <dir> --out <file>` (rebuild) | US-01a (registry routing), US-01b (HTML cards to rows) |
| `harvest build [--dry-run] [--target sheets]` | US-01a, US-01b, US-02 (yield stays truthful) |
| `harvest fetch [--source <id>] --from <d> --to <d>` | US-03a (coverage integrity), US-03b (HTML-only fetch) |
| `harvest update [--from <d>] [--dry-run]` | US-04 (morning update brings both) |
| `harvest install` / `status` | US-04 (baseline warning, per DESIGN driving ports) |
| Jobs tab cells | US-05 (salary where stated) |

## Wave: DISCUSS / [REF] Pre-requisites

- The human's answers to OQ-01 (HTML spike), OQ-02 (cache holds HTML?), OQ-04 (Advert Link) and OQ-07 (unreadable card) are recorded above. Nothing blocks DISTILL of release R1 (rows offline).
- Slice 01a (registry routing) before 01b (HTML cards to rows) and before 02 (yield stays truthful): rows need a source.
- Slice 02 before slices 03a and 03b: once real mail is cached, every build includes it. Slice 03a before 03b.
- Slice 03b before 04 (morning update brings both).
- Gmail credential and the Sheets target already work (DR-0011, DR-0012). No new credential or scope.
- A synthetic fixture of the card structure, made by the rule in *Fixtures* below.
- Volume of Welcome to the Jungle mail reconciled by a count before the backfill length is chosen (OQ-09, backfill depth).

## Wave: DISCUSS / [REF] Fixtures (applies to every slice)

Real message content is personal data, and the real HTML is 43 to 65 KB with tokens in hrefs, image sources and the footer, so a pattern-based redaction can miss one. A committed fixture is therefore a synthetic reconstruction of the card structure with invented text, never a redacted copy of a real message. It holds three cards, plus one card per salary form: absent, `Salary above your minimum`, a dollar range, a sterling range, a single sterling figure and a euro range. It also holds a one-card and a two-card message, and a malformed one for each way a card can fail. The unredacted originals stay outside the repository. No real body, token, tracking link or recipient name may be committed, in a fixture, a test, a doc or a log line. Each slice brief repeats this.

---

## Wave: DISCUSS / [REF] Story Map

Backbone, Dan's morning: **Receive** (mail arrives) → **Fetch** (into the cache) → **Parse** (digest to adverts) → **Build** (rows, yield) → **Triage** (read the Sheet).

| Receive | Fetch | Parse | Build | Triage |
|---|---|---|---|---|
| | US-03a coverage integrity | US-01a registry routing | US-02 yield stays truthful | US-05 salary where stated |
| | US-03b HTML-only fetch | US-01b HTML cards to rows | | |
| | US-04 morning update brings both | | | |

Skeleton: none (D-01). Slice order is by learning leverage: 01b tests the riskiest assumption (can the card fields be read separately and stably from the HTML), 01a removes a precondition (the build ignores the registry), 02 removes a hazard that would corrupt something that works, 03a and 03b remove silent-loss hazards before the schedule touches the new source, 04 is the only slice that changes the live job, 05 is separable.

### Release Cut

Locked by the human on 2026-11-04 (D-13, release cut). Each release ends with a human review stop.

| Release | Slices | Live impact | Estimate | Note |
|---|---|---|---|---|
| R1 Rows offline | 01a + 01b + 05 | none; everything runs on `--in` against synthetic fixtures | about 1.75 to 2.5 days | Slice 05 sits here by the human's cut, though it stays separable. |
| R2 Fetch and count | 02 + 03a + 03b | real fetch into the cache; LinkedIn fetching changes (quarantine now blocks a day) | about 1.25 to 2.25 days as stated by the human | The cache gains Welcome to the Jungle mail, so 02 lands first. The slice estimates (0.5 to 1, 0.5 to 0.75, 0.5 to 0.75) sum to 1.5 to 2.5; unreconciled. |
| R3 Unattended | 04 | changes the 05:30 job; merges only on green (DR-0018 install and schedule) | about 1 to 1.5 days | |

### Priority Rationale

1. R1 first: highest uncertainty sits in 01b (positional-field stability), and everything later needs its extractor. It has no live impact and is proven offline.
2. Inside R2, slice 02 before 03a and 03b: once Welcome to the Jungle mail is cached, every build, including the 05:30 one, would put its adverts in the `(no search term)` row and distort the LinkedIn comparison Dan relies on.
3. 03a before 03b: the commit rule (P3, quarantine commits the day) would otherwise lose mail with a clean ledger.
4. R3 last: slice 04 is the only one that touches the live schedule.
5. Slice 05 salary is independent and lowest risk (`Salary above your minimum` carries no figure whatever is built). The human placed it in R1; it can still move out without affecting another slice.

### Slice Taste Tests

| Test | Result |
|---|---|
| A slice ships four or more new components | Borderline. 01b ships a scanner, a card reader, a descriptor and a fixture set. It is the riskiest slice and may reach 1.5 days. |
| Every slice depends on a new abstraction | Pass. The abstraction (registry) exists; 01a wires it. |
| No slice disproves a pre-commitment | Pass. Each slice names what it disproves. |
| A slice uses only synthetic data | Pass. Committed fixtures are synthetic reconstructions. The dogfood step after 03b uses real mail, outside the repository. |
| Two slices differ only in scale | Pass. |

Slice briefs: `slices/slice-01a-registry-routing.md`, `slice-01b-html-cards-to-rows.md`, `slice-02-yield-stays-truthful.md`, `slice-03a-coverage-integrity.md`, `slice-03b-html-only-fetch.md`, `slice-04-morning-update-brings-both.md`, `slice-05-salary-where-stated.md`. The files `slice-01-digest-to-rows.md` and `slice-03-fetch-into-the-cache.md` remain only as pointers to their successors and may be deleted.

---

## Wave: DISCUSS / [REF] User Stories

System constraints, all stories: `src/core` is pure, with no classes, mutation or `node:` builtins; adapters hold I/O; `src/cli` composes (project CLAUDE.md, DR-0013 layering). LinkedIn output must not change. No personal data in committed files.

Shared artifacts, single sources:

| Artifact | Source of truth | Consumers |
|---|---|---|
| Source label | the descriptor's `label` | Jobs `Source`, yield rows |
| Dedup key | the descriptor's `dedupKey` | Jobs `Dedup Key`, `Times Seen`, yield, Companies |
| Sender address | the descriptor's `sender` | Gmail query, `matches` |
| Coverage interval | `.cache/coverage.json`, one list per source id | fetch loop, update range |
| Advert link | the extractor | Jobs `Advert Link` |

### US-01a: The build routes every message through the registry

job_id: J-001 (capture every advertised job in one tracker)
Slice: slice-01a-registry-routing. Estimate: 0.5 day. Release R1 (rows offline).

#### Problem
Dan builds from a folder of cached messages. Today the build runs the LinkedIn reader on every message: a message from any other sender produces zero rows and no report (P1), and every row says `LinkedIn` whatever its sender (P2). Dan cannot tell a message that was skipped from one that held nothing.

#### Who
Dan, running the offline rebuild on a folder that holds LinkedIn fixtures and a message from another sender.

#### Solution
The build asks the source registry to claim each message, labels each row with its source's label, and reports on stderr any message that no source claims (DR-0023, registry routing, accepted).

### Elevator Pitch
Before: a message from a sender no source claims vanishes from the build with no word, and the `Source` cell is a constant.
After: run `harvest --in <folder with the LinkedIn fixtures and one message from newsletter@example.invalid> --out check.xlsx` → stderr names that message's id and sender, the Jobs tab holds exactly the rows a LinkedIn-only build gives, each with `Source` = `LinkedIn`.
Decision enabled: whether the build can be trusted to say what it skipped before a second parser is added.

#### Domain Examples
1. Happy path: a folder of LinkedIn fixtures and one message from `newsletter@example.invalid` builds the same Jobs and Companies tabs as the LinkedIn fixtures alone, and stderr names the newsletter message.
2. Edge: a folder of LinkedIn fixtures alone builds with nothing reported on stderr about unclaimed messages.
3. Error: two unclaimed messages from different senders are both named, each with its own id and sender, and no row is invented for either.

#### UAT Scenarios (BDD)
Scenario: A message nobody claims is reported
  Given a cached message from a sender no source matches
  When Dan builds
  Then stderr names the message id and sender, and no row is added for it

Scenario: LinkedIn rows are untouched by the new routing
  Given a folder holding only the LinkedIn fixtures
  When Dan builds
  Then every cell of every tab is what the build produced before this change

Scenario: A clean folder reports nothing
  Given a folder in which every message belongs to a source
  When Dan builds
  Then stderr carries no unclaimed-message line

#### Acceptance Criteria
- [ ] AC-1: an unclaimed message is reported by id and sender, never dropped (DR-0006 rule 2, unmatched messages reported).
- [ ] AC-2: LinkedIn output is unchanged, cell for cell, in every tab.
- [ ] AC-3: each Jobs row's `Source` comes from the label of the source that produced it.

#### Outcome KPIs
- Who: Dan. Does what: learns from the build which cached messages were skipped. By how much: 100% of unclaimed messages named (0% today). Measured by: acceptance scenario over a synthetic folder. Baseline: 0 reported.
- Guardrail: LinkedIn rows differ in 0 cells.

#### Technical Notes
- Dependencies: none upstream. DR-0023 (registry routing) is accepted; the descriptor's unused `dedupKey` field is flagged for removal or repair, not changed here.
- Wording of the stderr line is DISTILL's.

### US-01b: A Welcome to the Jungle digest becomes all of its jobs as rows

job_id: J-001 (capture every advertised job in one tracker)
Slice: slice-01b-html-cards-to-rows. Estimate: 1 to 1.5 days. Release R1 (rows offline).

#### Problem
Dan receives a Welcome to the Jungle email whose subject names one job but whose body carries up to three. He reads these by hand because none of it reaches his tracker. LinkedIn had the same shape (finding F1) and subject-only parsing would have lost two thirds of the jobs. The messages are HTML only, with no plain-text part, so the existing reader refuses them.

#### Who
Dan, building the tracker offline from a folder of cached messages, before anything touches his real Sheet.

#### Solution
A Welcome to the Jungle source whose extractor reads each card of the digest's HTML into separate employer, title, salary text, location and link, and returns one advert per card. Rows are labelled `Welcome to the Jungle` and deduplicated on a key built from the extracted fields (DR-0019, HTML read path; DR-0020, cache form; DR-0021, HTML scanning). How the HTML is read belongs to DESIGN.

### Elevator Pitch
Before: Dan cannot get any Welcome to the Jungle job into the tracker.
After: run `harvest --in <folder holding one synthetic three-card digest> --out welcome.xlsx` → the Jobs tab of `welcome.xlsx` holds one row per card (three rows), each with `Source` = `Welcome to the Jungle`, the title in `Job`, the employer alone in `Company`, `Remote (within the UK)` in `Location` and the card's link in `Advert Link`.
Decision enabled: whether the parser is good enough to point at his real cache and Sheet.

#### Domain Examples
The synthetic digest holds three cards. Each has separate fields (all invented):

| Card | Employer | Tagline (dropped) | Title | Lines under the title |
|---|---|---|---|---|
| 1 | Northwind Analytics | Open-source dashboards for product teams | Technical Product Lead | `Salary above your minimum`, then `Remote (within the UK)` |
| 2 | Fabrikam Security | Threat detection for small teams | Engineering Manager (AI Platform) | `Remote (within the UK)` |
| 3 | Contoso Data | Observability without the noise | Product Manager (Monitoring) | `Remote (within the UK)` |

1. Happy path: the digest above gives three rows. Companies are `Northwind Analytics`, `Fabrikam Security`, `Contoso Data`; no tagline appears in any cell.
2. Resend: the next day's digest repeats card 1 and adds a card for Tailwind Freight ("Delivery Lead", `Remote (within the UK)`). The Jobs tab holds four rows, and Northwind's `Times Seen` is 2.
3. Edge, regression guard: card 2's title ends in a bracket, "(AI Platform)". It keeps its full title and the location stays `Remote (within the UK)`. Fields are read separately, so the bracket cannot be mistaken for a location.
4. Error: a digest whose card has no title element is reported as unreadable by message id and reason. The other messages in the folder still produce their rows.

#### UAT Scenarios (BDD)
Scenario: Every card in a digest becomes a row
  Given a cached HTML-only Welcome to the Jungle alert advertising three jobs under a subject that names the first
  When Dan builds a workbook from the folder
  Then the Jobs tab holds three Welcome to the Jungle rows, one per card

Scenario: Company is the employer alone
  Given the card for Northwind Analytics with its tagline
  When Dan builds
  Then the row's Company is `Northwind Analytics` and the tagline is not part of it

Scenario: A resent job is one row seen twice
  Given two cached alerts, the second repeating the Northwind card
  When Dan builds
  Then Northwind appears once, with Times Seen 2 and First Seen from the earlier alert

Scenario: LinkedIn rows are untouched beside the new source
  Given a folder holding the LinkedIn fixtures and one Welcome to the Jungle alert
  When Dan builds
  Then every LinkedIn row is cell-for-cell what a LinkedIn-only build produces

Scenario: One unreadable alert does not stop the build
  Given a Welcome to the Jungle alert whose card has no title
  When Dan builds
  Then the alert's id is reported as unparsed with a reason, and every other message still produces its rows

Scenario: Role Family comes from the title
  Given the three sample cards
  When Dan builds
  Then each row's Role Family is the family its title classifies to, as for a LinkedIn advert

#### Acceptance Criteria
- [ ] AC-1: a digest of N cards gives N rows; the subject is not used to decide how many.
- [ ] AC-2: Company holds the employer only; the tagline is dropped.
- [ ] AC-3: a resend collapses on the dedup key; `Times Seen`, `First Seen` and `Last Seen` follow (DR-0009, build derives from the cache).
- [ ] AC-4: LinkedIn rows are unchanged, cell for cell.
- [ ] AC-5: an unreadable Welcome to the Jungle message is reported by id and reason and does not stop other rows; LinkedIn behaviour for an unreadable message is unchanged (DDD-10, contained for the new source).
- [ ] AC-6: the card's link is stored in `Advert Link` and never requested or committed (DDD-13, store the card link).
- [ ] AC-7: fixtures are synthetic reconstructions as in *Fixtures*.

#### Outcome KPIs
- Who: Dan. Does what: finds every card of a Welcome to the Jungle digest as a row. By how much: 100% of cards over the synthetic fixture (0 rows today), then 100% of cards in Dan's own dogfood run, which he inspects. Measured by: acceptance scenario over the synthetic fixture, and one run on real mail kept outside the repository. Baseline: 0 rows from this sender.
- Guardrail: LinkedIn rows differ in 0 cells.

#### Technical Notes
- Dependencies: US-01a (registry routing). OQ-01, OQ-02, OQ-04 and OQ-07 are answered (see the Open Questions table).
- Risk: location was identical on all 197 sampled cards, so the dedup key is effectively employer plus title and may merge two real adverts with one title (DDD-09, fuzzy key without salary). The error is invisible in the Sheet. Count title groups whose salary text differs in dogfood.
- Risk: DR-0010's Companies key is a parsed string. A Welcome to the Jungle employer spelled differently from LinkedIn's makes two Companies rows. Not solved here.
- Risk: the `es-*` class names are builder-generated and may change on a re-theme. Drift must produce a reported message, not wrong rows.
- Risk: the scan cost per message is unmeasured; DR-0020 asks for it to be measured in the first slice that scans, which is this one.

### US-02: The search yield stays truthful with a second source present

job_id: J-002 (know which alert searches earn their place)
Slice: slice-02-yield-stays-truthful. Estimate: 0.5 to 1 day. Release R2 (fetch and count), first in that release.

#### Problem
Dan tightens LinkedIn alerts by reading the per-search yield table. Welcome to the Jungle adverts carry no search term, so by DR-0015 rule 3 they would land in the `(no search term)` row and in the total, raising its `other` share and hiding which LinkedIn searches are noisy.

#### Who
Dan, after a build, deciding which LinkedIn search to edit.

#### Solution
The yield gives Welcome to the Jungle adverts their own labelled row and leaves every LinkedIn figure as it was. The decision is made: DDD-11 (per-source term-less row, accepted 2026-10-27) resolves OQ-05 (yield treatment). The row is labelled `(no search term) Welcome to the Jungle`, and LinkedIn's term-less row keeps its label.

### Elevator Pitch
Before: with Welcome to the Jungle rows in the cache the LinkedIn yield table would be wrong, and Dan could not tell.
After: run `harvest build --dry-run` → stderr shows the same per-search rows for LinkedIn as before, a separate `(no search term) Welcome to the Jungle` row with `unique` `-`, and a total equal to the Jobs row count.
Decision enabled: which LinkedIn search to tighten, unaffected by the new source.

#### Domain Examples
1. Cache holds four LinkedIn searches (invented: `agile coach in Examplestan`) and a three-card Welcome to the Jungle digest. The four LinkedIn rows equal their LinkedIn-only values; a new row shows found 3.
2. Welcome to the Jungle only (no LinkedIn): fewer than two named searches, so no block is printed, as DR-0015 rule 5 already says.
3. A LinkedIn alert with a garbled search line (term null) and a Welcome to the Jungle alert: two separate unparsed rows, one per source.

#### UAT Scenarios (BDD)
Scenario: LinkedIn search rows do not change
  Given a cache of four LinkedIn searches
  When Dan builds before and after a Welcome to the Jungle digest is cached
  Then every LinkedIn search row prints the same figures

Scenario: The new source has its own row
  Given a cached three-card Welcome to the Jungle digest and two or more LinkedIn searches
  When Dan runs a dry-run build
  Then a row labelled for Welcome to the Jungle shows found 3 and unique `-`

Scenario: The total still equals the Jobs rows
  Given both sources in the cache
  When Dan builds
  Then the `all searches` found equals the number of Jobs rows

Scenario: LinkedIn's own unparsed alerts stay separate
  Given a LinkedIn alert with no readable search line and a Welcome to the Jungle digest
  When Dan builds
  Then the two are different rows

#### Acceptance Criteria
- [ ] AC-1: LinkedIn rows' figures are identical with and without the new source cached.
- [ ] AC-2: the new source shows on its own row, `unique` `-`, never counted as "another search" in anyone's unique reckoning.
- [ ] AC-3: total found equals the Jobs row count; total `other` equals Jobs rows with Role Family `other`.
- [ ] AC-4: stdout and `--report` still carry no yield line.

#### Outcome KPIs
- Who: Dan. Does what: reads LinkedIn per-search figures unchanged after the second source is added. By how much: 0 differing figures across all LinkedIn rows. Measured by: acceptance scenario comparing the two builds. Baseline: figures as of the shipped DR-0015 behaviour.

#### Technical Notes
- Depends on US-01a (registry routing) for each row to carry its source, and on US-01b (HTML cards to rows) for rows to count. OQ-05 (yield treatment) is resolved by DDD-11; a refinement of DR-0015 rule 3 (term-less sightings in one row) is raised at this slice.
- The row label is 38 of the 40 characters the column holds.
- Reconciliation tests (Y4) from `search-yield-summary` are the oracle and stay unchanged for LinkedIn.

### US-03a: A day is recorded as harvested only when all its messages are cached

job_id: J-001 (capture every advertised job in one tracker)
Slice: slice-03a-coverage-integrity. Estimate: 0.5 to 0.75 day. Release R2 (fetch and count).

#### Problem
When the fetch loop sets a message aside as unsafe to cache (quarantine), it still records the day as fully harvested (P3). Dan then believes the day is complete and the message is never retried. This is silent loss with a clean ledger, and it applies to LinkedIn today. The part of DR-0022 (coverage commit) that stopped one source's days being absorbed into another's (rule 1) shipped in PR 13. What is left is rule 2 (commit only when every listed message is cached) and rule 3 (each source's descriptor owns the check that sets a message aside).

#### Who
Dan, running `fetch` by hand, or the 05:30 `update`, on a day that holds a message the check rejects.

#### Solution
A day is recorded as covered only if every message Gmail listed for it is in the cache. A message that is set aside leaves its day uncovered, the run names the message, and the next run reads the day again. The check belongs to each source's descriptor; LinkedIn's rules are unchanged. Gmail stays the only retention for a set-aside message.

### Elevator Pitch
Before: a LinkedIn message that is set aside still lets its day be recorded as harvested, and it is never retried.
After: run `harvest fetch --from 2026-10-14 --to 2026-10-14` on a day that lists one healthy LinkedIn alert and one too-short LinkedIn alert → the run stops with the too-short message's id and reason named, the healthy alert is in the cache, and `.cache/coverage.json` shows no interval for 2026-10-14.
Decision enabled: whether a day shown as covered can be trusted as complete.

#### Domain Examples
1. Happy path: 2026-10-14 lists two healthy LinkedIn alerts. Both are cached and the day is recorded with two messages.
2. Edge: 2026-10-14 lists one healthy alert and one whose body is too short. The healthy one is cached, the run names the short one, and the day is not recorded. After the short message is fixed or removed the next run covers the day.
3. Boundary: a quiet day (no mail listed) is still recorded as covered with zero messages.

#### UAT Scenarios (BDD)
Scenario: A set-aside message leaves its day uncovered
  Given Gmail lists a healthy alert and a too-short alert for 2026-10-14
  When Dan fetches that day
  Then the run names the too-short message and 2026-10-14 is not recorded as covered

Scenario: The healthy messages of that day are still cached
  Given the same day
  When the run stops
  Then the healthy alert is in the cache, so a retry reads only what is missing

Scenario: A day with every message cached is recorded
  Given Gmail lists two healthy alerts for 2026-10-14
  When Dan fetches that day
  Then the day is recorded as covered with two messages

#### Acceptance Criteria
- [ ] AC-1: no day is recorded as covered while any message listed for it is not in the cache (restores DR-0002, coverage intervals, and applies to LinkedIn).
- [ ] AC-2: the run names each set-aside message by id and reason.
- [ ] AC-3: each source's own checks decide whether its messages are set aside; LinkedIn's thresholds and rules are unchanged.
- [ ] AC-4: a quiet day is still recorded as covered with zero messages.

#### Outcome KPIs
- Who: Dan. Does what: trusts a covered day to be complete. By how much: 0 days recorded as covered with a listed message missing from the cache. Measured by: acceptance scenario, and a count of listed ids against cached records in the dogfood fetch. Baseline: any set-aside message commits its day today.

#### Technical Notes
- Behaviour change for LinkedIn fetching (not LinkedIn rows), accepted with DR-0022: a LinkedIn alert that is too short or has no advert link now stops the run where before it was logged and skipped. Under DR-0016 (update owns the sequence) that stops `update` before the build.
- Risk: a persistent bad message wedges its day and the morning run (R-3 below in DESIGN). An operator escape is deferred to DISTILL or DELIVER.
- Dependencies: none upstream; rule 1 shipped. The first RED acceptance test is the set-aside scenario.

### US-03b: A Welcome to the Jungle message with only HTML is fetched into the cache

job_id: J-001 (capture every advertised job in one tracker)
Slice: slice-03b-html-only-fetch. Estimate: 0.5 to 0.75 day. Release R2 (fetch and count).

#### Problem
`fetch` knows one sender, and every Welcome to the Jungle message is HTML only. The Gmail reader refuses a message with no plain-text part, so a fetch of the new sender stops with an error before anything is cached. The sanity check that sets truncated mail aside is built for LinkedIn (body length and an advert link), and the HTML is always over the length limit, so it can say nothing useful about a digest.

#### Who
Dan, running `fetch` by hand for the first time against the new sender.

#### Solution
`fetch --source <the new id>` fetches the sender's mail, keeps the HTML as the message body (DR-0019, HTML read path), and judges the message by its own check, which looks at card structure and not length. Coverage for the new source is recorded beside LinkedIn's without changing it.

### Elevator Pitch
Before: a fetch of Welcome to the Jungle mail stops with an error, and nothing reaches the cache.
After: run `harvest fetch --source wttj --from 2026-10-09 --to 2026-10-09` → stdout prints `harvest fetch: <day>..<day> — <n> message(s)` for the day, no `quarantined` line for a healthy digest, and the cache holds the message.
Decision enabled: whether to trust this source in the scheduled run.

#### Domain Examples
1. 2026-10-09 has one digest of three cards. It is cached; the line reads `... — 1 message(s)`.
2. A day with no Welcome to the Jungle mail is committed as covered with `0 message(s)`, as for LinkedIn.
3. A digest in which a card has no title is set aside, reported by id and reason, and its day is not recorded as covered.

#### UAT Scenarios (BDD)
Scenario: A healthy HTML-only digest is cached
  Given Gmail holds one Welcome to the Jungle digest on 2026-10-09 with no plain-text part
  When Dan fetches that day for the new source
  Then the message is in the cache and the day is covered with one message

Scenario: LinkedIn coverage is untouched
  Given LinkedIn is covered through 2026-10-24
  When Dan fetches the new source for the same days
  Then LinkedIn's intervals are byte-identical afterwards

Scenario: A quiet day is covered, not an error
  Given no Welcome to the Jungle mail on 2026-10-12
  When Dan fetches that day
  Then the day is covered with zero messages

Scenario: A digest with a broken card is not mistaken for a covered day
  Given a Welcome to the Jungle digest in which one card has no title
  When Dan fetches its day
  Then the message is reported as set aside and the day is not recorded as fully harvested

Scenario: The new sender matching nothing is named
  Given the mailbox has no mail from the new sender
  When Dan fetches
  Then the run refuses and names the sender, as the LinkedIn probe does

#### Acceptance Criteria
- [ ] AC-1: a healthy HTML-only digest is cached and its day committed.
- [ ] AC-2: LinkedIn's coverage and cache are unchanged by a second-sender fetch (guard for DR-0022 rule 1, shipped in PR 13).
- [ ] AC-3: a digest is judged on its cards, not its length; a message with no readable card, or a card missing its employer or title, is set aside and its day stays uncovered.
- [ ] AC-4: a LinkedIn record is cached exactly as before (same fields, no HTML added).
- [ ] AC-5: a real run on Dan's mailbox for the earliest available days shows each cached digest parses to its cards (US-01b, HTML cards to rows).

#### Outcome KPIs
- Who: Dan. Does what: finds every Welcome to the Jungle message in Gmail for the window present in the cache. By how much: 100% of listed messages cached or reported. The volume is unreconciled (about 10 messages in 45 days per the discovery brief; 100 messages in the spike's re-read of the same query), so no absolute count is claimed. Measured by: fetch lines plus a count of cached records from the sender. Baseline: 0.

#### Technical Notes
- Depends on US-03a (coverage integrity), US-01b (HTML cards to rows) and US-02 (yield stays truthful). Quarantine and coverage are decided in DR-0022.
- Live Gmail is used in the dogfood step only. Tests use the Gmail loopback fake with a synthetic HTML-only payload. The mailbox is personal data.
- Whether the neither-part refusal keeps its code is left to DISTILL (existing tests assert it).

### US-04: The 05:30 update brings both sources into the Sheet

job_id: J-003 (have the tracker current without attention)
Slice: slice-04-morning-update-brings-both. Estimate: 1 to 1.5 days. Release R3 (unattended).

#### Problem
`harvest update` is wired to LinkedIn only. A second source needs its own range, and a source with no ledger makes the planner refuse (`update.no-baseline`). A naive change would make the 05:30 run fail every morning, or fetch one source and build a Sheet with a gap in the other.

#### Who
Dan, asleep, with the LaunchAgent firing.

#### Solution
`update` plans every source first, then fetches each registered source in turn, builds only if every fetch succeeded, and reports per source. `--from` overrides every source's start day. The first run for a new source needs an explicit start day. This is decided: DDD-12 (`update` loops every source) and DDD-17 (a source's failure blocks the Sheet build), both accepted 2026-10-27, resolve OQ-08 (`update` and a second source).

### Elevator Pitch
Before: the morning run never brings Welcome to the Jungle jobs into the Sheet.
After: run `harvest update --dry-run` → stdout names each source with the range it would fetch and the uncovered days (for example `would fetch 2026-10-09..2026-10-25, 17 uncovered day(s)`), then the build preview; run `harvest update` → the closing line reports the days fetched and that the Sheet was built, and the new adverts are in the Jobs tab.
Decision enabled: whether to leave the schedule alone or run something by hand.

#### Domain Examples
1. Both sources covered through yesterday; new mail in each. The run fetches both, builds, and the Sheet gains rows from both.
2. Only Welcome to the Jungle has nothing new. The run says so for that source and still builds.
3. First morning after release: no Welcome to the Jungle ledger. Without `--from` the run refuses before fetching anything, naming the source and the fix.
4. LinkedIn fetch succeeds, Welcome to the Jungle fetch fails. No build runs, exit 1, the failure names the source and stage, and LinkedIn's committed days are kept.

#### UAT Scenarios (BDD)
Scenario: One run brings in both sources
  Given both sources have new mail since yesterday
  When the scheduled update runs
  Then the Sheet holds the new adverts from both and the run reports success

Scenario: A failure in either source stops the build
  Given the Welcome to the Jungle fetch fails
  When the update runs
  Then no build happens, the exit is 1, and the failure names the source

Scenario: A new source with no history is explained, not guessed
  Given no ledger exists for the new source and no start day is given
  When the update runs
  Then it refuses before any fetch, names the source and says to give a start day

Scenario: A preview never fetches
  Given both sources have uncovered days
  When Dan runs the update with `--dry-run`
  Then each source's range and uncovered days are printed and no Gmail call or write is made

Scenario: LinkedIn alone still works
  Given only the LinkedIn ledger exists and the new source is not yet seeded
  When the update runs with a start day for the new source
  Then both sources are fetched, the new one from the start day given

Scenario: An unseeded source is flagged before the first morning
  Given only the LinkedIn ledger exists
  When Dan asks `harvest status`
  Then it warns that the daily update would refuse and names the unseeded source

#### Acceptance Criteria
- [ ] AC-1: a successful run fetches every registered source before one build.
- [ ] AC-2: any source's failure or partial fetch exits 1 and skips the build (DR-0016 fail closed).
- [ ] AC-3: a source with no ledger and no start day refuses before any fetch, naming the source.
- [ ] AC-4: `--dry-run` holds no fetch capability and writes nothing, per source.
- [ ] AC-5: the real 05:30 run after release adds Welcome to the Jungle rows with no manual step (observed once by Dan).
- [ ] AC-6: `harvest status` and `install` warn when any fetchable source has no baseline, naming it (the current warning checks LinkedIn only).
- [ ] AC-7: the "no baseline" refusal text names the source; today it names none.

#### Outcome KPIs
- Who: Dan. Does what: starts the day with Welcome to the Jungle adverts already in the Sheet. By how much: 7 of 7 mornings in the first fortnight with no manual command for either source. Measured by: the log under `.cache/logs/` and the Sheet's `Last Seen` for the new source. Baseline: 0 of 7.
- Guardrail: LinkedIn rows added per day unchanged.

#### Technical Notes
- Depends on US-03b (HTML-only fetch). OQ-08 (`update` and a second source) is resolved by DDD-12 (accepted); this was DR-0016's own revisit trigger, and a refinement of DR-0016 (update owns the sequence) is raised at this slice.
- Consequence of DDD-17 (a source's failure blocks the Sheet build): a Welcome to the Jungle template change stops the LinkedIn rows for that morning too. Accepted by the human; the fetch-time check is meant to catch drift before the build.
- Existing update acceptance tests that assert the current dry-run line will change; DESIGN's deferred list names this.
- The scheduled job runs whatever the checkout holds when it fires (DR-0018), so this slice merges to `main` only when its acceptance tests pass. Release R3 (unattended) ends with a human review stop.

### US-05: A stated salary appears in the Sheet

job_id: J-001 (capture every advertised job in one tracker)
Slice: slice-05-salary-where-stated. Estimate: 0.25 to 0.5 day. Release R1 (rows offline) by the human's cut; still separable.

#### Problem
Some cards state a salary and Dan wants it in the row to judge a role without opening the email. Six forms occur across 197 sampled cards: absent (154), `Salary above your minimum` (7), `Salary: $NNN-NNNK` (22), a sterling range `£NNN-NNNK` (10), a single sterling figure `£NNNK` (2) and a euro range `€NNN-NNNK` (2). The existing parser reads pounds only, and the annual columns carry no currency.

#### Who
Dan, triaging new rows in the Sheet.

#### Solution
Salary is always its own line on the card, never joined to the location. A card with two lines has salary first and location second; a card with one line has location only. The extractor reads a stated sterling salary into the annual columns and leaves other forms blank. DDD-14 (sterling only, raw salary text kept on the row, not in the key) and the DISCUSS recommendation for OQ-03 (non-GBP salary) agree.

### Elevator Pitch
Before: salaries on Welcome to the Jungle cards are lost.
After: run `harvest --in <folder> --out welcome.xlsx` → a `£118K` card shows 118000 in `Min Salary (annual)` and `Max Salary (annual)`; a `£90-110K` card shows 90000 and 110000; `$`, `€` and `above your minimum` cards show both cells blank.
Decision enabled: whether a role clears Dan's pay floor without opening the email.

#### Domain Examples
1. `£118K` gives min 118000, max 118000.
2. `£90-110K` gives min 90000, max 110000.
3. `$229-258K`, `€100-110K` and `Salary above your minimum` give blanks, and the row still exists.
4. A title containing a number such as "Head of Delivery 2" is not read as a salary.

#### UAT Scenarios (BDD)
Scenario: A single sterling figure
  Given a card stating £118K
  When Dan builds
  Then both annual cells read 118000

Scenario: A sterling range
  Given a card stating £90-110K
  When Dan builds
  Then the annual cells read 90000 and 110000

Scenario: Another currency is not guessed
  Given cards stating $229-258K and €100-110K
  When Dan builds
  Then both rows exist with the annual cells blank

Scenario: No figure, no cell
  Given cards stating nothing and "Salary above your minimum"
  When Dan builds
  Then the annual cells are blank

Scenario: Location is kept whether or not a salary is stated
  Given one card stating £118K and Remote (within the UK), and one card stating only Remote (within the UK)
  When Dan builds
  Then both rows show Remote (within the UK) in Location

#### Acceptance Criteria
- [ ] AC-1: `£NNNK` and `£NNN-NNNK` fill the annual columns.
- [ ] AC-2: any other currency or phrase leaves them blank and never drops the row.
- [ ] AC-3: salary text never changes the Job or Company cell, or the dedup key.
- [ ] AC-4: the salary line is never read as the location, and the location is never lost when a salary is present.

#### Outcome KPIs
- Who: Dan. Does what: sees stated sterling salaries without opening the email. By how much: every sterling salary in a fixture of the four observed forms appears (100%). Measured by: acceptance scenario. Baseline: 0.

#### Technical Notes
- Depends on US-01b (HTML cards to rows), because the card reader comes from it. OQ-03 (non-GBP salary) stands as recommended and is agreed by DDD-14.
- The earlier note that salary shared a boundary question with US-01 is withdrawn: salary is a separate line, so there is no shared boundary.
- Fixture: one synthetic card per salary form (six).

---

## Wave: DISCUSS / [REF] Acceptance Criteria Summary

Embedded per story above. Every Elevator Pitch "After" names a real command. After the 2026-11-04 revision no acceptance criterion waits on an open human decision. The former pending items are answered: employer method (OQ-01, HTML spike), unreadable card (OQ-07, DDD-10 contained for the new source), and quarantine and coverage (OQ-06, DR-0022). All acceptance criteria are written as observable behaviour; none names an HTML element, a function or a file. The method belongs to DESIGN.

## Wave: DISCUSS / [REF] Outcome KPIs

| # | Who | Does what | By how much | Baseline | Measured by | Type |
|---|---|---|---|---|---|---|
| 1 | Dan | Finds each Welcome to the Jungle card as a Jobs row | 100% of cards | 0 | acceptance over the synthetic fixture; Dan's dogfood run on real mail, inspected | leading |
| 2 | Dan | Loses no Welcome to the Jungle message silently | 0 messages neither cached nor reported | not measurable today | fetch lines vs cache count | leading |
| 3 | Dan | Reads unchanged LinkedIn rows and yield | 0 differing cells or figures | current | acceptance comparison | guardrail |
| 4 | Dan | Sees one row per advert after resends | 0 duplicates in a real fortnight of mail (volume unreconciled; the earlier "10 messages" is not relied on) | n/a | Jobs rows vs distinct (company, title, location) | leading |
| 5 | Dan | Starts the day with both sources in the Sheet | 7 of 7 mornings, no manual command | 0 of 7 | `.cache/logs/`, Sheet `Last Seen` | lagging |

North star: KPI 2, no silent loss, because it is the failure Dan distrusts most (persona). Smell test: all five have a baseline and are measurable with existing output; none needs new instrumentation, except KPI 4, which needs a one-off count over the Sheet.

## Wave: DISCUSS / [REF] Definition of Done (9 items)

1. Every acceptance scenario of the story passes, and was seen failing first.
2. `npm test` and `npm run check:arch` pass; `src/core` has no `node:` import.
3. LinkedIn output is cell-for-cell unchanged (guardrail KPI 3).
4. Mutation testing runs on the nightly-delta strategy (project CLAUDE.md) and surviving mutants in changed code are examined.
5. The new behaviour is pinned by its own acceptance test, which fails if the behaviour is deleted.
6. A real-data dogfood step ran (Dan, on unredacted mail) and found nothing the fixture hid.
7. No raw body, token or tracking link in any committed file (fixtures, tests, docs, logs).
8. Docs that go stale are corrected in the same slice: `docs/reference/cli.md`, `docs/how-to/run-update-on-a-schedule.md` (not read in this wave), `docs/product/architecture/brief.md` (section 1 says other sources are out of scope; section 5 ports table), the README design table.
9. Reasoning is recorded where the next reader looks: a decision record for any changed contract (candidates: `harvest()` through the registry; the quarantine rule; yield per source; `update` over several sources).

## Wave: DISCUSS / [REF] DoR Validation

Revision note, 2026-11-04: the table below was written before the revision and is kept as history. It is not re-asserted. The stories were split (US-01a, US-01b, US-03a, US-03b), acceptance criteria and examples changed, and a reviewer must re-validate each item. Scenario counts now: US-01a 3, US-01b 6, US-02 4, US-03a 3, US-03b 5, US-04 6, US-05 5.

| # | Item | Result | Evidence |
|---|---|---|---|
| 1 | Problem in domain language | PASS | each story opens with Dan's situation and pain (US-01 digest to rows: subject names one job, body carries three) |
| 2 | Persona specific | PASS | `dan-job-seeker`; a named operator with a 05:30 schedule |
| 3 | 3+ domain examples with real-shaped data | PASS | 3 to 4 per story; names are invented to match observed shapes, because the originals are personal data |
| 4 | UAT 3 to 7 scenarios | PASS | US-01: 7, US-02: 4, US-03: 5, US-04: 5, US-05: 4 |
| 5 | AC derived from UAT | PASS | each AC maps to a scenario |
| 6 | Right-sized | PASS, with a note | each slice at most 1 day; US-01 depends on a half-day spike if the human takes OQ-01 |
| 7 | Technical notes | PASS | constraints, risks and dependencies per story; P1 to P4 recorded |
| 8 | Dependencies resolved or tracked | PASS (tracked) | OQ-01, OQ-03, OQ-04, OQ-05, OQ-06, OQ-07, OQ-08 are open and owned by the human. Marked ACs depend on them. |
| 9 | Outcome KPIs measurable | PASS | KPI table above |
| + | JTBD traceability (`job_id`) | PASS | J-001, J-002, J-003 exist in `docs/product/jobs.yaml` |
| + | Elevator Pitch, real entry point | PASS | all five name a `harvest` command |
| + | No `@infrastructure`-only slice | PASS | every slice has a user-visible output; the registry wiring is a precursor inside US-01, not a slice |

Requirements completeness was not scored numerically. Functional, non-functional (no silent loss, LinkedIn unchanged, no personal data) and business-rule requirements (D-03 to D-09) are each covered. The honest gap is the part of each story that waits on an open question.

Per-wave peer review: not run (optional per the skill; the consolidated review is at the end of DISTILL). Triggers fired by `ask-intelligent`: compliance (the ACs mention personal data and redaction), which suggests `journey-deep-dive`. No menu is rendered here; the caller decides.

## Wave: DISCUSS / [REF] Upstream Contradictions

| # | Record | Says | Code or evidence says |
|---|---|---|---|
| C-1 | DR-0006 rules 2 and 5; D-14 and D-15 marked LOCKED in the job-alert-harvester delta | `harvest()` is source-agnostic; unmatched messages are reported | `harvest()` calls the LinkedIn extractor directly and the unmatched bucket is never reported by the build (P1, P2) |
| C-2 | Spike finding F5 (plain text is the parse target) | no HTML parser needed | true for LinkedIn. Resolved for this sender: F5 does not carry over, because the messages have no plain-text part. An HTML read path (DR-0019) and a way to scan HTML in `src/core` (DR-0021) are accepted. |
| C-3 | DR-0015 rule 3 and the Y4 reconciliation | every term-less sighting is one `(no search term)` row; the total equals the Jobs rows | a second source with no terms inflates that row (US-02) |
| C-4 | DR-0003 truncation check (job-alert-harvester delta Q5) | quarantine protects against truncated payloads | the check is LinkedIn-shaped, and a quarantined message still lets the day commit (P3) |
| C-5 | DR-0009 Exceptions | a source with no stable id makes `Times Seen` meaningless for it | Welcome to the Jungle appears to have none; the fuzzy key must be stable (US-01 technical notes) |
| C-6 | DR-0016 decisions 1 and 6 | `update` plans one source's range | named as a revisit trigger by DR-0016 itself (US-04) |
| C-7 | DISCUSS premise: coverage is "already keyed by `source`" | the ledger merge ignored `source` (`src/core/coverage.mjs:54-71`) | Resolved: DR-0022 rule 1 shipped in PR 13. |
| C-8 | P3: a fetch logs a quarantine and commits the day | for real messages the HTML-only refusal in `toMessage` comes first (`gmail-message.mjs:40`) | Resolved in the revised P3. |

Where a decision record and the code disagree, the code is current truth and the record is the stated intent. Nothing was back-patched. C-1 is resolved by DR-0023 (registry routing) and C-4 by DR-0022 (coverage commit), both accepted.

## Wave: DISCUSS / [REF] Changed Assumptions

Added by the 2026-11-04 DISCUSS revision, as the nWave back-propagation rule requires. Each row quotes the original (verbatim, with its location before this revision) and its replacement. Source of each change: `design/upstream-changes.md` (U-1 to U-15, named in the first column) and the accepted records DR-0019 (HTML read path), DR-0020 (cache form), DR-0021 (HTML scanning), DR-0022 (coverage commit) and DR-0023 (registry routing).

| Change | Original | Replacement |
|---|---|---|
| U-1 (messages have no plain text), `slices/slice-01-digest-to-rows.md:12` | "Disproves: that the plain-text rendering is enough to recover, per card, the employer alone, the title, and the location." | The failure case already held: all 100 sampled messages are a single HTML part. The slice starts from HTML. The hypothesis is that the card fields are positionally stable, so a fuzzy key from them is stable across resends (slice 01b). |
| U-2 (US-01 method), `feature-delta.md:256` | "AC-2: Company holds the employer only (pending OQ-01, HTML spike, for the method)." | "AC-2: Company holds the employer only; the tagline is dropped." No pending mark. The method is DESIGN's. |
| U-2, `feature-delta.md:213` (example 1) | "`[ Northwind Analytics Open-source dashboards for product teams \| Technical Product Lead Salary above your minimum Remote (within the UK) ]`" | Three separate fields per card in a table. The fused line was the connector's rendering and does not exist in the cache. |
| U-2, `feature-delta.md:215` (example 3) | "a card whose title ends in a bracket, "(AI Platform)", both keep their full title; the bracket is not read as a location." | Kept as a regression guard only. The location is its own field. |
| U-2, `feature-delta.md:264` (KPI 1) | "100% of cards (3 of 3 in the sample; 0% today)" | 100% of cards over the synthetic fixture, then in Dan's dogfood run. |
| U-3 (salary), `slices/slice-05-salary-where-stated.md:12` | "Disproves: that the four observed salary forms can be told apart reliably from the plain text." | Six forms; salary is always its own line; one line means location only, two lines mean salary then location. Estimate 0.25 to 0.5 day. |
| U-3, `feature-delta.md:517` | "A title/salary/location run on one plain-text line makes this the second consumer of the same boundary question as US-01 (OQ-01, HTML spike)." | Deleted. There is no shared boundary question. The dependency on US-01b (HTML cards to rows) stays because the card reader comes from it. |
| U-3, `slices/slice-05-salary-where-stated.md:9` | "It shares the title, salary and location boundary with slice 01, so it is cheaper after that boundary is understood." | It is cheaper because salary is a separate line. |
| U-4 (C-2), `feature-delta.md:577` | "true for LinkedIn; unverified for this sender, whose plain text merges fields (OQ-01)" | F5 does not carry over. This sender needs an HTML read path and an HTML scanner in core. |
| U-4, `feature-delta.md:61` | "Whether F5 carries over is the riskiest unknown in the feature. It is OQ-01 (HTML spike)." | Answered: it does not. OQ-01 is closed. |
| U-5 (OQ-01), `feature-delta.md:88` | "Is the plain text enough to split company from tagline and title from location, and does the HTML hold a job id or a direct advert link? Only one body was read, plain text only." | Answered by the spike. No plain text. Fields are separable positionally. No job id and no direct link; the link is an opaque click-tracking token. |
| U-6 (OQ-02), `feature-delta.md:89` | "Decide only after OQ-01. Prefer a structured form over raw HTML if the spike allows." and "Keep raw HTML (about 60 to 73 KB a message, roughly 1 to 2 MB a year at this volume; the personal-data cost is the larger concern)." | DR-0020 (accepted) keeps the raw HTML. The size is 42,984 to 64,847 characters a message (spike). The yearly figure is withdrawn because volume is unreconciled (OQ-09, backfill depth). |
| U-7 (OQ-04), `feature-delta.md:91` | "Store whatever link the card carries, so the row is actionable. Never commit it. Re-check after OQ-01." | Re-checked and kept. The HTML holds only a per-card click-tracking URL of about 1,100 characters. No code may request it. DDD-13 (accepted) stores it. |
| U-9 (P3), `feature-delta.md:56` | "Fetching it today would log a quarantine line, cache nothing, and mark the day covered: silent loss with a clean ledger." | For real messages the fetch first stops with an error from the HTML-only refusal. The commit-after-quarantine defect stands for any message that reaches the check, LinkedIn included. |
| U-10 (US-03 AC-4), `feature-delta.md:385` | "AC-4: the truncation check is the descriptor's, not LinkedIn's (shape decided in DESIGN)." | Behavioural wording in US-03a and US-03b: each source's own checks decide; a digest is judged on its cards, not its length. |
| U-10 (US-03 AC-3), `feature-delta.md:384` | "AC-3: no day is committed as covered while one of its messages was set aside without being reported." | "no day is recorded as covered while any message listed for it is not in the cache" (US-03a). Accepted with DR-0022; it changes LinkedIn fetching, not LinkedIn rows. |
| U-12 (volume), `feature-delta.md:96` | "From the earliest Welcome to the Jungle message still in Gmail (about 45 days, about 10 messages, were seen)." | Start from the earliest available, after volume is reconciled. The spike re-read 100 messages (197 cards) from the same query. Unreconciled. |
| U-13 (fixtures), `feature-delta.md:142` | "A committed fixture is made from a real message by: replacing every URL with `https://example.invalid/<n>`; removing unsubscribe and manage-notification tokens;" | A committed fixture is a synthetic reconstruction of the card structure with invented text, never a redacted copy. The ban on real bodies, tokens and links stays. |
| U-14 (D-10), `feature-delta.md:78` | "Slices: five, in this order: US-01 digest to rows, US-02 yield stays truthful, US-03 fetch into the cache, US-04 morning update brings both, US-05 salary where stated" | Seven slices (01a, 01b, 02, 03a, 03b, 04, 05) in three releases (D-13, release cut). |

### Resolved by accepted records (DESIGN text unchanged)

- U-8 (coverage already per source): the ledger-merge defect is fixed by DR-0022 rule 1 (PR 13). US-03 no longer carries it; slice 03a holds rules 2 and 3 only.
- U-11 (OQ-06 coverage and cache per sender, OQ-07 unreadable card, OQ-08 `update` and a second source): resolved by DR-0022, DR-0023 and DDD-12. See the Open Questions table.
- U-15 (stale documents): still to be corrected at delivery. Definition of Done item 8 (docs corrected in the same slice) already names them; the list in DESIGN's open questions is the fuller one.

## Wave: DISCUSS / [REF] Handoff to DESIGN

Superseded for the open items: the 2026-11-04 DISCUSS revision (see *Changed Assumptions*) answers them. The paragraph below is the original handoff.

Hand over this file, `slices/`, `docs/product/jobs.yaml`, `docs/product/personas/dan-job-seeker.yaml` and `docs/product/journeys/morning-update.yaml`. DESIGN should settle OQ-02 (cache holds HTML?), OQ-05 (yield treatment), OQ-06 (coverage and cache per sender), OQ-08 (`update` and a second source) and the shape of the descriptor-owned truncation check. The human owns OQ-01 (HTML spike), OQ-03 (non-GBP salary), OQ-04 (Advert Link), OQ-07 (unreadable card), OQ-09 to OQ-12 (backfill depth, further spikes, Sources tab, source naming).

---

# DESIGN wave (application scope, PROPOSE mode)

Doc type: Reference plus Explanation. Author: Morgan (solution architect). Date: 2026-10-26. Paradigm: functional (project CLAUDE.md). Nothing under `src/` or `tests/` was written and nothing was committed. Every verdict below is PROPOSED or OPEN: the human decides. The DISCUSS sections above are unchanged; changes to them are in `design/upstream-changes.md`. Resolved by DISCUSS revision (2026-11-04): the DISCUSS sections now apply that file; see *Changed Assumptions*. This DESIGN section is otherwise unedited.

Not run: the density resolver, `nwave-ai outcomes check-delta` (no shell; run it before DISTILL), telemetry events, any code. The ledger defect in the first contradiction below was found by reading and is not executed. Per-wave peer review was not run; two of its triggers apply (a contested record on cache form, and personal data now held as raw HTML), so the human may want it.

## Wave: DESIGN / [REF] Prior Wave Consultation

- ✓ `feature-delta.md` DISCUSS sections (premise checks P1 to P4, locked decisions, OQ-01 to OQ-12, US-01 to US-05, upstream contradictions, handoff)
- ✓ `slices/slice-01` to `slice-05`
- ✓ `spike/findings.md` and `spike/wave-decisions.md` (verdict PARTIAL)
- ✓ `docs/product/architecture/brief.md` sections 1 to 17
- ✓ `docs/product/jobs.yaml` (J-001 to J-003 read in part), ✓ `docs/product/journeys/morning-update.yaml` (steps 1 and 2 read)
- ✓ DR-0001, DR-0002, DR-0003, DR-0006, DR-0009, DR-0013, DR-0015, DR-0016 (read in full)
- ◐ DR-0004, DR-0007, DR-0010, DR-0014, DR-0018 (frontmatter and Context only)
- ✓ code: `gmail-message`, `slim`, `harvest`, `parse-linkedin`, `dedup`, `search-yield`, `update-plan`, `gmail-query`, `coverage`, `install-plan` (lines 68-107), `sources/registry`, `sources/linkedin`; adapters `gmail-api-source`, `message-cache`, `json-message-reader`, `ledger-store`; `cli/harvest.mjs` (lines 60-629), `cli/fetch-loop`, `cli/update`; `package.json`, `.dependency-cruiser.cjs`
- ⊘ `docs/product/personas/dan-job-seeker.yaml`, `docs/reference/cli.md`, `docs/how-to/run-update-on-a-schedule.md`, `tests/` bodies (not read; test coverage claims below come from grep only)
- ⊘ `.cache/` (personal data, never read)

No HTML parser exists in the project: `package.json` has one runtime dependency, `xlsx`, imported only by two adapters, and `src/` has no HTML handling.

## Wave: DESIGN / [REF] Contradictions Found

Where a record or report and the code disagree, the code wins and the line is cited. None is resolved by me: each needs the human or the product owner.

| # | Statement | Code says | Consequence |
|---|---|---|---|
| K-1 | DISCUSS line 59: coverage is "already keyed by `source`"; US-03 AC-2: LinkedIn coverage unchanged by a second-sender fetch | The ledger merge ignores `source`: `src/core/coverage.mjs:61-71` (`mergeIntervals`) and `:54-58` (`mergeTwo` keeps the first interval's source and sums counts); `src/adapters/ledger-store.mjs:62` merges every source together on commit. No test commits a second source through the store (tests seed other sources by writing the file). | A second source's commit would be absorbed into LinkedIn's interval or extend its `to`, claiming an unfetched LinkedIn day as covered: silent loss. Blocks slice 03. Not executed. |
| K-2 | DISCUSS and spike F5: plain text is the parse target | The messages have no `text/plain` part; `toMessage` refuses with `gmail.missing-plaintext-body` (`src/core/gmail-message.mjs:37-41`) | An HTML read path is needed first. |
| K-3 | P3: a W2tJ fetch would "log a quarantine line ... and mark the day covered" | For real messages `source.read` throws before `slim` is reached (`gmail-api-source.mjs:131` calls `toMessage`) | The first failure is a fetch error, not a quarantine. The quarantine-commits-the-day defect (`fetch-loop.mjs:62-73`) is real for any message that reaches `slim`. |
| K-4 | DR-0006 rule 3: the dedup key strategy is the descriptor's | The LinkedIn descriptor's `dedupKey` reads `rawJob.id` (`sources/linkedin.mjs:16`), but rows carry no `id`; the parser writes `dedupKey` itself (`parse-linkedin.mjs:134`). The descriptor field is never called. | The working precedent is "the extractor emits the key". The descriptor field is dead for LinkedIn. |
| K-5 | Brief section 4 and DR-0006 rules 2 and 5: the registry routes messages and the build is source-agnostic | `harvest()` calls `extractJobs` directly (`harvest.mjs:198`) and holds `SOURCE = 'LinkedIn'` (`harvest.mjs:11,123,159`) | Same as DISCUSS P1 and P2; confirmed. |
| K-6 | DISCUSS OQ-09: about 10 messages in 45 days | The spike re-read 100 messages from the same query (`findings.md`, Method) | Volume unreconciled; changes cache size and backfill. |
| K-7 | DISCUSS OQ-02: 60 to 73 KB a message | Spike: 42,984 to 64,847 characters, measured on the HTML | I use the spike figure. |
| K-8 | `update.no-baseline` text: "run harvest fetch --from <day> first" | `src/cli/update.mjs:5` names no source | With two sources the message is ambiguous. |
| K-9 | Install status warns when the daily update "would refuse" | `install-plan.mjs:74-77` checks one source (`DEFAULT_SOURCE`, `cli/harvest.mjs:609`) | An unseeded second source would not be warned about. |

## Wave: DESIGN / [REF] Quality Attributes and Constraints

Taken from brief section 8, unchanged. Integrity (no silent loss) is dominant; testability and maintainability high; reliability high; confidentiality medium; performance low. One operator, so no team-boundary conflict (Conway's law check: none). Style stays pure core / imperative shell, a modular monolith with dependency inversion: no style change is proposed. Simpler alternatives rejected for the new parts are listed per fork below.

## Wave: DESIGN / [REF] Fork Proposals

Each fork: options with one-line trade-offs, then the recommendation. All recommendations are PROPOSED. Detail for the first five is in the draft decision records.

Status 2026-10-27: the human accepted every recommendation below. The Decisions table carries the verdicts.

**Fork 1: how an HTML-only message is carried** (DR-0019 on the HTML read path)
- 1A. Add an optional `htmlBody` to the record; `toMessage` keeps `plaintextBody` when a text part exists and otherwise takes the HTML part; refuse only when neither exists. LinkedIn records stay byte-identical. Contract change is additive.
- 1B. Replace both fields with `body` plus a `bodyKind` the descriptor declares. Needs a migration of the existing cache or two readers, and a descriptor-declared kind is the shape field DR-0006 rule 1 rejects.
- 1C. Convert HTML to text in `toMessage` and keep `plaintextBody`. That is the connector's lossy conversion that fused fields, and it is an HTML parser anyway.
- Recommend 1A.

**Fork 2: cache form (OQ-02, cache holds HTML?)** (DR-0020 on the cache form)
- 2A. Keep the raw HTML as `htmlBody`; the build re-parses. Costs about 43 to 65 KB a message (about 5 MB per 100) and holds per-recipient unsubscribe and click tokens at rest, as the LinkedIn bodies already hold tracking parameters. Re-parse of history stays possible.
- 2B. Cache only extracted cards plus a template signature (the spike's lean). Small, no tokens. The parse is frozen at fetch time, which DR-0001 options 3 and 4 reject, and unknowns the spike left open (logo hash stability, older templates) cannot be revisited.
- 2C. Raw HTML with link and image values stripped at cache time. Less personal data, but it rewrites the source on the fetch path and loses the link, so the Advert Link falls to blank.
- Recommend 2A. Open: this is the human's call (OQ-02).

**Fork 3: reading HTML in a pure core** (DR-0021 on HTML scanning)
- 3A. A small scanner in `src/core` for known templates: closed entity table, comments and style bodies ignored, unknown entity or unbalanced tag is a refusal, not a guess. No new dependency. Risk is owning tokenizer edge cases (Stripo templates carry Outlook conditional comments); property tests with the existing `fast-check` mitigate.
- 3B. A library (`parse5` or `htmlparser2`; I believe both MIT, from memory, not verified: no shell). Cognitive load tax: the project's second runtime dependency, which would sit in a process holding Gmail and Sheets credentials, and no dependency-cruiser rule yet governs npm packages in core.
- 3C. Parse at the adapter edge and cache the structured result. Still needs a parser, and forces 2B.
- Recommend 3A, with a stated trigger to adopt 3B: a second HTML-only sender, or the first scanner defect found in dogfood.

**Fork 4: quarantine and drift** (DR-0022 on the coverage commit)
- 4A. A quarantined message blocks its day for every source (the loop refuses before committing, naming the ids), and the screen is the descriptor's. Restores DR-0002's rule that an interval is written only when every listed id is cached. A bad message wedges its day and stops `update` until fixed.
- 4B. Apply the block to the new source only. Avoids touching LinkedIn fetching but needs a per-source policy, which is the shape-field smell.
- 4C. Commit the day, keep the payload under `.cache/quarantine/`, report loudly. Nothing is "lost" but coverage claims a day with a missing message.
- Recommend 4A. The fetch loop's listing check is already per source (it queries `from:<sender>`); the only LinkedIn-shaped check is `slim`. A W2tJ quarantine looks like a message whose card structure fails the descriptor's screen: no card, a card without three paragraphs, a `<strong>` missing in paragraph 1 or 3, an `em` of other than one or two lines, or an unknown entity. Gmail itself is the retention for a quarantined message, so nothing is stored locally.

**Fork 5: coverage and cache per sender (OQ-06)** (DR-0022)
- 5A. One shared cache keyed by message id; coverage per source; fix the ledger merge to group by source.
- 5B. A cache directory per source. Breaks the rule that fixtures equal cache records and migrates about 3,000 files.
- 5C. A ledger file per source. Changes layout and the probe for no gain once the merge is fixed.
- Recommend 5A. The record already carries `sender`, which routes it at build.

**Fork 6: `update` with several sources (OQ-08)** (decision DDD-12 below; the record is raised at slice 04)
- 6A. Plan every source first (any source without a ledger and without `--from` refuses before any fetch, naming the source); fetch in registry order, stop at the first failure; build once if all succeeded. `--from` keeps its meaning (overrides every source's start), and seeding is `update --from <day>` or a manual `fetch --source wttj --from <day>`.
- 6B. `--from` applies only to sources with no ledger. Protects LinkedIn from an early `--from`, but changes DR-0016 decision 6.
- 6C. A `--source` option and two scheduled jobs. Contradicts the single job DR-0018 installs.
- Recommend 6A. Related and OPEN (DDD-17): DR-0016 and US-04 AC-2 make any source's failure skip the build, so a W2tJ template change would also stop the LinkedIn rows that morning. The alternative is to build from the sources that succeeded and exit 1 afterwards. Not recommended by me because it relitigates an accepted record, but the human should see it.

**Fork 7: yield for a source with no search term (OQ-05)** (DDD-11; DR-0015 amendment raised at slice 02)
- 7A. Partition the term-less sightings by source. LinkedIn's row keeps the label `(no search term)`; another source's row is `(no search term) <source label>` (38 characters for this one; the column is 40 wide). Unique shown `-`. Total still equals the Jobs rows.
- 7B. Exclude the new source: total no longer equals the Jobs row count.
- 7C. Keep one shared row, as DR-0015 rule 3 says today: it inflates LinkedIn's `other` share.
- Recommend 7A. Needs each sighting to carry its source id, which fork 8 supplies.

**Fork 8: registry wiring (P1)** (DR-0023 on registry routing)
- 8A. `harvest()` calls `extractAll`, which tags each row with `sourceId` and `sourceLabel` and returns the unmatched and unparsed lists; the build prints both on stderr.
- 8B. `harvest()` loops over descriptors itself. Duplicates the registry.
- 8C. Leave LinkedIn direct and add a W2tJ branch. The branch DR-0006 option 2 warned about.
- Recommend 8A.

**Fork 9: Advert Link and Source label (OQ-04, P2)**
- 9A. Store the card's click-tracking link (about 1,100 characters, per recipient). Actionable; identifies the recipient inside Dan's private Sheet; no code ever requests it.
- 9B. Leave the cell blank. Row is not actionable.
- 9C. Build a search link from company and title. I could not verify any site URL scheme, so not recommended.
- Recommend 9A; open (OQ-04). Label: from the descriptor (`Welcome to the Jungle`, id `wttj`).

## Wave: DESIGN / [REF] DDD List

| ID | Decision | Verdict | One-line rationale |
|---|---|---|---|
| DDD-01 | HTML read path: optional `htmlBody` beside `plaintextBody` | ACCEPTED 2026-10-27 | Additive; LinkedIn records unchanged (DR-0019, HTML read path) |
| DDD-02 | Cache keeps raw HTML; build re-parses | ACCEPTED 2026-10-27 | DR-0001: persist what cannot be re-derived (DR-0020, cache form) |
| DDD-03 | HTML read by a small core scanner, no library | ACCEPTED 2026-10-27 | Avoids a second runtime dependency for one template; revisit trigger set (DR-0021, HTML scanning) |
| DDD-04 | The descriptor owns a `screen`; a quarantined message blocks its day | ACCEPTED 2026-10-27 | Restores DR-0002's rule (DR-0022, coverage commit) |
| DDD-05 | Ledger merge groups by source | ACCEPTED 2026-10-27 (a defect fix, not a preference) | K-1 above (DR-0022, coverage commit) |
| DDD-06 | One shared cache, coverage per source | ACCEPTED 2026-10-27 | Fork 5 |
| DDD-07 | `build` routes through the registry; unmatched and unparsed are reported | ACCEPTED 2026-10-27 | DR-0006 rules 2 and 5 become true (DR-0023, registry routing) |
| DDD-08 | Source id and label travel on each row | ACCEPTED 2026-10-27 | Removes the constant `'LinkedIn'` (DR-0023) |
| DDD-09 | The extractor emits `fuzzyKey('wttj', company, title, location)`; salary text is not in the key | ACCEPTED 2026-10-27 | "Salary above your minimum" is recipient-relative; location was identical on all 197 cards, so the key is effectively company plus title and may merge two real adverts with one title (risk R-1) |
| DDD-10 | An unreadable W2tJ message is contained per message and reported; LinkedIn still throws | ACCEPTED 2026-10-27 | Policy is carried by a coded error, not a descriptor flag |
| DDD-11 | Yield: one term-less row per source | ACCEPTED 2026-10-27 | Fork 7 |
| DDD-12 | `update` loops registered sources; `--from` overrides all; fail fast | ACCEPTED 2026-10-27 | Fork 6; DR-0016's own revisit trigger |
| DDD-13 | Advert Link stores the card link | ACCEPTED 2026-10-27 | Fork 9 |
| DDD-14 | Salary: sterling only, from the `em` line; the raw text is kept on the row but not in the key | ACCEPTED 2026-10-27 | Agrees with the DISCUSS recommendation for OQ-03 |
| DDD-15 | Fixtures are synthetic reconstructions | ACCEPTED 2026-10-27 | U-13 in upstream-changes |
| DDD-16 | Enforcement: a new dependency-cruiser rule forbidding npm packages in core, plus a per-descriptor property: whatever the screen accepts, extract reads without error | ACCEPTED 2026-10-27 | Rules without enforcement erode |
| DDD-17 | A source's failure blocks the whole Sheet build (DR-0016 as written) | ACCEPTED 2026-10-27 | Fork 6 note |

## Wave: DESIGN / [REF] Component Decomposition

Change types: NEW, EXTEND, UNCHANGED. Contract shapes: pure (return only), bounded-change (declared write set).

| Path | Change | Responsibility after this feature | Contract shape |
|---|---|---|---|
| `src/core/gmail-message.mjs` | EXTEND | `toMessage` takes the HTML part when there is no text part; refuses only when neither exists | pure |
| `src/core/html-scan.mjs` | NEW | Total scan of an HTML string into an element tree, or a refusal result; no selectors | pure, total |
| `src/core/parse-wttj.mjs` | NEW | Finds anchor-wrapped card tables; maps paragraphs and `em` lines to company, title, salary text, location, link; refuses on any structural deviation | pure |
| `src/core/sources/wttj.mjs` | NEW | Descriptor: id `wttj`, label `Welcome to the Jungle`, sender `help@welcometothejungle.com`, `matches`, `extract`, `screen` | pure data |
| `src/core/sources/linkedin.mjs` | EXTEND | Gains `screen` (the existing drift rules, logic unchanged) | pure data |
| `src/core/sources/registry.mjs` | EXTEND | REGISTRY gains the new descriptor; `extractAll` tags rows with source id and label, contains coded refusals, returns `{ rows, unmatched, unparsed }` | pure |
| `src/core/slim.mjs` | EXTEND | Takes the screen as an argument (one-argument callers keep LinkedIn's); `htmlBody` joins the kept keys only when the message has no plain-text part | pure |
| `src/core/coverage.mjs` | EXTEND | `mergeIntervals` merges only within one source | pure |
| `src/core/harvest.mjs` | EXTEND | Calls `extractAll`; `Source` from the row; returns `unmatched` and `unparsed` beside `searchYield` | pure |
| `src/core/search-yield.mjs` | EXTEND | Term-less sightings partition by source | pure, total |
| `src/core/update-plan.mjs` | EXTEND | Plans, previews and summarises per source | pure |
| `src/core/install-plan.mjs` | EXTEND | Baseline warning covers every fetchable source | pure |
| `src/core/dedup.mjs`, `classify.mjs`, `fit.mjs`, `role-families.mjs` | UNCHANGED | Reused as is (`fuzzyKey` exists and is unused today) | pure |
| `src/cli/fetch-loop.mjs` | EXTEND | A quarantined message stops the day before commit; refusal `fetch.message-quarantined` names the ids | bounded-change: cache writes, ledger commit only when every listed id is cached |
| `src/cli/update.mjs` | EXTEND | Fetch stage runs per source; preview prints per source | imperative, capability-injected |
| `src/cli/harvest.mjs` | EXTEND | Passes the descriptor's screen into `slim`; prints unmatched and unparsed at the build sites and in the `--in` rebuild; fetch stage over all sources | imperative |
| `src/adapters/gmail-api-source.mjs`, `message-cache.mjs`, `json-message-reader.mjs`, `ledger-store.mjs` | UNCHANGED (files) | Behaviour of `commit` changes through `coverage.mjs`; the other three are reused | as before |
| `.dependency-cruiser.cjs` | EXTEND | New rule: `src/core` imports no npm package | config |

## Wave: DESIGN / [REF] Driving Ports

| Port | Change |
|---|---|
| `harvest --in <dir> --out <file>` | prints unmatched and unparsed messages on stderr |
| `harvest build [--dry-run] [--target sheets]` | same; yield gains a per-source term-less row |
| `harvest fetch --source wttj --from <d> --to <d>` | works for the new descriptor; refuses a day with a quarantined message |
| `harvest update [--from <d>] [--dry-run]` | fetches every registered source; refuses before any fetch if a source has no baseline |
| `harvest install` / `status` | baseline warning covers every source |
| Jobs tab cells | `Source` is `Welcome to the Jungle` for new rows |

Read and write stay separate ports: the build receives the cache reader only, and the reader has no write method. No new inbound surface.

## Wave: DESIGN / [REF] Driven Ports and Adapters

No new driven port and no new adapter, so no new probe is owed. The existing probes (Gmail sender-has-mail, ledger readable, cache writable) stay and apply per source. The environment can lie in two ways here. Gmail can return HTML only, which `toMessage` now handles. The sender's template can change, which the descriptor's screen catches at fetch and the build's extractor catches again; the screen-implies-extract property ties the two. The link target is never requested, since that registers a click.

| Port | Adapter | Change |
|---|---|---|
| `MessageSource` | `gmail-api-source`, built per sender | none; a second instance for the new sender |
| `MessageCacheWriter` / `Reader` | `message-cache`, `json-message-reader` | none; the record may carry `htmlBody` |
| `CoverageLedger` | `ledger-store` | `commit` leaves other sources' entries untouched (bounded-change, universe: this source's entries; asserted by an acceptance test and a property over arbitrary ledgers) |

The interim agent path (`raw-spill-source`, `plan-fetch`, `ingest`) stays LinkedIn-only; the new source is API-only.

## Wave: DESIGN / [REF] Technology Choices

| Choice | Value | Licence | Note |
|---|---|---|---|
| Runtime | Node 22, ESM `.mjs` | n/a | unchanged |
| Runtime dependencies | `xlsx` only | Apache-2.0 | no addition proposed |
| HTML reading | in-repo scanner (`src/core/html-scan.mjs`) | n/a | fallback if its trigger fires: `parse5` (MIT, from memory) |
| Tests | Vitest, `fast-check` (existing) | MIT | property tests for the scanner and the ledger |
| Layering | dependency-cruiser (existing) | MIT | one new rule |

## Wave: DESIGN / [REF] Decisions Table

| ID | Decision | Status | Record |
|---|---|---|---|
| DDD-01 | Optional `htmlBody`, plain text preferred | ACCEPTED 2026-10-27 | DR-0019 (HTML read path), accepted 2026-10-27 |
| DDD-02 | Raw HTML cached | ACCEPTED 2026-10-27 | DR-0020 (cache form), accepted 2026-10-27 |
| DDD-03 | In-repo scanner | ACCEPTED 2026-10-27 | DR-0021 (HTML scanning), accepted 2026-10-27 |
| DDD-04, DDD-05 | Screen per descriptor; quarantine blocks the day; ledger merge per source | ACCEPTED 2026-10-27 | DR-0022 (coverage commit), accepted 2026-10-27 |
| DDD-07, DDD-08, DDD-10 | Registry routing, row source, contained refusal | ACCEPTED 2026-10-27 | DR-0023 (registry routing), accepted 2026-10-27 |
| DDD-11 | Per-source term-less yield row | ACCEPTED 2026-10-27 | record raised at slice 02, refines DR-0015 (yield) |
| DDD-12, DDD-17 | `update` over every source | ACCEPTED 2026-10-27 | record raised at slice 04, refines DR-0016 (update) |
| DDD-09, DDD-13, DDD-14 | Dedup key, Advert Link, salary | ACCEPTED 2026-10-27 | feature-delta only; no decision record is raised |

## Wave: DESIGN / [REF] Reuse Analysis

Every overlap is EXTEND unless a new file is listed with its evidence. The last column follows the effect-isolation rule: contract shape, universe, and how the crafter asserts it.

| Existing component | File | Overlap | Decision | Justification | Shape, universe, assertion |
|---|---|---|---|---|---|
| `toMessage` | `src/core/gmail-message.mjs` | Gmail resource to record | EXTEND | One more part lookup (about 5 lines) beside the plain lookup | pure; return-only; unit test: LinkedIn resource gives the identical record |
| `slim` and drift rules | `src/core/slim.mjs` | Fetch-time sanity check | EXTEND | Accepts the screen as an argument; LinkedIn's rules move behind its descriptor unchanged | pure; existing slim tests stay green unmodified |
| Registry and `extractAll` | `src/core/sources/registry.mjs` | Routing and unmatched bucket | EXTEND | The unmatched bucket exists (P1); add tagging and the unparsed list | pure; property: every message lands in exactly one of rows-source, unmatched, unparsed |
| LinkedIn descriptor | `src/core/sources/linkedin.mjs` | Descriptor shape | EXTEND | Adds `screen` only | pure data |
| `harvest()` | `src/core/harvest.mjs` | Row assembly, label | EXTEND | Replace two constants and one call; collapse and tabs untouched | pure; LinkedIn-only cache gives cell-for-cell identical tabs |
| Search yield | `src/core/search-yield.mjs` | Term-less bucket | EXTEND | Partition one existing set by one new field | pure, total; existing Y4 reconciliation tests unmodified for LinkedIn |
| Interval algebra | `src/core/coverage.mjs` | Merge | EXTEND | Group by `source` inside `mergeIntervals`; protects every caller | pure; property: committing source s never changes entries of other sources |
| Fetch loop | `src/cli/fetch-loop.mjs` | Commit decision | EXTEND | Remove the "quarantined counts as cached" allowance | bounded-change; acceptance test: a quarantined message leaves its day uncovered |
| `planUpdateRange`, `summariseUpdate`, `previewUpdateRange` | `src/core/update-plan.mjs` | Range and summary | EXTEND | Already take a `source` argument; call per source | pure; existing single-source properties unchanged |
| `runUpdate` | `src/cli/update.mjs` | Sequence | EXTEND | Same sequence, fetch stage looped | imperative; fetch capability still absent from the preview |
| `planInstall` baseline | `src/core/install-plan.mjs` | Warning | EXTEND | One check mapped over sources | pure |
| `fuzzyKey` | `src/core/dedup.mjs` | Dedup key | EXTEND (no change) | Exists for exactly this case and is unused | pure |
| LinkedIn card parser | `src/core/parse-linkedin.mjs` | Card parsing | CREATE NEW `parse-wttj.mjs` | Evidence: the parser works on blank-line-separated text runs and `/jobs/view/` links (lines 85-142); the new input is a tag tree with no text runs and no job-id link. Nothing is shared except salary arithmetic, which the new file reuses by import only if slice 05 needs it. | pure |
| (none) | `src/core/html-scan.mjs` | HTML reading | CREATE NEW | Evidence: no HTML parser or tokenizer exists in `src/` (grep for `htmlBody`, `text/html`, parser names finds only test fixtures and one OAuth page); `package.json` has no parser. | pure, total |
| (none) | `src/core/sources/wttj.mjs` | Descriptor | CREATE NEW | DR-0006: one descriptor file per source | pure data |

## Wave: DESIGN / [REF] Open Questions

For the human (my recommendation in brackets):

1. OQ-02 cache form: raw HTML or structured [raw HTML].
2. OQ-04 Advert Link: store the tracking link, blank, or other [store it].
3. OQ-07 unreadable card: contain for the new source only, contain for all, or throw [contain for the new source only, via a coded refusal].
4. DDD-04: may a quarantined message now stop LinkedIn fetching too [yes; it restores DR-0002 and a persistent bad message is then loud, but it can wedge a day].
5. DDD-17: should a failing W2tJ fetch still stop the LinkedIn Sheet build [yes, per DR-0016 and US-04 AC-2].
6. DDD-09: accept the company-plus-title key knowing it may merge two real adverts [yes, and count collisions in dogfood].
7. OQ-03 non-GBP salary [blank for non-sterling, as DISCUSS]; design impact: the raw salary text is kept on the row, so a currency column could be filled later without re-parsing.
8. OQ-09 backfill depth: design impact is only cost (two Gmail reads per message plus one list per day) [from the earliest available, after K-6 is reconciled].
9. OQ-10 further spikes [none; the second-sender fetch becomes a RED acceptance test that K-1 will fail first].
10. OQ-11 Sources tab: no rows by rule; no design impact [accept].
11. OQ-12 naming: id `wttj`, label `Welcome to the Jungle`; the label becomes a contract and the yield column fits it (38 of 40 characters with its prefix) [accept].

Deferred to DISTILL or DELIVER:
- Whether the neither-part refusal keeps the code `gmail.missing-plaintext-body` (existing tests assert it at `tests/acceptance/gmail-api-source/gmail-message.test.mjs:42,49`) or is renamed.
- Exact stderr wording for unmatched and unparsed messages.
- The `update` line that names each source, and the changes to the existing update acceptance tests that assert the current dry-run line.
- Whether `update` exits non-zero when any message is unparsed (a 05:30 notification fires only on non-zero).
- An operator escape from a wedged day.
- Whether to remove the unused `dedupKey` field from descriptors.
- Measuring scan cost per message (unmeasured; DR-0001 budgets about 10 ms per message).
- How the LinkedIn screen reports a record with no plain text (it would otherwise throw on `.length`).
- Stale documents to correct at delivery: brief sections 1 (LinkedIn-only framing, other sources out of scope), 3 (cache described as about 7.5 KB a record), 4 (registry row), 5 (ports table), 8 (about 7.5 MB at rest), 11 (decision index lacks the new records), 16 (second-source revisit trigger), `docs/reference/cli.md`, `docs/how-to/run-update-on-a-schedule.md`, the README design table, and the sentence in `src/core/slim.mjs:33` saying it discards `htmlBody`.

## Wave: DESIGN / [REF] Slice Impact

The five slices still hold in story order. They do not hold as sized: the HTML read path adds a scanner, and K-1 adds a coverage fix that touches LinkedIn fetching.

| Slice | DISCUSS | Now | Why |
|---|---|---|---|
| 01a registry routing | part of 01 | 0.5 day | `harvest()` through the registry, label from the row, unmatched list; LinkedIn cell-for-cell unchanged. Visible: the `--in` rebuild names unclaimed messages. |
| 01b HTML cards to rows | part of 01, 1 day | 1 to 1.5 days | Scanner, card reader, descriptor, fuzzy key, synthetic fixture. The riskiest slice; the learning hypothesis becomes positional-field stability. |
| 02 yield | 0.5 to 1 | 0.5 to 1 | Needs row source from 01a. |
| 03a coverage integrity | part of 03 | 0.5 to 0.75 | Ledger merge per source, quarantine blocks the day. Touches LinkedIn fetching; first RED test exposes K-1. |
| 03b HTML-only fetch | part of 03, 1 day | 0.5 to 0.75 | `toMessage` fallback, screen wired, `fetch --source wttj`. |
| 04 update | 1 | 1 to 1.5 | Per-source plan, summary, preview, install baseline; existing update tests change. |
| 05 salary | 0.5 | 0.25 to 0.5 | Salary is its own line. |

Order: 01a, 01b, 02, 03a, 03b, 04, 05. The real-mail dogfood step stays after 03b. Total moves from about 5 days to about 5.5 to 7.5, across seven slices; two exceed one day on the upper estimate. The scope is oversized against the one-day-per-slice rule. If the human wants to trim, slice 05 is the separable one.

## Risks

- R-1: the fuzzy key may merge two distinct adverts with one title (location is identical on all 197 sampled cards). The error is invisible in the Sheet. Check in dogfood by counting company-and-title groups whose salary text differs.
- R-2: the Stripo class names (`es-*`) are builder-generated and may change on a re-theme; uniformity is shown only for the sampled period. The screen turns drift into a refused day, not wrong rows.
- R-3: a persistent quarantine wedges one day and, under DR-0016, the whole morning run.
- R-4: raw HTML at rest holds per-recipient unsubscribe and click tokens; the cache is local and gitignored (DR-0001 accepts this class of data).

## Handoff notes (for DEVOPS and DISTILL)

Paradigm: functional, `@nw-functional-software-crafter`. External integrations: Gmail REST API v1 (existing) now returns an HTML-only payload for this sender: contract tests recommended as fixtures of that payload shape in the existing Gmail fake. The sender's HTML template is a provider-controlled contract with no cooperating provider, so a consumer-driven contract is not possible; the golden synthetic fixture plus the screen-implies-extract property is the substitute. The tracking host is never contacted. Mutation testing stays nightly-delta.

## Wave: DEVOPS / [REF] R1 Platform Readiness

Doc type: Reference. Scope: release R1 only (slice 01a registry routing, slice 01b HTML cards to rows, slice 05 salary). Date: 2026-11-06. Nothing under `src/`, `tests/`, `package.json` or the launchd files was touched, nothing was run that calls Gmail or Sheets, and nothing is committed. Mutation testing stays nightly-delta (project `CLAUDE.md`).

### 1. Environment matrix

The repo has no CI, no remote pipeline and no `.github/`. The only environment is Dan's laptop.

| Environment | What runs there | R1 use |
|---|---|---|
| Working checkout, feature branch | `npm test` (vitest, `pretest` runs `check:arch`) | All R1 acceptance and property tests. Synthetic fixtures only. No network, no credential. |
| Working checkout, `main` | The 05:30 launchd job (DR-0018, install generates the scheduler files) | Not exercised by R1. Receives R1 only at merge. |
| Scratch folder outside the repo | `harvest --in <dir> --out <file>` | Dan's dogfood on real mail kept outside the repository. Not an acceptance gate. |

No staging, no canary, no deploy step. "Release" means a merge to `main`.

### 2. Quality gates for R1

| Gate | Command | Where |
|---|---|---|
| Layering (DR-0013, layering rules) | `npm run check:arch` | Also runs as `pretest`, and as a test in `tests/architecture/layering.test.mjs` |
| Acceptance, property and regression | `npm test` | Whole suite, green with no test modified or skipped |
| Core purity | Rule `core-imports-no-node-builtin` | Exists |
| No npm package in core (DDD-16, enforcement rule) | New rule in `.dependency-cruiser.cjs`, `from: ^src/core/`, `to: { dependencyTypes: ['npm', 'npm-dev', 'npm-optional', 'npm-peer', 'npm-unknown', 'npm-no-pkg'] }` | Does not exist. Verified: no bare import in `src/core` today, so it passes on day one. |

Recommendation: slice 01b adds the rule, in its first commit, before `html-scan.mjs` exists. The scanner is the one place a parser package (the `parse5` fallback in DR-0021, HTML scanning) would be tempted in. The same slice adds a broken-tree entry for it to `EXPECTED_RULES` in the layering test, so a misconfigured rule cannot pass silently. The human may prefer 01a; the rule costs the same there.

Local gate: no hook is installed (`.git/hooks` holds samples only, `core.hooksPath` unset). The gate is the crafter running `npm test` before each commit. No hook is proposed.

### 3. Risk to the live 05:30 job

Verified: `harvest()` in `src/core/harvest.mjs` is called by the scheduled build, and slice 01a replaces two constants and one call in it (Reuse Analysis). So R1 is not wholly inert. A wrong LinkedIn cell would reach the Sheet at the next 05:30 run after merge.

- **Single control:** merge to `main` only when `npm test` is green and LinkedIn output is proved unchanged. Until merge the job cannot see R1, because it runs the checkout on `main` (DR-0018). The checkout guard applies at `install` time only. If Dan leaves the working checkout on a feature branch overnight, 05:30 runs that branch. Switch back to `main` before the evening.
- **Proof of "cell-for-cell unchanged":** (a) the existing LinkedIn tests, including `tests/acceptance/job-alert-harvester/merge-every-tab.test.mjs` and `walking-skeleton.test.mjs`, pass unmodified; (b) DISTILL pins one test that builds `fixtures/linkedin` and `fixtures/linkedin-variants` and compares every cell of every tab with values captured from the pre-01a code. The test must fail if the routing is removed (project standing order: skipping a wave never skips the test).
- Slice 01b and slice 05 add a descriptor and a registry entry. They cannot change a LinkedIn row unless a Welcome to the Jungle message is in the cache. The cache holds none before R2 (US-03b, HTML-only fetch).

### 4. Fixture and privacy rule

Synthetic reconstructions only (DDD-15, fixtures are synthetic; U-13 in `design/upstream-changes.md`, fixture redaction replaced by invention). Welcome to the Jungle fixtures live in `fixtures/wttj/`, beside `fixtures/linkedin/`. The folder is not gitignored, so everything in it is committed and must be safe. The unredacted originals stay outside the repository. No real body, token, tracking link or recipient name in a fixture, test, doc or log line.

### 5. What DISTILL needs from DEVOPS

- **Placement:** acceptance tests under `tests/acceptance/job-alert-harvester/` (routing, rows) and a new folder only if the suite grows past that. Scanner and card-reader properties follow the existing `fast-check` pattern. The layering rule's broken-tree fixture goes in `tests/architecture/layering.test.mjs`.
- **Fixture folders:** `fixtures/wttj/` for the card set from *Fixtures*. One invented non-LinkedIn message from `newsletter@example.invalid` for slice 01a. Reuse `fixtures/linkedin/` as the unchanged-output baseline.
- **Leak check:** one test that reads every file under `fixtures/wttj/` and fails on: any URL whose host is not `example.invalid`; any email address other than `help@welcometothejungle.com` (sender) and `@example.invalid` addresses; any unbroken run of 40 or more URL-safe characters; the words `unsubscribe` or `token=` followed by a value. Each rule is itself tested with a deliberately bad string so it cannot pass silently. Real tokens are long; the 40-character threshold is a judgement, not measured.
- **Scan cost:** slice 01b must record the scan cost per message against DR-0001's budget (about 10 ms). No tooling exists; a timed run in the test is enough.

### 6. Open items

1. The human chooses 01a or 01b for the new dependency-cruiser rule (recommendation: 01b).
2. Not verified: whether an existing test already compares every tab of a LinkedIn build cell-for-cell. I did not read the test bodies. DISTILL should check before adding the golden test.
3. The leak-check patterns are a proposal. The human may want a stricter or looser rule.
4. No automated protection exists against the working checkout sitting on a feature branch at 05:30. DR-0018 accepted this. Not addressed in R1.
5. Nothing here covers R2 or R3; the R3 merge-on-green control needs its own readiness pass.

---

## Wave: DISTILL / [REF] R1 Acceptance Tests

Doc type: Reference. Scope: release R1 only (US-01a registry routing, US-01b HTML cards to rows, US-05 salary where stated). Date: 2026-11-06. Nothing under `src/` was written, nothing was committed, and nothing called Gmail, Sheets, `fetch`, `update` or `install`. Reconciliation passed, 0 contradictions: this file holds all three upstream waves and no separate `wave-decisions.md` exists. Human decisions applied (2026-11-06): the no-npm-in-core rule is added in slice 01b by the crafter (not edited here); the leak check uses the 40-character run from the DEVOPS note. Paradigm functional; Tier A only (no Tier B: the build is a pure derivation with no state machine).

### [REF] Scenario list with tags

| Story | Test file (`tests/acceptance/job-alert-harvester/` unless stated) | Tests | Tags |
|---|---|---|---|
| US-01a | `registry-routing.test.mjs` | 7 (6 RED, 1 guard) | `@driving_port` rebuild form and `build`; `@error` two; `@property` one |
| US-01a | `linkedin-unchanged-baseline.test.mjs` | 2 (guards) | `@driving_port`; every cell of every tab of `fixtures/linkedin` and `fixtures/linkedin-variants` |
| US-01b | `welcome-cards-to-rows.test.mjs` | 17 RED | `@driving_port`; `@error` four; `@property` three; one timing test (DR-0020 rule 5, scan cost) |
| US-01b | `tests/architecture/core-imports-no-npm-package.test.mjs` | 1 RED | DDD-16 (no npm in core) enforcement |
| US-01b | `wttj-fixture-leak-check.test.mjs` | 10 (guards) | `@error` rule self-tests; DDD-15 (fixtures synthetic) |
| US-05 | `welcome-salary.test.mjs` | 10 RED | `@driving_port`; `@error` four; `@property` three |

Total 47 new tests: 34 RED, 13 green preservation guards. Scenarios mapped: US-01a 3 of 3, US-01b 6 of 6 plus the unknown-character-reference refusal (DR-0021, HTML scanning), US-05 5 of 5 plus number-in-title and salary-never-in-key. No walking skeleton (human decision, D-01).
Pinned wording (the stories left it to DISTILL): stderr line `unclaimed message <id> from <sender>`; stderr line `unparsed message <id> from <sender>: <reason>` (reason text is the crafter's, must be non-empty). Both printed by the rebuild form and by `build`. `harvest()` returns `unmatched: [{id, sender}]` and `unparsed: [{id, sender, source, reason}]` (DR-0023, registry routing, rule 1). An unparsed message still exits 0.

### [REF] Test placement, fixtures, helpers

- Placement follows the DEVOPS note: acceptance beside the existing job-alert-harvester tests; the layering sibling sits in `tests/architecture/` because editing `layering.test.mjs` would turn an existing passing test red. Fold it in once the rule exists.
- `fixtures/wttj/` (13 invented JSON records, all hosts `example.invalid`, no `plaintextBody`): `three-cards`, `resend-two-cards`, `one-card`, `card-without-title`, `entity-title`, `title-with-number`, and one card per salary form (`salary-absent`, `salary-above-minimum`, `salary-dollar-range`, `salary-sterling-range`, `salary-sterling-single`, `salary-euro-range`) plus `salary-sterling-single-later`. Three beyond your list, each needed by a story scenario: `card-without-title`, `title-with-number`, `salary-sterling-single-later`. Markup lives only in these files; tests name alerts by what they advertise.
- Support: `support/wttj-fixtures.mjs` (folder builders, `rebuild`, `buildFromCache`, pinned wording), `support/fixture-leaks.mjs` (four rules), `support/linkedin-baseline.json` (captured from the pre-01a code). The newsletter message is a builder, not a fixture file.
- Baseline check (your item 4): `merge-every-tab.test.mjs` plans merges over invented rows and `walking-skeleton.test.mjs` asserts selected fields; none builds `fixtures/linkedin-variants` or compares every cell. The new baseline test is therefore not a duplicate.

### [REF] Driving-port coverage and adapter coverage

`harvest()` (pure, layer 1 to 2, properties) and `harvest --in <dir> --out <file>` as a real subprocess (layer 3, example-only) for all three stories; `harvest build` for the unclaimed report. `fetch`, `update`, `install` and `status` belong to R2 and R3. No new driven adapter in R1, so no new `@real-io` adapter scenario is owed; the rebuild tests read real files and write a real workbook.

### [REF] Implementation order and how the red tests are held

No hold mechanism fits. The suite uses `it.skipIf` only for missing tools, and the only pending marker in nw-distill guidance is `it.skip`, which you ruled out. I invented nothing: all 34 RED tests are live, so `npm test` is red until the crafter works through them. Run one at a time with `npx vitest run <file> -t "<name>"`. Order:
1. `registry-routing`: "names the message by id and sender on stderr and adds no row for it" (first RED). Then the other five in that file.
2. Slice 01b first commit: add rule `core-imports-no-npm-package` to `.dependency-cruiser.cjs` (`from ^src/core/`, `to` dependency types `npm`, `npm-dev`, `npm-optional`, `npm-peer`, `npm-unknown`, `npm-no-pkg`). Checked on a scratch copy: it reports exactly one violation on the broken tree and none on an adapter.
3. `welcome-cards-to-rows`: three-job digest first, then the rest; unreadable-alert tests need the contained refusal (DDD-10, contained for new source).
4. `welcome-salary` (slice 05, after 01b).
Guards must stay green throughout: baseline, clean-folder report, leak check.

### [REF] Test status

`npm test`: 99 files, 1642 tests; 1608 pass (all 1595 existing plus 13 guards), 34 fail. The 34 are RED, not BROKEN: no import or syntax error. 27 fail because an HTML-only record has no `plaintextBody` and the build throws `Cannot read properties of undefined (reading 'match')` (or exits 1 with it). 6 fail on the missing unclaimed report or missing `unmatched` list. 1 fails because the new rule does not exist. A scratch prototype (outside the repo, not delivered) with a regex reader, registry routing and the proposed rule turned all 47 green, so the tests are satisfiable.

### [REF] Self-completeness audit (nw-at-completeness-check)

13 of 15 pass: COMPLETE. Failing: C1b (no test at 4 cards, a four-digit salary or `£0K`) and C6a (no record with neither body field, no invalid date). C2a, C2b, C4b, C7a, C7b, C7c count as passing as not applicable: a pure derivation with no state machine, no inverse operation, no network and no concurrency. Error and edge tests are 11 of the 34 RED tests (32%), under the 40% target; the 13 guards are preservation checks, not error cases.
Non-blocking specification gaps, none returned as `CLARIFICATION_NEEDED`: (a) whether an unparsed message should exit non-zero (DESIGN deferred it; pinned as 0); (b) a message with no card at all is read as unparsed, my reading of "no silent loss" (DESIGN); (c) fractional or `M` salaries are unspecified (DISCUSS); (d) whether real mail writes the pound sign as a character reference is unknown, so an unknown reference refuses (DR-0021) but a known-pound case is untested (dogfood); (e) the raw salary text kept on the row (DDD-14, sterling only) is not visible at any port; (f) "the link is never requested" (AC-6, store the card link) cannot be asserted offline and rests on the rebuild having no network adapter.
Mandate 12 criteria are Python-shaped; the vitest equivalent is the support module of typed alert names and builders, with no logic in tests beyond reading cells.

### [REF] Left for R2 and R3

R2: US-03a's rule 3 scenario (DR-0019 rule 3, LinkedIn screen without plain text), US-02 yield per source, US-03a coverage integrity, US-03b HTML-only fetch and the property "whatever the screen accepts, extract reads without error" (DDD-16). R3: US-04. Not decided here: removal of the unused descriptor `dedupKey`, the scan-cost figure to record (the timing test prints it; 0.067 ms on the prototype is not a measurement of the real reader).

### [REF] How the red tests are held

Decision (user, 2026-11-06): the 34 RED tests are committed as `it.skip` so the suite stays green on the branch. Each DELIVER slice enables its own tests, one at a time, as the first step of its cycle: 01a enables the 6 in `registry-routing.test.mjs`; 01b enables the 1 in `core-imports-no-npm-package.test.mjs` and the 17 in `welcome-cards-to-rows.test.mjs`; 05 enables the 10 in `welcome-salary.test.mjs`. A skip is removed, never edited around. `grep -rn "it\.skip" tests/acceptance/job-alert-harvester tests/architecture` lists what remains, and it must be empty when R1 ships. This is a deliberate exception to the no-skip rule, recorded here as the tracked exception.

## Wave: DEVOPS / [REF] R2 Platform Readiness

Doc type: Reference. Scope: release R2 (slice 02 yield stays truthful, slice 03a coverage integrity, slice 03b HTML-only fetch). Date: 2026-11-11. Base: `main` at 7d59343 holds all of R1 (slices 01a, 01b, 05 and the ledger-merge fix, DR-0022 rule 1). Nothing under `src/`, `tests/`, `package.json` or the launchd files was touched, nothing was run that calls Gmail or Sheets, and nothing is committed. The cache was listed and counted; no message file was opened. A claim marked "unverified" is an inference or was not run. Mutation testing stays nightly-delta (project `CLAUDE.md`).

Why R2 differs from R1: R1 was inert until merge. R2 is the first release that changes what the 05:30 job does (slice 03a, `src/cli/fetch-loop.mjs`), and the first that can put real HTML mail, per-recipient tokens and a moved ledger on disk (slice 03b). The job runs the working checkout (DR-0018, install generates the scheduler files; R1 note section 3), so a merge to `main` is the deploy.

### 1. Order and gating inside R2

Order: 02, 03a, 03b, dogfood on a scratch folder, then the human review stop (D-13, release cut). One slice per merge, one 05:30 run observed between merges, so a failed morning points at one change (my recommendation, not a locked decision).

| Slice | Why here (evidence) | Stop-and-review point |
|---|---|---|
| 02 yield | Locked by D-13 (release cut) and the slice brief. Refinement: named LinkedIn rows already count per search term (`src/core/search-yield.mjs:62-73`). What a cached Welcome to the Jungle message would change is the shared term-less bucket (`:66`, `:70`) and the total (`:71`), because its rows have `searchTerm: null` (`src/core/parse-wttj.mjs:72`). Not run. | `npm test` green with `tests/acceptance/search-yield-summary/` unmodified. A capture of `harvest build --dry-run` stderr on a copy of the real cache is identical before and after. The per-source yield decision record (DESIGN decisions table, "raised at slice 02") is raised or declined by the human. |
| 03a coverage | First change to the live fetch loop. It removes the allowance that counts a quarantined message as cached (`src/cli/fetch-loop.mjs:46`, `:53-57`, `:62-65`). It must precede 03b: HTML is always above the 1,024-character floor (`src/core/slim.mjs:10`, `:22`) and has no `/jobs/view/` link (spike findings, item 6), so the LinkedIn-shaped check could neither pass nor fail it honestly. | The set-aside scenario seen RED first. The contradicting test is replaced by the human's leave (section 7, H-1). After merge, one 05:30 run ends `harvest update: complete, fetched <n> day(s), built the Sheet` with the LinkedIn `to` date advanced. |
| 03b fetch | Needs 03a (commit rule), 01b (extractor, merged) and 02 (yield). Changes `toMessage` (`src/core/gmail-message.mjs:37-51`), the screen on both descriptors (neither has one yet: `src/core/sources/linkedin.mjs`, `wttj.mjs`) and `slim`. | Five US-03b scenarios, the screen-implies-extract property, and the LinkedIn record byte-identical (US-03b AC-4). After merge, one more 05:30 run unchanged. Then the dogfood in section 6, before R3. |

Other orderings found:

- 02 can merge at any time before 03b. It has no live effect until a Welcome to the Jungle record is in the real cache.
- Do not run `fetch --source wttj` against the real cache until 02, 03a and 03b are all on `main`. After that, the next build reads the whole cache (DR-0009, build from the whole cache; `src/cli/harvest.mjs:323-328`) and appends Welcome to the Jungle rows to the Sheet. `update` still fetches LinkedIn only (`src/cli/harvest.mjs:556`), so those rows would go stale until R3. See H-4 (scratch cache or real cache).
- 03a's LinkedIn screen must set aside a record with no `plaintextBody` instead of throwing (DR-0019, HTML read path, rule 3; slice 03a "IN scope"). `slim.mjs:22` reads `.length` of it today. It belongs in 03a because 03b is what first makes such a record possible.

### 2. Live impact, observation and rollback

Rollback first. Each slice lands as a pull-request merge commit (`git log`: 7d59343 is "Merge pull request #17"), so code rollback is `git revert -m 1 <merge sha>` on `main`. A revert does not undo data, so data rollback is separate and listed below.

Backups before the first R2 merge, and again before the first real Welcome to the Jungle fetch. Keep them outside `.cache/messages`, because `createMessageReader` derives every `.json` under that root (`src/adapters/json-message-reader.mjs:11-15`), so a copy inside it would be read as messages.

- Ledger: copy `.cache/coverage.json` (currently 159 bytes, one LinkedIn interval; ledger commits are an atomic rename, `src/adapters/ledger-store.mjs:44-48`).
- Cache: copy `.cache/messages` (14 MB, 1,310 files).

| After merge of | What changes at 05:30 | How to see it worked | Undo |
|---|---|---|---|
| 02 | Same fetch and build. The stderr yield block gains a per-source term-less row only when a second source is cached. With a LinkedIn-only cache the block must be unchanged. | `.cache/logs/update.err.log`: the yield block matches the pre-merge capture. | Revert. No data touched. |
| 03a | A day holding a set-aside LinkedIn message now stops the run and is not recorded. Before, the line `harvest fetch: quarantined <id> (<reason>)` (`fetch-loop.mjs:55`) was logged and the day committed. After, `update` exits 1 with `update.stage-failed` on stderr, the wrapper raises a macOS notification, and no build runs (DR-0016, update owns the sequence, rule 5; DDD-17, source failure blocks the build). | A healthy morning prints `harvest fetch: <day>..<day> — <n> message(s)` and the `complete` line in `.cache/logs/update.out.log`. Read the LinkedIn `to` in `coverage.json`: it advances to yesterday (verified: 2026-11-10 at 05:56 on 11 Nov). Do not read `completedAt`; the merge keeps the first interval's value (`src/core/coverage.mjs:54-58`). | Revert. The ledger needs no undo: days it holds stay true, and the stricter rule only withholds days. |
| 03b | Nothing visible at 05:30. A LinkedIn message with a text part gives the same record, so the same cache file (US-03b AC-4). | Same lines as the row above. | Revert. Records already cached stay (see the next paragraph). |

A real Welcome to the Jungle fetch adds three things the code revert does not remove: records in the shared cache, a `wttj` interval in the ledger, and (after the next build) rows in the Sheet. To remove the first two, list the files by sender (`grep -l '"sender": "help@welcometothejungle.com"'` under `.cache/messages`, which prints names only), delete them, and drop the `wttj` entries from `coverage.json`, or restore the backups. The Sheet side is not undoable by the harvester: the merge never deletes a row (DR-0010, per-tab merge by key, lines 123 and 162; `src/core/merge.mjs:154-181` has no removal path). Rows would be deleted by hand from Jobs and Companies, or restored from Google Sheets version history (unverified: not tried).

Seeding a new source: a source with no ledger refuses `update` (`update.no-baseline`, DR-0016 rule 6). In R2 `update` stays single-source, so the only seed is `fetch --source wttj --from <day> --to <day>`; the first committed day creates the `wttj` interval beside LinkedIn's. The R3 `update` then plans from that interval's earliest day (OQ-08, `update` and a second source, settled by DDD-12).

Known fragility, unchanged by R2: the wrapper pins one absolute node path (`.cache/launchd/update.sh`, generated by `src/core/launch-agent.mjs`), tests it with `-x`, and on failure exits 127 with the notification "node is not executable: run harvest install again" (`launch-agent.mjs:76`). `install` warns only when the path holds a version segment (`src/core/install-plan.mjs:72`, `:80`). The pinned path today ends `.../mise/installs/node/lts/bin/node`, an alias segment the warning cannot see (verified in the generated wrapper). A node or mise change can therefore fail a morning with no relation to R2. First check on any failed morning: the notification text, before suspecting the slice.

The working checkout is on `docs/wttj-r2-readiness` today (verified). It was cut from `main` and holds the same `src`, so tonight's run is unaffected. After each merge switch back to `main` before the evening (R1 open item 4, no guard against a feature branch at 05:30, stands).

### 3. Backfill, seeding and cost

Seeding procedure: section 2 (explicit `--from`). `fetch` clamps `--to` to settled days (`src/cli/harvest.mjs:188`), walks one UTC day at a time and commits each day (`fetch-loop.mjs:67-75`), so an interrupted backfill resumes. Cost per message is one `minimal` and one `full` read plus one list per day (`src/adapters/gmail-api-source.mjs:116-121`, `:129-132`), sequential. Gmail quota headroom is unverified.

Volume is still unreconciled (OQ-09, backfill depth). The three figures and what each implies for raw size, at 43 to 65 KB a message (spike findings, item 1):

| Source of figure | Rate | Raw cache growth |
|---|---|---|
| Discovery brief: about 10 messages in 45 days | about 81 a year | about 3.5 to 5.3 MB a year (DR-0020, cache form, says 4 to 5) |
| Spike: 100 messages from the same query | unknown span | about 4.3 to 6.5 MB for the sample |
| Spike method names five messages: 2026-10-09 and four dated 2026-10-18 to 2026-10-23 (inference, unverified) | about 0.7 a day, about 250 a year | about 11 to 16 MB a year |

Reference: today's whole cache is 14 MB for 1,310 LinkedIn records, about 10.7 KB each (verified with `du` and `find`). At the higher rate Welcome to the Jungle would match the current cache within a year. The spike's 100 may be a list page cap; this adapter pages at 500 (`gmail-api-source.mjs:19`) and the spike's own page size is not recorded (unverified). JSON escaping of the HTML adds some percent (`src/adapters/message-cache.mjs:27`, unmeasured).

Re-parse cost: every build parses every cache file (`src/cli/harvest.mjs:324`). DR-0020 rule 5 asks for the scan cost to be measured against DR-0001's budget (persist what cannot be re-derived; about 10 ms a message). The R1 figure (0.067 ms) came from a prototype, not the real reader. Measure it in the dogfood (section 6).

Start-date procedure, checkable before anything real is committed:

1. In the Gmail web UI, search `from:help@welcometothejungle.com` and note the day of the oldest message, D0.
2. In the scratch folder (section 6), fetch from 30 days before D0 to yesterday. The scratch ledger and cache are relative to the working directory (`src/cli/harvest.mjs:75-76`) and the credential is read-only and shared (DR-0011, Gmail read-only credential), so no real file moves. The 30 days is a judgement.
3. The start date passes when the 30 days before D0 each print `0 message(s)`; the sum of the printed counts equals the number of Welcome to the Jungle files in the scratch cache; there is no `quarantined` line; and the total agrees with the Gmail UI for the same window. Gmail UI dates use the account timezone while the loop uses UTC midnights (`src/core/gmail-query.mjs:1-6`), so compare totals over whole weeks, not a boundary day.
4. The pass gives a message count, a raw size and an observed rate. The human then picks D0 or a later start (H-5, start date).
5. Seed the real ledger with `--from` equal to the chosen day, after the section 2 backups. An early start costs only list calls. A late start leaves older mail unfetched and the ledger silent about it.

### 4. Privacy: where real content can leak

| Place | Exposure | Control or check |
|---|---|---|
| `.cache/messages` | Raw HTML with per-recipient click and unsubscribe tokens (DR-0020 accepts it). Directory mode 0755 and file mode 0644 today (verified with `stat`). | `.cache/` is gitignored. Recommend `chmod 700 .cache` once (H-6, cache permissions). Backups outside the repo. |
| Logs, `.cache/logs/update.*.log` | Ids, reasons, counts. Scanner refusal reasons hold tag names and a character-reference name, not body text (`src/core/html-scan.mjs:49`, `:52`, `:60`, `:68`, `:75`); card refusals hold a position and a field name (`parse-wttj.mjs:40-52`). | New canary test (below). |
| The Sheet | Advert Link carries the click-tracking URL, about 1,100 characters per card, probably per recipient (`src/core/harvest.mjs:106`; DDD-13, store the card link; spike findings, item 3). The harvester cannot delete these rows. | Scratch workbook first. Before the first real write, preview with `harvest build --target sheets --dry-run`, which is handed the reader only (`src/cli/harvest.mjs:503-511`). |
| Fixtures and tests | Invented only (DDD-15, fixtures are synthetic). The existing leak check scans `fixtures/wttj/` only (`wttj-fixture-leak-check.test.mjs:28-48`). R2 builds Gmail payloads in test code, which that check never sees. | Extensions below. |
| Commit history and the `origin` remote | A real token committed once stays in history. Repository visibility is unverified. | History check before any push (below). |
| Docs and dogfood notes | Company names, titles, links pasted from real cards. | Record dogfood results as counts and yes or no, never as text. |

Proposed extensions to the R1 leak check (each rule gets a deliberately bad string, as R1 did):

- Run the four existing rules over the decoded HTML part of every Gmail resource the R2 builders produce. The builder `aGmailResource` fixes its HTML part to a stub (`tests/acceptance/gmail-api-source/support/gmail-domain-types.mjs:182-183`), so 03b must extend it to carry a record's `htmlBody` and a Welcome to the Jungle `From`. Scan builder output at run time, not `tests/` source text: the rule self-tests hold deliberate foreign hosts (`wttj-fixture-leak-check.test.mjs:54-59`) and would fire.
- A canary test: build a synthetic HTML-only payload whose body and card link carry a unique marker string, run `fetch` and `build` through the real CLI against the loopback fake, and assert the marker is absent from stdout, stderr, every refusal line and `coverage.json`. It must be present in the cache record, so the test proves the marker travelled.
- Not a test, a command before any push: `git log -p --all | grep -E -c 'upn=u001\.[A-Za-z0-9_-]{20,}|storage\.googleapis\.com/[a-z0-9]{12}'` must print 0. Verified: it prints 0 over all refs today. The pattern comes from the token shape in the spike (item 3) and is a judgement. The existing fixtures use short invented `upn=u001.three-1` values, which it does not match.
- Optional, human's call (H-7, own-identifier denylist): a local test that reads a gitignored denylist of Dan's own name, address and employers from real mail and fails if any appears in a tracked file; it skips when the file is absent. It catches what no pattern can (a recipient name in a greeting) at the price of one more mechanism.

### 5. Test and gate changes R2 needs

No CI exists; the gate is `npm test`, whose `pretest` runs `npm run check:arch` (`package.json:9-13`). R2 needs no new dependency-cruiser rule to be safe: the four core rules (`.dependency-cruiser.cjs:8`, `:15`, `:22`, `:28`) already bind any new core file. Two optional changes:

- Housekeeping R1 left open: `core-imports-no-npm-package` is not in `EXPECTED_RULES` (`tests/architecture/layering.test.mjs:35-43`), and a sibling file holds its test instead (R1 DISTILL note, "Fold it in once the rule exists").
- One rule I recommend, human's call (H-8, boundary rule): `src/core/gmail-message.mjs` and `src/core/slim.mjs` import nothing from `src/core/sources/`, `html-scan.mjs` or `parse-wttj.mjs`. It keeps the screen in the descriptor (DR-0022 rule 3) and keeps HTML reading out of the Gmail anti-corruption layer (DR-0019 option C, convert in `toMessage`, was rejected). It needs a broken-tree entry in `EXPECTED_RULES`.

Existing tests that contradict the accepted design (verified by reading the lines):

| Test | Asserts | Contradicted by |
|---|---|---|
| `tests/acceptance/job-alert-harvester/fetch-loop.test.mjs:99-110` | A quarantined message does not block the window; `messageCount` is 2 with only `a` cached | DR-0022 rule 2 and slice 03a. A test that pins the defect, not a regression to protect (H-1, replace the quarantine test). |
| `tests/acceptance/gmail-api-source/gmail-message.test.mjs:39-43` and `gmail-source-list-read.test.mjs:137-146` | A message with only an HTML part is refused `gmail.missing-plaintext-body` | DR-0019 rule 1 and slice 03b. DESIGN deferred the code's fate to DISTILL (DR-0019 rule 5). The empty-plain-text case at `gmail-message.test.mjs:45-50` stays true. |
| `tests/acceptance/job-alert-harvester/slim.test.mjs:21-25` and `:27-37` | A slimmed record has exactly six keys; a real spill payload that carries `htmlBody` slims to six | The DESIGN component table (this file, line 910) says `htmlBody` joins the kept keys "when present". DR-0019 rule 2 says it is kept only when there is no plain-text part. The two disagree (H-2, which rule wins for `slim`). |
| `tests/acceptance/search-yield-summary/search-yield-summary.test.mjs:293-296` and the `unparsed` assertions at `:72`, `:136`, `:142`, `:283-284`, `:413`; oracle `support/yield-oracle.mjs:52`; property `search-yield-properties.test.mjs:106` | `searchYield` deep-equals the oracle; `unparsed` is one object; `harvest()` has exactly six top-level keys (the older key-set test that R1 had to touch) | Slice 02 if it adds a top-level key, turns `unparsed` into an array, or adds even a null key. Constraint for DISTILL: with LinkedIn-only input the block deep-equals today's shape, per-source rows appear only when a second source is present, and a sighting with no `sourceId` (direct unit calls) counts as LinkedIn. Keep the change inside `searchYield`. |

Checked and not contradicted: the update tests' fetch line `— <n> message(s)` (`tests/acceptance/update-subcommand/support-builders.test.mjs:149`, `update-sequence.test.mjs:113`); `FetchRefusal` is imported by name (`gmail-domain-types.mjs:21`, `update-domain-types.mjs:34`) with no key-set assertion found, so a new `fetch.message-quarantined` code is safe to add. Too weak for 03a rather than wrong: the property at `tests/acceptance/gmail-api-source/fetch-loop-async.test.mjs:165` uses a pass-through `slim`. Extend it with a generator that quarantines arbitrary ids and assert committed days contain none.

Wording in US-03b: "LinkedIn's intervals are byte-identical" cannot hold of the file, because `commit` rewrites it sorted with the new entry (`ledger-store.mjs:62-63`). Assert the LinkedIn entries deep-equal their prior values. Store-level isolation is already covered (`tests/integration/job-alert-harvester/ledger-store-source-isolation.test.mjs`); 03b needs only the CLI-level case (OQ-10, second-sender fetch, covered by a scenario not a spike).

Screen-implies-extract for 03b (DDD-16, enforcement rule and property): for generated messages, `screen(message) === null` implies `extract(message)` returns at least one row without throwing. The generator starts from each `fixtures/wttj/*.json` `htmlBody` and applies mutations: card count 0 to 4, paragraph count 2 to 4, detail lines 0 to 3, missing `strong`, unknown character reference, unbalanced or stray tag, comment, truncation at a random offset. The contrapositive gives one example per refusal in `parse-wttj.mjs:40`, `:45`, `:52`, `:62`, `:64`, `:67`. The cheapest way to hold it by construction is a screen that runs the extractor and maps its refusal; that scans the HTML twice at fetch. DISTILL writes the property first and the crafter chooses the form.

### 6. Dogfood plan

Goal: the first real Welcome to the Jungle fetch and build, with no real file moved. Run it after 03b is merged and one 05:30 run is observed. Nothing here is committed or pasted into a doc.

1. Make a scratch folder outside the repository and `cd` into it. Copy the real `.cache/messages` into `<scratch>/.cache/messages` so a build sees LinkedIn and Welcome to the Jungle together. Run every command as `node <repo>/src/cli/harvest.mjs ...` from the scratch folder; the cache and ledger resolve against the working directory (`src/cli/harvest.mjs:75-76`). The scratch ledger starts empty, which a `--source wttj` fetch needs.
2. Fetch one known day, then one week, then the start-date procedure's range (section 3).
3. Rebuild offline: `harvest --in <scratch>/.cache/messages --out <scratch>/out.xlsx`. The rebuild form prints no yield (`src/cli/harvest.mjs:288-313` never calls `printSearchYield`). For the yield run `harvest build --dry-run` in the scratch folder; it needs no network and writes nothing (`:424-429`).
4. Time the rebuild over a folder holding only Welcome to the Jungle files and divide by the message count: that is the scan cost per message against the budget of about 10 ms (DR-0020 rule 5).

What Dan inspects by eye:

- Fetch output: one `— <n> message(s)` line per day, no `quarantined` or refusal line, exit 0.
- `<scratch>/.cache/coverage.json`: one `wttj` interval from the start to yesterday, `messageCount` equal to the sum printed, and no `linkedin` entry (the scratch ledger holds none).
- Rebuild stderr: no `unparsed message` and no `unclaimed message` line. Any such line is a finding (R-2, builder-generated class names may change, in DESIGN risks).
- Five digests chosen by Dan, compared with the Gmail UI: card count, company, title, location, salary form. The `£` forms and `Salary above your minimum` are the cases DISTILL R1 could not test with real mail (audit gaps C1b and (d)).
- Jobs rows against cards: rows should not exceed cards, and fewer rows means the fuzzy key merged cards across messages (`Times Seen` above 1). Source reads `Welcome to the Jungle`.
- Advert Link: non-empty and an `https` URL. Do not open it; a request registers a click (OQ-04).
- The yield from `build --dry-run`: a `(no search term) Welcome to the Jungle` row with `unique` `-`, LinkedIn's named rows equal to a LinkedIn-only run, and `all searches` found equal to the Jobs row count (US-02 AC-1 and AC-3).
- US-03a KPI, listed ids against cached records: in the scratch cache, the Welcome to the Jungle file count equals the printed total. Separately, the real ledger says 1,316 LinkedIn messages against 1,310 files (verified). The six may be past quarantines counted as covered (P3) or double counting when overlapping commits merge (`coverage.mjs:54-58` sums counts). Unexplained, unverified; the check is informative, not a gate.

R-1 check (the fuzzy key may merge two adverts with one title): a throwaway script kept outside the repository imports `extractWelcomeJobs` from `src/core/parse-wttj.mjs`, reads the scratch records, groups rows by company and title, and prints to the terminal only the count of groups whose salary differs. Limit found: a row carries `minSalary` and `maxSalary` for sterling only (`parse-wttj.mjs:57`). The DDD-14 (sterling only, raw salary text kept on the row) statement is not true of the code, so a difference between two dollar, euro or `Salary above your minimum` forms is invisible. See H-9 (raw salary text on the row). Any non-zero group count goes to the human before R3 (DDD-09, fuzzy key without salary, risk R-1).

### 7. Decisions and open questions for the human

None is decided here. DISTILL R2 should not start until H-1, H-2 and H-3 are answered.

| ID | Question | Recommendation |
|---|---|---|
| H-1 (replace the quarantine test) | `fetch-loop.test.mjs:99-110` pins the defect DR-0022 rule 2 reverses. Replacing it is a test change the standing order forbids without your say. | Authorise replacement by its inverse, in 03a's first commit, with the test titled for DR-0022 rule 2. Edit no other existing test. The same applies to the two HTML-only refusal tests in section 5, after you decide whether the neither-part refusal keeps its code (recommend: keep `gmail.missing-plaintext-body`, narrow the tests to "no text part and no HTML part"). |
| H-2 (which rule wins for `slim`) | DESIGN table says `htmlBody` is kept when present; DR-0019 rule 2 says only when there is no plain-text part; `slim.test.mjs:27-37` pins six keys for a payload with both. | Follow DR-0019 rule 2 (accepted record, and the test agrees). Correct the DESIGN table line at its source. |
| H-3 (`ingest --complete` has the same defect) | `runIngest` commits the window with `entries.length` after skipping quarantined entries (`src/cli/harvest.mjs:111-128`). DR-0022 and slice 03a scope the fetch loop only. | Decide in or out of 03a. Recommend refusing `--complete` when any entry is quarantined (small, same rule), or record the path as known and retire it. |
| H-4 (scratch cache or real cache) | After the dogfood, does Welcome to the Jungle mail enter the real cache before R3? If it does, rows reach the Sheet at the next build but are not refreshed unattended until `update` loops sources. | Keep it in scratch until R3 merges. R3 then seeds the real ledger with an explicit `--from` that the section 3 procedure already verified. R2's live impact stays LinkedIn fetching only. |
| H-5 (start date) | Earliest message, or a fixed window (OQ-09, backfill depth). | Decide after the section 3 procedure reports a count and a size. Default: earliest message, since an early `--from` costs list calls only. |
| H-6 (cache permissions) | `.cache` is 0755 with 0644 files; the credential store enforces stricter. Real HTML adds per-recipient tokens. | `chmod 700 .cache` once by hand; no code. Unverified whether other accounts exist on this machine. |
| H-7 (own-identifier denylist) | Optional local leak test for names and employers no pattern can catch. | Skip until a first real fixture leak is found, as a mechanism with no observed need (cognitive load tax). |
| H-8 (boundary rule) | Add the `gmail-message.mjs` and `slim.mjs` import rule from section 5. | Add it with its broken-tree entry. |
| H-9 (raw salary text on the row) | Add a field to the row so the R-1 check sees non-sterling differences, or accept a sterling-only check. | Accept sterling-only for the dogfood (no `src/` change). Revisit if R-1 finds any collision. |
| H-10 (wedged day) | A persistent set-aside message stops every 05:30 run at that day, since the loop stops at the first failing day and `update` starts from the earliest covered day (DR-0016 rules 5 and 6). The escape is deferred (DR-0022 Exceptions). | Write a manual runbook now, no code: fix or loosen the screen; or, knowingly, add that day to the ledger by hand, which records a day with a missing message. The notification makes the wedge loud. Revisit if one happens. |
| H-11 (yield record) | The per-source yield refinement of DR-0015 (search yield derived) is "raised at slice 02" in the DESIGN table. | Raise it, one decision per record, at slice 02. |

Contradictions found between existing documents and the code (none corrected here; outside this section):

- DDD-14 (sterling only, raw salary text kept on the row) and slice 05 line 18: the row has no salary text field (`src/core/parse-wttj.mjs:57`).
- The DESIGN component table (line 910), `slim` keeps `htmlBody` "when present": disagrees with DR-0019 rule 2 and with `slim.test.mjs:27-37`.
- DR-0022 Context cites the ledger merge defect at `coverage.mjs:54-58`, `:61-71` and `ledger-store.mjs:62` as current and says neither was executed. It was fixed in PR 13 (`coverage.mjs:60-87` now merges per source). The DESIGN contradiction K-1 repeats it as historical text.
- DR-0019, DR-0020, DR-0022 and DR-0023 headers say `status: accepted` while their Decision text still reads "Proposed" (DR-0019, DR-0020, DR-0022, DR-0023 verified).
- Slice 02 "Production data" and the US-02 framing: the rebuild form prints no yield, so the slice's dogfood command shows nothing; and named LinkedIn rows are already unaffected by a second source, so the at-risk figures are the term-less row and the total.
- US-03b scenario "LinkedIn's intervals are byte-identical" is not true of the file; see section 5.

### [REF] R2 decisions taken before DISTILL

Decided by the human on 2026-11-11, accepting the recommendations in section 7 above.

| Id | Decision |
|---|---|
| H-1 (replace tests that pin the quarantine defect) | Authorised. DELIVER may replace `fetch-loop.test.mjs:99-110` (quarantine does not block the window), and may update the two HTML-only refusal tests (`gmail-message.test.mjs:39-43`, `gmail-source-list-read.test.mjs:137-146`), because DR-0022 and DR-0019 reverse what they pin. Each replacement is reviewed in its slice's diff. |
| H-2 (when `slim` keeps `htmlBody`) | DR-0019 rule 2 wins: `htmlBody` is kept only when there is no plain-text part. The DESIGN component table line "when present" (line 910) is stale and is corrected at delivery. |
| H-3 (`runIngest` has the same defect) | Out of scope for slice 03a, as DR-0022 says. Tracked as a follow-up after R2 because the courier skill uses that path. |

## Wave: DISTILL / [REF] R2 Acceptance Tests

Doc type: Reference. Scope: release R2 "Fetch and count" (US-02 yield stays truthful, US-03a coverage integrity, US-03b HTML-only message fetched). US-04 (release R3) is out of scope. Date: 2026-11-16. Nothing under `src/` was written, nothing was committed, and no existing test was edited. No test calls Gmail, Sheets or any real host: `fetch` and `update` run as real subprocesses against the Gmail loopback fake, and every record is invented. Reconciliation passed, 0 contradictions: this file holds all upstream waves. Decisions applied: H-1 (replace tests that pin the quarantine defect), H-2 (`htmlBody` kept only without a plain-text part) and H-3 (`runIngest` out of scope). Paradigm functional; Tier A only (no Tier B: no state machine over a domain-rich journey).

### [REF] Scenario list with tags

| Story | Test file (`tests/acceptance/job-alert-harvester/`) | Tests | Tags |
|---|---|---|---|
| US-03a | `fetch-coverage-integrity.test.mjs` | 20 (16 RED, 4 guards) | `@driving_port` loop over in-memory doubles, one property; `@driving_port` descriptor screens; `@driving_adapter` `fetch` (LinkedIn) and `update` as subprocesses |
| US-03b | `welcome-html-only-fetch.test.mjs` | 45 (37 RED, 8 guards) | `@pure` `toMessage`, `slim(payload, screen)` and `wttj.screen` (two properties); `@driving_adapter` `fetch --source wttj`; privacy canary and builder leak check |
| US-02 | `welcome-yield-per-source.test.mjs` | 14 (5 RED, 9 guards) | `@driving_adapter` dry-run `build`; `@pure` `harvest()` and the formatter (two properties); LinkedIn-only baseline guard |

Total 79 new tests: 58 RED, 21 green guards. Mapping: US-03a AC-1 (day not committed), AC-2 (retry reads only what is missing), AC-3 (descriptor owns the screen, including a LinkedIn record with no `plaintextBody`) and `update` exiting 1 with no build; US-03b AC-1 to AC-4 (HTML-only cached with raw HTML, `slim` rule, screen implies extract, new source seeded from an explicit start date); US-02 AC-1 to AC-4 (own row, LinkedIn rows unchanged, total equals Jobs rows, nothing printed where nothing was).

### [REF] Pinned wording and decisions (flagged for human review)

The stories left these open. Each is pinned by a test and is a candidate for change at review.

1. Refusal code `fetch.message-quarantined`. `fetch` stops at the first day holding a set-aside message, names the code, the message id and the reason on stderr, and exits 1. Healthy messages of that day are still cached, days before it stay committed, later days are not read.
2. `descriptor.screen(record)` returns `null` (keep) or a non-empty reason string (set aside). `slim(payload, screen)` takes the screen as its second argument (DESIGN pins this shape). The LinkedIn screen keeps the 1024-character minimum and the `/jobs/view/` link, and now also sets aside a record with no `plaintextBody` (DR-0019 rule 3: quarantine, not throw).
3. The neither-part refusal (no text part, no HTML part, or empty HTML) keeps the code `gmail.missing-plaintext-body` (DR-0019 rule 5 left the code to DISTILL).
4. Yield row label is `(no search term) Welcome to the Jungle` (DDD-11), after the named searches and before `all searches`, `unique` shown `-`, printed only inside a block that already prints.
5. The data shape of `searchYield` for a second source is not pinned. The tests read printed rows and `total` figures; a baseline guard pins the LinkedIn-only shape key for key.
6. The sender-matches-nothing refusal (`gmail.sender-matches-nothing`) is pinned by code only. The story says the probe "names the sender"; today's text is the code alone, so the guard pins today's behaviour and does not assert the sender appears.
7. "Byte-identical" LinkedIn ledger entries (US-03b) are asserted as deep-equal, `completedAt` included, as the DEVOPS note already says.

Specification ambiguity, not blocking: when the newest sighting in the cache is a Welcome to the Jungle one, DR-0015 rule 4's 28-day window ends on it and LinkedIn's recent block would move. Every digest in the tests is dated inside LinkedIn's own window and neither reading is pinned. Raise at DELIVER slice 02.

### [REF] Test placement, fixtures, helpers

- Placement beside the R1 tests. No new fixture under `fixtures/wttj/`: the 13 R1 records are reused, re-dated and re-numbered by `aDigest`.
- `support/fetch-loop-doubles.mjs` (in-memory mailbox, ledger and cache, `slimPassthrough`, `slimSettingAside`, `runLoop`, `observedLoop`), `support/wttj-fetch.mjs` (builds an HTML-only Gmail resource from a record in single and alternative shapes, nested; `anOperatorWith`, `operatorFetches`, ledger and cache observers, `observedFetch`), `support/wttj-mutations.mjs` (thirteen ways a digest can drift, with `HARMLESS` and `HARMFUL` lists checked against the extractor on four fixtures), `support/linkedin-yield-baseline.json` (captured from current code for the LinkedIn fixtures plus variants, `theCohort` and `theSpreadCohort`).
- Mandate 8: every test that changes observable state asserts through `assertStateDelta` with a port-exposed universe (cache ids, each source's ledger entries, printed yield rows).

### [REF] Driving-port coverage and adapter coverage

Subprocess (layer 3, example-only): `harvest fetch --source linkedin`, `fetch --source wttj`, `update`, `build --dry-run`, `build --out`. In-process (layers 1 to 2, properties allowed): `runFetchLoop`, `toMessage`, `slim`, both descriptors' `screen`, `harvest()`, `formatSearchYield`. The existing Gmail adapter gets a new real-I/O path through the loopback fake (an HTML-only resource); no new driven adapter. A privacy canary puts a marker in the body and checks stdout, stderr and the ledger; the leak check over the builder output allows the From and Subject headers only. Not assertable offline: that the tracking link is never requested.

### [REF] Test status

`npx vitest run`: 1721 tests; 1663 pass (all 1642 existing plus 21 guards), 58 fail. Per file: `fetch-coverage-integrity` 16 red, 4 green; `welcome-html-only-fetch` 37 red, 8 green; `welcome-yield-per-source` 5 red, 9 green. The 58 are RED, not BROKEN: no import or syntax error, and each fails on an assertion about missing behaviour (a set-aside message treated as satisfied and the day committed; an HTML-only message refused with `gmail.missing-plaintext-body`; `slim` and the screens ignoring the screen argument or the descriptor owning none; no per-source yield row). No test is marked skip. The mutation lists were checked against the current extractor only; no scratch prototype of the delivered code was built, so satisfiability rests on the DR text, not a trial implementation.

### [REF] Existing tests DELIVER must replace under H-1

Not edited here. Each stays green until DELIVER changes the behaviour it pins, and each replacement is reviewed in its slice's diff.

| Existing test | Why it reverses | New assertion it needs |
|---|---|---|
| `fetch-loop.test.mjs:99-110` (quarantine does not block the window) | DR-0022 rule 2 | A quarantined message makes the loop refuse with `fetch.message-quarantined` and leaves that day uncovered |
| `gmail-message.test.mjs:39-43` (HTML-only message refused) | DR-0019 rules 1 and 2 | A message with no text part and no HTML part is refused with `gmail.missing-plaintext-body`; an HTML-only message is read |
| `gmail-source-list-read.test.mjs:137-146` (HTML-only refused on the list read) | DR-0019 rule 1 | Same as above through the list read |

Not reversed, and must stay green: the slim six-key tests (H-2 keeps `htmlBody` only without a plain-text part, so a record with a plain-text part keeps its six keys), and the search-yield key-set and single-object `unparsed` assertions (they reverse only if DELIVER changes the LinkedIn-only shape, which the baseline guard forbids).

### [REF] Self-completeness audit (nw-at-completeness-check)

13 of 15 pass: COMPLETE (self-assessed, not run through a reviewer). Failing: C1b (no test at a day with several hundred messages or at an interval boundary beyond the seeded start date) and C7c (no concurrent `fetch` and `update` run; DEVOPS treats the courier job and a manual run as non-overlapping, so this is an accepted gap, not routed). C2a, C2b, C4b and C7a count as passing: ledger commit is covered by the state-delta tests, no inverse operation, no network beyond the loopback fake. Tests tagged `@error` number 28 of the 79 (11, 12 and 5 by file), 35%, under the 40% target; table-driven tests (`it.each` over mutations and fixtures) are counted once each by the tag, so the share of error cases by example is higher. Not measured further.
Non-blocking specification gaps, none returned as `CLARIFICATION_NEEDED`: the recent-window shift (above); whether `update` should name the set-aside message id (pinned: it names the fetch stage only); the fetch-stage refusal code for a neither-part message is kept, not renamed.

### [REF] Left for R3

US-04 (the `install` and `status` side). Not decided here: removal of the unused descriptor `dedupKey`, and the `runIngest` path (H-3).

### [REF] How the red tests are held

The user's R1 convention applies: the 58 RED tests are committed as `it.skip` by the user, so the suite stays green on the branch, and each DELIVER slice enables its own tests one at a time. Suggested order: 03a (`fetch-coverage-integrity`, first the loop test that names the id and reason), then 03b (`welcome-html-only-fetch`, `toMessage` first), then 02 (`welcome-yield-per-source`). Guards stay green throughout. This DISTILL left every test live and unskipped, so `npm test` is red until DELIVER.

### [REF] How the R2 red tests are held

Same convention as R1 (see "How the red tests are held"): the 58 RED tests are committed as `it.skip` (`it.skip.each` for the table-driven ones), and each DELIVER slice enables its own, one at a time, as the first step of its cycle. Counts: 79 new tests, 58 skipped, 21 green guards; `npm test` is 1663 passed, 58 skipped. Skips per file: `fetch-coverage-integrity.test.mjs` 16 (slice 03a), `welcome-html-only-fetch.test.mjs` 37 (slice 03b), `welcome-yield-per-source.test.mjs` 5 (slice 02). The three older tests that H-1 authorises DELIVER to replace stay green until their behaviour changes. `grep -rn "it\.skip" tests/acceptance/job-alert-harvester` must be empty when R2 ships.

### [REF] R2 pinned wording accepted

Accepted by the human on 2026-11-16: the eight wordings pinned in the R2 DISTILL section stand as written. They are: `fetch` stops at the first day with a set-aside message (`fetch.message-quarantined`, id and reason on stderr, exit 1); `screen(record)` returns `null` or a reason string and `slim` takes it as its second argument; the neither-part refusal keeps `gmail.missing-plaintext-body`; the yield row label and its `-` for unique; no pinned `searchYield` shape for a second source; the no-match probe pins the code only; LinkedIn's ledger entry is asserted deep-equal; `update` exits 1, names the fetch stage and does not name the message id. Still open, decided when slice 02 is delivered: whether the 28-day window (DR-0015 rule 4, window by newest sighting) ends on a Welcome to the Jungle sighting.

### [REF] One slice 03a test moves to slice 03b

Decided by the human on 2026-11-17. The test at `fetch-coverage-integrity.test.mjs:269` (a LinkedIn message with no plain-text part is set aside and named) stays `it.skip` after slice 03a. It needs `toMessage` to stop throwing `gmail.missing-plaintext-body` on an HTML-only resource, which is slice 03b's change, together with the replacement of `gmail-message.test.mjs:39-43` and `gmail-source-list-read.test.mjs:137-146` (H-1). Slice 03b enables it as part of its own cycle, so the 03b skip count is 37 plus this one.

## Wave: DISTILL / [REF] Slice 03c Acceptance Tests (subject filter)

Doc type: Reference. Scope: slice 03c, DR-0025 (a source may narrow its Gmail query by subject, status proposed, tests requested by the human). Date: 2026-11-18. Branch `docs/dr-0025-subject-filter`, cut from `main` holding R1 and R2. Nothing under `src/` was written, nothing was committed, and no existing test was edited. No test calls Gmail, Sheets or any real host, and no real credential or `.cache/` was read: `fetch` runs as a real subprocess against the Gmail loopback fake and every message is invented. Reconciliation passed, 0 contradictions: DR-0025 refines the coverage-commit decision (DR-0022) and leaves its rules 2 and 3 intact, and the earlier waves are silent on subjects. Paradigm functional; Tier A only (no state machine over a domain-rich journey).

### [REF] Scenario list with tags

All in `tests/acceptance/job-alert-harvester/welcome-subject-filter.test.mjs`: 40 tests, 25 RED, 15 green.

| DR-0025 rule | Tests | Tags | Status |
|---|---|---|---|
| 1 query gains `subject:"<term>"` after the sender | `gmailWindowQuery` puts the term between sender and bounds (single day, multi-day, year boundary); `fetch --source wttj` sends exactly that listing query | `@pure`, `@driving_adapter` | 4 RED (3 pure, 1 `fetch`) |
| 1 no subject means byte-identical query | `gmailWindowQuery` with no subject or `subject: undefined` (two cases); LinkedIn `fetch` sends `from:<sender> after:<n> before:<n>` and a bare-sender probe | `@pure`, `@driving_adapter` | 3 green |
| 1 escaping (flagged below) | 7 special-character terms carried unchanged; 5 refused terms (quote, quote that injects a term, backslash, line break, tab); blank term refused (2 cases, one test); two properties (any acceptable term gives one quoted phrase; any term with a quote is refused) | `@pure`, `@error`, `@property` | 15 RED (1 blank-term test, 7 unchanged, 5 refused, 2 properties) |
| 2 Welcome to the Jungle's term is `New match` | `wttj.subject` is `New match`; `linkedin.subject` is undefined | `@pure` | 1 RED, 1 green |
| 3 probe stays `from:<sender>` | the wttj probe is the bare sender (inside the rule 1 `fetch` test); LinkedIn probe the same; a mailbox with no mail from the sender still refuses `gmail.sender-matches-nothing` even when other mail says "New match"; a sender whose only mail is an onboarding email is not refused and its day is covered with 0 messages | `@driving_adapter`, `@error` | 1 RED, 1 green (the probe assertions inside the rule 1 `fetch` tests are counted there) |
| 4 matching but unreadable still sets the day aside | a "New match" message with no card stops the run (`fetch.message-quarantined`, id named, day uncovered); a broken digest beside a confirmation names the digest only | `@driving_adapter`, `@error` | 1 RED, 1 green |
| 5 covered by the digest alone, `messageCount` 1, exit 0 | digest plus onboarding plus application confirmation on one day (`@walking_skeleton`); three days interleaving digests and non-alert mail, counting only digests | `@driving_adapter` | 2 RED |
| 6 non-alert bodies never requested | no `messages/<id>` get, in either format, for the non-alert ids (also asserted in the interleaved and broken-digest tests) | `@driving_adapter` | 1 RED |
| fake fidelity (support check, not a product rule) | `subjectMatches` over nine subject and term pairs | `@pure` | 9 green |

Counts by status: RED 25 (18 `gmailWindowQuery` tests: 3 rule 1 shape, 1 blank term, 7 unchanged characters, 5 refused terms, 2 properties; 1 descriptor; 6 `fetch` tests: the wttj listing query, the non-alert-only day, the three rule 5 and 6 tests, the broken digest beside a confirmation), green 15 (2 no-subject query, 1 LinkedIn descriptor, 9 fake checks, 3 `fetch` guards: LinkedIn query, sender refusal, hollow "New match" message). Tests that are error, edge or property cases: 21 of 40 (over 40%).

### [REF] Driving ports, fixtures and fake changes

Ports: `gmailWindowQuery(window, { sender, subject })` (pure, in-process, layers 1 to 2, properties allowed); the `wttj` and `linkedin` descriptors (data); `harvest fetch --source <id> --from <d> --to <d>` as a subprocess over the loopback fake (layer 3, example-only). The adapter option that carries the subject from the descriptor to `createGmailApiSource` is not pinned: the end-to-end `fetch` tests observe only the queries the fake received. No new driven adapter.

Fixtures (all support, no `src/`): `support/wttj-fetch.mjs` gains `NonAlert` (the two subjects), `aNonAlertMessage` (an invented HTML-only message from the Welcome sender with no card), `listQueriesOf` (every list `q` the fake saw, probe first) and `messageIdsAskedFor` (every `messages/<id>` get, any format). `tests/acceptance/gmail-api-source/support/gmail-fake.mjs` gains `subjectMatches` (exported) and a `subject:` term in its list filter. No fixture was added under `fixtures/wttj/`; digests reuse the 13 R1 records through `aDigest`.

Fake fidelity. The fake takes `subject:"<phrase>"` or `subject:<word>` out of `q` before reading the other terms, and keeps a message when the term's words, lowercased and split on non-letter, non-digit characters, appear in order and next to each other among the subject's words. So it is case-insensitive, matches whole words (not prefixes, so `Renewmatch` does not match `New match`), ignores punctuation, and matches anywhere in the subject, which is what DR-0025's Exceptions say Gmail does. Not modelled: stemming, accent folding, Gmail's handling of hyphens, apostrophes and mixed scripts, and any rejection of a malformed query (an unbalanced quote). It is unverified against live Gmail, because no real fetch may run here. A query with no subject term filters exactly as before, so no existing test changed: the full suite shows 1736 passing and only this file failing.

A listed message is always fetched once in `minimal` format by the adapter's list step, so "no get for an id" proves the message was neither listed nor read. The listing response itself is not recorded by the fake.

### [REF] Test status

`npx vitest run tests/acceptance/job-alert-harvester/welcome-subject-filter.test.mjs`: 40 tests, 25 failed, 15 passed. Full suite: 1761 tests, 1736 pass, 25 fail, all 25 in this file; every existing test still passes. The 25 are RED, not BROKEN: each fails on an assertion about missing behaviour (the query has no subject term, `wttj.subject` is undefined, a blank or quoted term is accepted, the non-alert mail is listed, read and quarantined so `fetch` exits 1 instead of 0, or its id appears in stderr). None fails on an import or setup error. Per file: `welcome-subject-filter.test.mjs` 25 red, 15 green; `gmail-fake.mjs` and `wttj-fetch.mjs` are support (no tests of their own). No test is marked skip: the lead applies the convention. Satisfiability rests on DR-0025's text, not a trial implementation.

### [REF] Pinned wording and decisions (flagged for human review)

DR-0025 left these open. Each is pinned by a test and is a candidate for change at review.

1. Escaping rule. A subject term that is blank, or holds a double quote, a backslash or a control character (line break, tab), is refused by `gmailWindowQuery` with an error naming `subject`. Every other character goes inside the quotes unchanged, including colons, parentheses, `&`, apostrophes, accented letters and text that looks like another term (`after:5`). Reason: Gmail has no documented way to escape a quote inside a phrase, so the safe choice is to refuse, and a descriptor is static data authored by the developer, so a loud refusal costs nothing at runtime. Unverified: whether a backslash is harmful in a Gmail phrase; it is refused to be safe, and the test would relax if a live check showed otherwise. The refusal is a plain `Error`, not a coded refusal.
2. Option name. The pure function takes `subject` beside `sender`, and the descriptor field is `subject`. A descriptor without it, or with `undefined`, gets today's query exactly.
3. Blank term. A blank term is refused rather than treated as "no subject", because a blank term would look narrowed and select every message.
4. Probe. The sender probe is exactly `from:<sender>` (with `maxResults` 1, not pinned) and no subject term. A sender whose only mail is non-alert mail is not refused; its day is covered with 0 messages.
5. Rule 4 wording. A matching but unreadable message keeps the existing `fetch.message-quarantined` refusal naming its id; the other mail on that day is not named.
6. The two non-alert subjects are the ones the human gave. The application confirmation names a real company (Goodnotes) as the invented message's subject. Say if that should be made up.

### [REF] Self-completeness audit (nw-at-completeness-check)

11 of 15 pass: ACCEPTABLE_WITH_DOCUMENTED_GAPS (self-assessed, not run through a reviewer). Failing:
- C1b: no test at a boundary of the listing: a day with enough alerts to need a second list page, or a subject that ends or starts on the term (the fake check covers whole-word matching, the product tests do not).
- C3: the number of alerts on a day is covered at 0 (quiet day) and 1, not at many (several digests beside non-alert mail).
- C4a: no "fetch the same mixed day twice" test in this file. The earlier re-run test (US-03b) covers a second run for digests alone and does not include non-alert mail.
- C6c: a rejected term is a plain error pinned by a message pattern, not a member of a closed set of coded refusals.
Passing by applicability: C2a and C2b (no new state machine), C4b (no inverse operation), C7a, C7b and C7c (no network beyond the loopback fake, no concurrency claim, a manual run and the courier job are treated as non-overlapping in DEVOPS). Passing: C1a, C5a (subject present and absent), C5b (LinkedIn unaffected), C6a (blank, quote, backslash, control), C6b (quarantine and sender-matches-nothing each triggered).
Non-blocking specification gap, not returned as `CLARIFICATION_NEEDED`: DR-0025's own disadvantage, that a sender who changes the subject silently makes days read as quiet, has no test and cannot have one offline. The Exceptions section names the manual check.

### [REF] Left for DELIVER and the human

- Make the 25 RED tests pass: `gmailWindowQuery` takes `subject`, the `wttj` descriptor carries `New match`, the CLI passes the descriptor's subject to the Gmail adapter, and the adapter's list query (not the probe) uses it. The loop and the screen need no change.
- The human decides whether the escaping rule above stands and whether DR-0025 moves from proposed to accepted.
- Unverified: real Gmail's `subject:` behaviour (fake fidelity above); that the real digest subjects all contain `New match` beyond the two DR-0025 cites; that the update subcommand (release R3) needs no test of its own, since it runs the same fetch.
- How the red tests are held: the R1 and R2 convention applies. The lead commits the 25 RED tests as `it.skip` (`it.skip.each` for table-driven ones) and DELIVER enables them one at a time; `grep -rn "it\.skip" tests/acceptance/job-alert-harvester` must be empty at release.

## Wave: DELIVER / [REF] Slice 03c

Subject filter (DR-0025, accepted). The 25 held tests were enabled one at a time and now pass; `welcome-subject-filter.test.mjs` has 40 tests, 40 green, 0 skipped.

What changed:
- `gmailWindowQuery(window, { sender, subject })` writes `subject:"<term>"` after the sender. A term that is blank, or holds a double quote, a backslash or a control character, throws a plain `Error` naming `subject` (DR-0025 rule 7). No subject gives the byte-identical query.
- Descriptors gain an optional `subject`: `wttj` is `New match`, `linkedin` has none.
- `createGmailApiSource` takes `subject` and uses it for the day listing only. The sender probe stays `from:<sender>`.
- `harvest fetch` passes `descriptor.subject` to the adapter.

Files: `src/core/gmail-query.mjs`, `src/core/sources/wttj.mjs`, `src/adapters/gmail-api-source.mjs`, `src/cli/harvest.mjs`, `docs/reference/cli.md`. Tests un-skipped, not otherwise edited: `tests/acceptance/job-alert-harvester/welcome-subject-filter.test.mjs`.

Unverified: real Gmail's `subject:` behaviour (the loopback fake only); no live fetch was run.

## Wave: DISTILL / [REF] Slice: tbody end tag (DR-0026)

Doc type: Reference. Scope: DR-0026 (the scanner closes an open tbody when its table closes, status accepted 2026-12-07), which refines DR-0021 (HTML in core is read by a small scanner) rule 4. Date: 2026-12-07. Branch `fix/scanner-omitted-tbody-end`, cut from `main`. Nothing under `src/` was written, nothing was committed, and no existing test or fixture was edited. No test calls Gmail, Sheets or any real host, and no real credential or `.cache/` was read: `fetch` runs as a real subprocess over the Gmail loopback fake, every digest is an invented record from `fixtures/wttj/` with one tag dropped, duplicated or added, and no markup, wording or link from a real digest appears in the tests or their support. Reconciliation passed, 0 contradictions: DR-0026 leaves DR-0022 (coverage claims only cached days) rules 2 and 3 in force, keeps the scanner in `src/core` with no new dependency, and the earlier waves say nothing about optional end tags. Paradigm functional; Tier A only (no state machine over a domain-rich journey).

### [REF] Scenario list with tags

All in `tests/acceptance/job-alert-harvester/welcome-omitted-tbody-end-tag.test.mjs`: 22 tests, 7 RED, 15 green.

| DR-0026 rule | Tests | Tags | Status |
|---|---|---|---|
| 1 the tree is identical to the one the closing digest gives | four digests read to the rows their closing twin gives (one card; three cards with every card's end tag dropped; three cards with the outer layout table's end tag dropped; two cards with only the first dropped), each asserting the whole build model is equal and nothing is reported unreadable | `@pure` | 4 RED |
| 1 as a law over every readable digest | property: for any of the 11 readable invented digests, dropping every card table's `</tbody>` leaves the build model unchanged | `@pure`, `@property` | 1 RED |
| 1 the digest is kept, not set aside | the `wttj` screen returns null for the three-card digest with no card end tag, and the extractor reads its three cards | `@pure` | 1 RED |
| 1 the fetch no longer stops | `fetch --source wttj` caches that digest with its raw HTML, reports one message, records the day and exits 0 with no set-aside line | `@driving_adapter`, `@real-io` | 1 RED |
| 2 no other element is closed implicitly | an omitted `</tr>`, an omitted `</td>`, a head section with no `</thead>` and a foot section with no `</tfoot>` each stay set aside, each asserted against its exact present-day reason | `@pure`, `@error` | 4 green |
| 2 a tbody is closed by its own table's end tag only | an open tbody met by `</a>` (the card's `</tbody>` and `</table>` both dropped) stays refused with `closing tag </a> does not match an open element` | `@pure`, `@error` | counted in rule 3 below |
| 2 the fetch still stops on another break | `fetch --source wttj` still exits 1 with `fetch.message-quarantined` naming a digest whose `</tr>` is omitted, and records nothing | `@driving_adapter`, `@error`, `@real-io` | 1 green |
| 3 today's refusals are unchanged | four breaks (a `</tbody>` with no open tbody; a tbody still open at the end of the document; an open tbody met by a closing tag that is not its table's; an emphasis end tag closing a strong element), each through the screen with its exact reason, and each through the build model as one unreadable message with no row | `@pure`, `@error` | 8 green |
| 4 a digest that already scans cleanly is unchanged | property: for any of the 11 readable digests with up to three harmless drifts applied (`HARMLESS` of `support/wttj-mutations.mjs`), the screen keeps it and the reader finds exactly one card per advertised card, counted from the digest's own anchors; plus the one invented digest that refuses on its content (`card-without-title`, no title in its card) still refuses with `card 1 has no title` | `@pure`, `@property`, `@error` | 2 green |

Counts by status: RED 7 (4 same-rows examples, 1 same-rows property, 1 screen, 1 `fetch`), green 15 (4 rule 2 examples, 8 rule 3 examples, 1 `fetch` guard, 1 clean-digest property, 1 content-refusal guard). Tests that are error, edge or property cases: 16 of 22.

Rule 4's second half, that every harmful drift still refuses, is already pinned by the existing `HARMFUL` table in `welcome-html-only-fetch.test.mjs` (the screen sets aside every harmful drift) and by the whole suite; it is not duplicated here.

### [REF] Driving ports, fixtures and support

Ports, all already used by this feature's tests: `harvest(messages)` (the pure build-model driving port, in-process, properties allowed) and the `wttj` descriptor's `screen(message)` and `extract(message)` (data and pure functions, the same port `welcome-html-only-fetch.test.mjs` uses), plus `harvest fetch --source wttj --from <d> --to <d>` as a real subprocess over the loopback fake (layer 3, example-only). `scanHtml` of `src/core/html-scan.mjs` is **not** a test port: no existing test imports it, every existing test reaches the scanner through the reader, so the tree equality of DR-0026 rule 1 (the tree is identical) is observed as equality of the whole build model instead of equality of trees. Rows carry the card's employer, title, location, link and salary, so two digests that agree on the model agree on every card the reader takes from the tree.

Fixtures: no file was added under `fixtures/wttj/`, and no fixture was edited. The digests come from the 13 invented records already there, through `welcomeAlertRecord` and `aDigest`, which is the synthetic digest builder this feature has used since release R1.

New support, one file, `tests/acceptance/job-alert-harvester/support/wttj-end-tags.mjs`: each end-tag shape is `{ name, apply(html) -> html }`, and a shape that must keep refusing also carries the `reason` the scanner gives for it today. Shapes: the first card table's `</tbody>` dropped (the shape DR-0026 describes, an anchor-wrapped table whose tbody sits inside outer layout tables); every card table's dropped; the outer layout table's dropped; `</tr>` dropped; `</td>` dropped; a `<thead>` row added with no `</thead>`; a `<tfoot>` row added with no `</tfoot>`; a second `</tbody>` with nothing open to close; the document cut off while the outer tbody is open; the card's `</tbody>` and `</table>` both dropped; an `</em>` closing a `<strong>`. The module also exports `cardAnchorCount`, which counts a digest's cards from its anchors so the rule 4 property has an oracle that does not come from the reader. Its two added strings, `Top matches for you` and `Sent to you by Example Jobs`, are invented; it adds no host, address or link. `support/wttj-mutations.mjs` was not touched, so the `HARMLESS` and `HARMFUL` tables of the existing tests are unchanged.

Each shape was checked to be a real change to the digest (not a silent no-op) and to produce the reason the table claims, on `one-card`, `resend-two-cards` and `three-cards`, before the tests were written.

### [REF] Test status

`npx vitest run tests/acceptance/job-alert-harvester/welcome-omitted-tbody-end-tag.test.mjs`: 22 tests, 7 failed, 15 passed, 0.9 s. Full suite: 1783 tests, 1776 pass, 7 fail, all 7 in the new file; every existing test still passes (1761 before, all green). `npm run check:arch` reports no dependency violation. Per file: `welcome-omitted-tbody-end-tag.test.mjs` 7 red, 15 green; `support/wttj-end-tags.mjs` is support with no test of its own.

The 7 are RED, not BROKEN. Each fails on an assertion about behaviour that does not exist yet: the digest is reported as one unreadable message instead of none (4 example tests and the property), the screen answers `wttj.unreadable: closing tag </table> does not match an open element` instead of null, and `fetch` exits 1 with `fetch.message-quarantined` instead of 0. None fails on an import, a fixture or a setup error. No test is marked skip: the lead applies the convention. Budget: every pure test is at or under 12 ms, the two `fetch` tests are about 250 ms each.

### [REF] Pinned wording and decisions (flagged for human review)

DR-0026 left these open. Each is pinned by a test and is a candidate for change at review.

1. The refusal texts. DR-0026 rule 3 says the other breaks are "refused as before" without naming the texts, so the tests pin the scanner's present wording exactly: `closing tag </x> does not match an open element` and `element <x> is never closed`, with the screen prefix `wttj.unreadable: `. A crafter who reworded a refusal while fixing the rule would turn 12 green tests red. Say if the texts should be pinned loosely (a pattern) instead.
2. The head and foot sections. No invented fixture has a `<thead>` or a `<tfoot>`, so the rule 2 cases for them add one to a card table and drop its end tag. That is the only place a tag is added rather than dropped. It is the test that distinguishes DR-0026's chosen Option A (close `tbody` alone) from its rejected Option B (treat every optional end tag as implied): under Option B these two tests would go red.
3. Tree equality is observed as model equality. See the ports note above. If the human wants the tree compared directly, `scanHtml` becomes a test port and these tests gain a direct comparison; that is a wider change than DR-0026 asks for.
4. The outer layout table case. DR-0026 names one digest whose single `tbody` is inside the card table. The tests also drop the outer layout table's `</tbody>`, because the rule as written is about `tbody` and `table`, not about one nesting depth. Say if the rule should hold only for the card table.
5. The never-closed case is built by cutting the document short at its last `</tbody>`, which is the only way to leave a `tbody` open at the end with no `</table>` after it. So that test also carries a truncated document, as DR-0021's existing truncation case does.

### [REF] Self-completeness audit (nw-at-completeness-check)

Self-assessed, not run through a reviewer: ACCEPTABLE_WITH_DOCUMENTED_GAPS. Both directions close for the four rules of DR-0026, and every test traces to one of them. Gaps:
- The real digest of 2025-11-05 that DR-0026 was written for is personal data and cannot be committed, so no test reads it. The shape is reproduced from the invented fixtures, which share the template. Unverified: that the real digest differs from the invented ones in no other way, and that the second stopped digest of about 2025-11-07 has the same cause (DR-0026 says it was not examined).
- No test covers a `tbody` left open with another element opened inside it before the `</table>` arrives (for example a `tbody` whose last row is also unclosed). That is two omitted end tags at once, which rule 2 keeps refusing through the `</tr>` and `</td>` cases, but not in combination.
- No test covers `<tbody>` written with attributes other than the fixture's `class`, or an upper-case `</TBODY>`. The scanner lower-cases tag names before matching, and the existing entity and markup tests cover case elsewhere.
- Performance is not re-measured here. The existing reparse-budget test (a three-job digest under 10 ms) stays green and covers it.

### [REF] Left for DELIVER and the human

- Make the 7 RED tests pass with the one change DR-0026 names: in `step` of `src/core/html-scan.mjs`, a `</table>` that arrives while `tbody` is the innermost open element closes the `tbody` and then the table. Nothing else in the scanner, the reader, the screen or the fetch loop changes.
- How the red tests are held: the convention of releases R1, R2 and slice 03c applies. The lead commits the 7 RED tests as `it.skip` (`it.skip.each` for the table-driven one) and DELIVER enables them one at a time; `grep -rn "it\.skip" tests/acceptance/job-alert-harvester` must be empty at release.
- The human decides whether the pinned refusal texts above stand, and whether the outer-layout-table case belongs in the rule.
- Unverified: that the rule clears the whole stopped fetch (only a real run over the real mailbox shows that, and none may run here); DR-0026's own exception, that a digest reading cleanly under the rule could still show a wrong card in the Sheet, has no offline test.

## Wave: DELIVER / [REF] Slice: tbody end tag (DR-0026)

Doc type: Reference. Date: 2026-12-07. Branch `fix/scanner-omitted-tbody-end`. DR-0026 (the scanner closes an open tbody when its table closes, accepted) is implemented. The 7 tests held as skips were enabled one at a time and now pass: `welcome-omitted-tbody-end-tag.test.mjs` has 22 tests, 22 green, 0 skipped. `grep -rn "it\.skip" tests/acceptance/job-alert-harvester` is empty.

What changed, in `step` of the scanner and nowhere else:
- A closing tag is now matched against the stack after `withImpliedTbodyClose`, which closes an open `tbody` when the arriving end tag is its own table's. The tree is the one the same document with `</tbody>` present gives, so the card reader, the `wttj` screen and the fetch loop are untouched (DR-0026 rule 1).
- No other element is closed implicitly. An omitted `</tr>` or `</td>`, a head section with no `</thead>` and a foot section with no `</tfoot>` keep refusing with the reasons they give today (rule 2).
- A stray `</tbody>`, a tbody still open at the end of the document, an open tbody met by a closing tag that is not its table's, and every unrelated mismatch keep their present reason texts, `closing tag </x> does not match an open element` and `element <x> is never closed`, behind the screen prefix `wttj.unreadable: ` (rule 3).
- No dependency was added and the scanner stays pure and total in `src/core` (rule 4).

Files: `src/core/html-scan.mjs` (modified, 7 lines added, 2 replaced). Tests un-skipped, not otherwise edited: `tests/acceptance/job-alert-harvester/welcome-omitted-tbody-end-tag.test.mjs`. No fixture, support module or other source file was touched. No doc was corrected: the scanner's header comment, DR-0021 and the architecture brief all stay true under the new rule.

Test counts: the slice file 22 of 22 green. Full `npm test` 104 files, 1783 tests, all passed, 0 skipped, 115 s. `npm run check:arch` reports no dependency violation (67 modules, 136 dependencies cruised).

Order of work: the four same-rows examples were enabled first and failed on their own assertion (`model.unparsed` held one unreadable message instead of none), which the scanner change turned green. The remaining three (the same-rows property, the screen case and the `fetch` case) passed on being enabled, with no further code change. Each was checked against the pre-change scanner to confirm it is a real red test and not a test that would pass either way.

Unverified: that the rule clears the whole stopped fetch of 2026-12-07, since only a real run over the real mailbox shows that and none was run here; that the second stopped digest of about 2025-11-07 has this cause, which DR-0026 already records as assumed; DR-0026's own exception, that a digest reading cleanly under this rule could still show a wrong card in the Sheet.

## Wave: DISTILL / [REF] Slice: second card layout (DR-0027)

Doc type: Reference. Scope: DR-0027 (the card reader recognises a second layout, for a followed company's new-job alert, status accepted 2026-12-07), which refines DR-0021 (HTML in core is read by a small scanner, fields by fixed position). Date: 2026-12-07. Branch `docs/dr-0027-second-card-layout`. Nothing under `src/` was written, nothing was committed, and no existing test, support module or fixture was edited: `git status` shows two new files and nothing modified. No test calls Gmail, Sheets or any real host, and no real credential or `.cache/` was read: `fetch` runs as a real subprocess over the Gmail loopback fake, every digest is invented text inside the envelope of an invented record of `fixtures/wttj/`, and the one host is example.invalid. Reconciliation passed, 0 contradictions: DR-0027 leaves DR-0022 (coverage claims only cached days) rules 2 and 3 in force, keeps the reader in `src/core` with no new dependency, leaves DR-0025 (a source may narrow its Gmail query by subject) untouched because this alert's subject still starts `New match:`, and the earlier waves say nothing about a second card layout. Paradigm functional; Tier A only (no state machine over a domain-rich journey).

### [REF] Scenario list with tags

All in `tests/acceptance/job-alert-harvester/welcome-second-card-layout.test.mjs`: 33 tests, 20 RED, 13 green.

| DR-0027 rule | Tests | Tags | Status |
|---|---|---|---|
| 1 layout 1 behaviour does not change | table over all 12 invented alerts of the three-paragraph layout: each reads to exactly the employer, title, location, card link and salary it advertises, card by card in document order, and the screen keeps it. The expected cards are written off the fixtures by hand (`FIRST_LAYOUT_CARDS`), so a reader that starts taking a field from another position fails the table | `@pure` | 12 green |
| 2, 3, 6 the row a followed company's alert gives | the real rebuild over a folder holding one such alert: one Jobs row with the job, the company, the location and the card link, every pay cell blank, and the tagline in no cell | `@driving_port` | 1 RED |
| 2, 3, 6 each field comes from its own paragraph | the card reads to the whole title with its bracketed part from paragraph 1, the company from paragraph 2, the location from the emphasis of paragraph 4 (read through the `span` the emphasis wraps it in), and no salary | `@pure` | 1 RED |
| 6 the key is built as layout 1 builds it | the same company, title and location advertised in a card of each layout give the same deduplication key | `@pure` | 1 RED |
| 6 one job, not two | the same job advertised under layout 1 on one day and layout 2 on the next is one row, seen twice, first seen on the earlier day | `@pure` | 1 RED |
| 2 both layouts in one message | an alert carrying one card of each layout reads to both cards, each from its own layout, in document order | `@pure` | 1 RED |
| 4 no salary is guessed at | a card whose third paragraph's emphasis holds a salary figure, and one whose emphasis holds a line of advice, are each set aside with a reason that names the card, and no row is made | `@pure`, `@error` | 2 RED |
| 5 a paragraph count the reader knows neither of | a two-paragraph card and a five-paragraph card are each set aside with `card 1 has N paragraphs, expected 3 or 4`, and no row is made | `@pure`, `@error` | 2 RED |
| 5 four paragraphs in another shape | the company first and the title second (the break with the title), and the location not emphasised, are each set aside saying what does not match, so neither field can land in the other's cell; plus the existing `extraParagraph` drift (a three-paragraph card with one line added) keeps being set aside, now with the four-paragraph reason | `@pure`, `@error` | 3 RED |
| 2 the screen keeps the new layout | the `wttj` screen returns null for a followed company's alert and the reader finds its one card | `@pure` | 1 RED |
| 4, 5 the screen sets aside what the reader refuses | table over all six refused shapes: the screen returns `wttj.unreadable: <reason>` with the exact reason, and the extractor still refuses the message (DDD-16) | `@pure`, `@error` | 6 RED |
| 2 the fetch no longer stops on the day | `fetch --source wttj` caches the alert with its raw HTML, reports one message, records its day and exits 0 with no set-aside line | `@driving_adapter`, `@real-io` | 1 RED |
| 5 the fetch still stops on a shape it cannot read | `fetch --source wttj` still exits 1 with `fetch.message-quarantined` naming the alert whose third paragraph holds a salary figure, and caches and records nothing | `@driving_adapter`, `@error`, `@real-io` | 1 green |

Counts by status: RED 20 (1 rebuild row, 4 pure reading and keying, 2 rule 4, 2 paragraph counts, 3 wrong four-paragraph shapes, 7 screen cases, 1 `fetch`), green 13 (12 layout 1 guards, 1 `fetch` guard). Tests that are error, edge or property cases: 14 of 33. No property is added: the refused shapes are a closed finite set of six, and the layout 1 guard is a closed table of 12 alerts, so examples are the right mechanics; the existing screen-implies-extract property in `welcome-html-only-fetch.test.mjs` already quantifies over drift and stays green.

### [REF] Driving ports, fixtures and support

Ports, all already used by this feature's tests: the `wttj` descriptor's `screen(message)` and `extract(message)` (pure, in-process), `harvest(messages)` (the pure build-model driving port, which reports a refusal rather than throwing it), the real `harvest --in <folder> --out <file>` rebuild through `rebuild()` for the Jobs row, and `harvest fetch --source wttj --from <d> --to <d>` as a real subprocess over the Gmail loopback fake (layer 3, example-only). `scanHtml` is not a test port, as in the DR-0026 slice: every digest built here scans cleanly today, and each refusal is the reader's, not the scanner's.

Fixtures: no file was added under `fixtures/wttj/` and no fixture was edited, so the leak check (`wttj-fixture-leak-check.test.mjs`, which pins the folder to one file per named alert) and `ALL_WELCOME_ALERTS` in `welcome-yield-per-source.test.mjs` are untouched.

New support, one file, `tests/acceptance/job-alert-harvester/support/wttj-second-layout.mjs`. It builds a card of the second layout from four invented paragraphs, drops it into the envelope of `fixtures/wttj/one-card.json` in place of that record's own card, and throws a WHAT/WHY/HOW error if the envelope ever stops holding a card to replace, so a silent no-op cannot pass as a test result. It exports: `FOLLOWED_ADVERT` (the invented job: Fourth Coffee Digital, `Delivery Manager (Payments)`, tagline `Ordering tools for independent coffee shops`, location `London, United Kingdom`, no salary); `secondLayoutParagraphs` and `firstLayoutParagraphs`; `aCardHolding`; the digest builders `aSecondLayoutDigest`, `aFirstLayoutDigest` (the same job in a layout 1 card, for the key comparison), `aMixedLayoutDigest` and `aDigestWith(shape)`; the six refused shapes with the reason each is pinned to; the refusal builders `paragraphCountRefusal` and `fourParagraphRefusal`; and `FIRST_LAYOUT_CARDS`, the hand-written oracle for rule 1. Its only salary figure is £95K and its only host is example.invalid; it adds no address, token or tracking value. `support/wttj-mutations.mjs`, `support/wttj-end-tags.mjs`, `support/wttj-fixtures.mjs` and `support/wttj-fetch.mjs` were not touched.

Each digest and each refused shape was checked against the unchanged reader before the tests were written: every one scans cleanly, the three readable digests refuse today only on the paragraph count (`card 1 has 4 paragraphs, expected 3`, and `card 2 ...` for the mixed one), and `FIRST_LAYOUT_CARDS` matches what the reader gives for all 12 alerts today.

### [REF] Test status

`npx vitest run tests/acceptance/job-alert-harvester/welcome-second-card-layout.test.mjs`: 33 tests, 20 failed, 13 passed, 0.95 s. Full suite: 105 files, 1816 tests, 20 failed, 1796 passed, 52 s; every one of the 1783 tests that existed before this slice still passes (1796 − 13 green of mine = 1783). `npm run check:arch` reports no dependency violation (67 modules, 136 dependencies cruised). Per file: `welcome-second-card-layout.test.mjs` 20 red, 13 green; `support/wttj-second-layout.mjs` is support with no test of its own.

The 20 are RED, not BROKEN. Every one fails on its own assertion about behaviour that does not exist yet: the Jobs tab holds no row instead of one, the cards read as `refused: card 1 has 4 paragraphs, expected 3` instead of the advert, the key reads as that refusal instead of the layout 1 key, the build reports one unreadable message instead of none, the refusals carry `expected 3` instead of `expected 3 or 4` or the four-paragraph reason, the screen answers `wttj.unreadable: card 1 has 4 paragraphs, expected 3` instead of null, and `fetch` exits 1 with `fetch.message-quarantined` instead of 0. A refusal thrown by the reader is turned into a value by the test's own `orRefusal` helper, so no test fails by an escaping exception, and none fails on an import, a fixture or a setup error. No test is marked skip or expected-fail: unlike the earlier slices of this feature, the 20 RED tests are committed red, on the lead's instruction for this slice, so the red and green counts above are what a fresh checkout shows. Budget: the 29 pure tests are 3 ms or less each, the rebuild test is about 330 ms and the two `fetch` tests about 200 ms each, all subprocess work.

### [REF] Existing tests that pin the old refusal wording

**None.** DR-0027 rule 5 provides for existing tests that pin `card N has M paragraphs, expected 3` to be replaced in the same change; there are none to replace. `grep -rn "expected 3" --include=*.mjs --include=*.js .` matches one line in the whole repository, `src/core/parse-wttj.mjs:45`, and `grep -rn "paragraphs" tests/` matches only the two shape names in `support/wttj-mutations.mjs` (`two paragraphs in the card`, `four paragraphs in the card`), which are test-side labels, not assertions on the reader's wording. The two existing tests that exercise those shapes assert only that the screen gives some non-empty reason and that the extractor refuses (`welcome-html-only-fetch.test.mjs`, the `HARMFUL` table and the screen-implies-extract property), so they stay green under the new wording. The crafter therefore has no existing assertion to rewrite; the only wording in the repository to change is the one line in the reader.

### [REF] Pinned wording and decisions (flagged for the human)

1. **The four-paragraph refusal text.** DR-0027 rule 4 asks only for "a reason that names the card", and rule 5 names only the paragraph-count wording. DISTILL pins `card N does not match the four-paragraph layout: <detail>` with three details: `text in the third paragraph's emphasis`, `no line break after the first paragraph`, `no emphasis in the fourth paragraph`. Nine tests hold it. Say if a looser pin (the prefix plus any non-empty detail) is wanted, or different words.
2. **A card whose third paragraph's emphasis holds text is refused under the same wording as any other four-paragraph mismatch**, rather than with a reason of its own. Rule 4 gives it its own rule, so a separate text (naming a possible salary) is a live alternative.
3. **The line break after paragraph 1 is treated as part of the shape.** Rule 2 states it, and it is the only thing that distinguishes the new layout from the same card with the company first and the title second, which would otherwise be read with the two fields swapped and written to the Sheet with no error, the exact failure the DR's Context warns about. One RED test (`the company first and the title second`) exists only to force that check.
4. **The location is read through a `span` inside the emphasis.** The lead's brief and the real card have the `span`; layout 1's emphasis has none. The tests read the emphasis's text, so an implementation that looks at the emphasis's first child alone fails them.
5. **The invented advert's location is `London, United Kingdom`, not the `Remote (within the UK)` every existing fixture carries**, so a reader that took the location from anywhere but paragraph 4 could not pass by coincidence.
6. **The alert's subject is `New match: <job> at <company>`**, which is what DR-0027's Context says the real message carries and what DR-0025's subject filter needs; the `fetch` test depends on it.
7. **The 20 RED tests are committed red, not held as `it.skip`.** This departs from the convention of releases R1, R2, slice 03c and the DR-0026 slice, on the lead's instruction for this slice. `npm test` is therefore red until DELIVER lands the reader change.

### [REF] Self-completeness audit (nw-at-completeness-check)

Self-assessed, not run through a reviewer: ACCEPTABLE_WITH_DOCUMENTED_GAPS. Both directions close for the six rules of DR-0027, and every test traces to one of them. Gaps:
- The real message of 2025-11-05 that DR-0027 was written for is personal data and cannot be committed, so no test reads it. Its layout is reproduced from the DR's description. Unverified: that the real card differs from the invented one in no other way, and the DR's own open point, that the company really is in paragraph 2 (its Exceptions already record this as inferred from one card).
- No test covers a third layout, a four-paragraph card with a salary in a position the project has never seen, or a layout 2 card carrying two locations in its emphasis. Rule 5 and the existing detail-line rule refuse all three, but none is exercised here.
- No test covers an alert carrying several layout 2 cards. The DR describes this kind of mail as carrying one card; the mixed-layout test covers two cards in one message, so the per-card loop is exercised.
- The yield row, the Companies tab and Role Family for a layout 2 row are not asserted here: they are derived from the row the reader gives, and the existing slice 01b and slice 02 tests cover that derivation for any Welcome to the Jungle row.
- Performance is not re-measured. The existing reparse-budget test (a three-job digest under 10 ms) stays green and covers it.

### [REF] Left for DELIVER and the human

- Make the 20 RED tests pass with the change DR-0027 names, in `readCard` of `src/core/parse-wttj.mjs` and nowhere else: read a three-paragraph card as today, read a four-paragraph card that matches the second layout exactly, and refuse anything else with the pinned wording. The screen, the registry, the fetch loop and the scanner do not change.
- No existing test or fixture needs editing. The standing authorisation of DR-0027 rule 5, for tests that pin the refusal wording the decision changes, has nothing to act on (see the section above).
- The human decides whether the pinned four-paragraph wording and the line-break check stand as written.
- Unverified: that this rule clears the whole stopped fetch, since only a real run over the real mailbox shows that and none may run here; whether more kinds of mail from this sender carry layouts the reader has still never seen.

## Wave: DELIVER / [REF] Slice: second card layout (DR-0027)

Doc type: Reference. Scope: DR-0027 (the card reader recognises a second layout, for a followed company's new-job alert, accepted 2026-12-07). Date: 2026-12-07. Branch `docs/dr-0027-second-card-layout`, not pushed. Paradigm functional: the change is confined to `src/core/parse-wttj.mjs`, pure, no class, no mutation, no `node:` builtin.

### [REF] What changed

`readCard` now reads a card by the layout it matches exactly, and splits into two readers:

- `readThreeParagraphCard` is layout 1 unchanged (DR-0027 rule 1): the employer from paragraph 1, the title from paragraph 3, and one or two detail lines from its emphasis, with the sterling salary rule untouched.
- `readFourParagraphCard` is layout 2 (rules 2, 3 and 6): the title from the `strong` of paragraph 1, the company from the `strong` of paragraph 2, the location from the whole text of the emphasis of paragraph 4 (so a `span` inside it is read), both salary fields null, and the deduplication key built by `fuzzyKey` from company, title and location as for layout 1.
- Any other paragraph count is refused with `card N has M paragraphs, expected 3 or 4` (rule 5); the old wording was `expected 3`.
- A four-paragraph card in another shape is refused with `card N does not match the four-paragraph layout: <detail>`. Three details are the ones DISTILL pinned: `no line break after the first paragraph` (checked on a direct `br` child, rule 2 and the drift the existing `extraParagraph` mutation makes), `text in the third paragraph's emphasis` (rule 4, so no salary position is guessed at) and `no emphasis in the fourth paragraph`.
- Two further details cover shapes no test constructs, both required by rule 2's exact shape: `no emphasis in the third paragraph`, and `N lines in the fourth paragraph's emphasis, expected 1`. The second stops a second line in that emphasis being concatenated into the location, which is the silent wrong-field failure DR-0021 exists to prevent. Flagged for the human: neither wording is pinned by a test.

### [REF] Files

| File | Status | Note |
|---|---|---|
| `src/core/parse-wttj.mjs` | Modified | the two layout readers, the shared row builder, the refusal wording, and the header comment naming both layouts |
| `tests/acceptance/job-alert-harvester/welcome-second-card-layout.test.mjs` | Modified | the 20 held tests enabled, one test or table at a time; no assertion, name or comment altered |

No test, support module or fixture was weakened, deleted or rewritten, and no file outside these two was touched. The support module `support/wttj-second-layout.mjs` and every fixture are byte-identical to the DISTILL commit.

### [REF] Counts and evidence

`npx vitest run tests/acceptance/job-alert-harvester/welcome-second-card-layout.test.mjs`: 33 tests, 33 passed, 0 skipped. `npm test` (`vitest run`): 105 files, 1816 tests, 1816 passed, 0 failed, 0 skipped, 53 s, so the 1783 tests that existed before the slice all still pass. `npm run check:arch`: no dependency violations, 67 modules and 136 dependencies cruised. The architecture check is a separate script in this repository, not part of `npm test`.

The 20 tests were enabled one at a time, each confirmed failing on its own assertion before the change that satisfies it. Three code steps did the work: the paragraph-count wording (2 table rows), the layout 2 read with rule 4's refusal (1 test plus 2 table rows), and the line-break and fourth-paragraph-emphasis checks (2 table rows). The other 13 passed the moment they were enabled, each on a check a previous step had already landed: the `extraParagraph` drift test, the key test, the one-job-seen-twice test, the mixed-layout test, the screen test, the six-row screen table, the rebuild row and the `fetch` test. All 20 were then confirmed to fail against the reader as it stood before the first commit of this slice (`git checkout 2e0c551^ -- src/core/parse-wttj.mjs`, 20 failed and 13 passed, reader restored), so none of the 13 passes by coincidence.

One previously green guard went red mid-way and was restored by the next step: the `fetch` guard that expects an alert with a salary figure in the third paragraph's emphasis to stop the run. Reading layout 2 before rule 4's refusal existed made that card readable. It is green in every commit of this branch.

No real Gmail, Sheets or credential access, no `.cache/` read: the `fetch` tests run the real subprocess over the Gmail loopback fake, and every digest is invented text inside the envelope of an invented fixture record.

## Wave: DISTILL / [REF] Bugfix: salary label (slice 05 on real mail)

Doc type: Reference. Scope: slice 05 (US-05, a stated salary appears in the Sheet; DDD-14, sterling only; OQ-03, non-GBP salary left blank) as it meets real mail. Date: 2026-12-07. Branch `fix/wttj-salary-label`, cut from `main`, nothing committed and nothing pushed. The defect was found by dogfood on real mail and its cause was established before this wave: in a real digest a card that states a salary writes the pay line with a label, a colon and a space before the figure (`Salary: £100-150K`), and `sterlingSalaryIn` in `src/core/parse-wttj.mjs` matches only a line that starts with the pound sign (`/^£(\d+)(?:-(\d+))?K$/`), so every real sterling salary is read as blank. The committed fixtures of `fixtures/wttj/` state the bare `£NNN-NNNK` form, which real mail never sends, so no existing test could see it. Nothing under `src/` was written or edited, no existing test, support module or fixture was touched (`git status` shows two new files and nothing modified), and no Gmail fetch, update, credential, `.cache/` read or real host was involved: every digest is invented text inside the envelope of an invented record of `fixtures/wttj/`, and the one host is example.invalid. No text of a real message appears anywhere in the two files. Reconciliation passed, 0 contradictions: US-05's own Problem section already records the dollar form as `Salary: $NNN-NNNK`, so the label is in the authority and only the sterling fixtures were written without it; DDD-14 (sterling only) and OQ-03 (other currencies blank) stay in force, and DR-0027 (the card reader recognises a second layout) is untouched because layout 2 states no salary at all. Paradigm functional; Tier A only.

### [REF] Scenario list with tags

All in `tests/acceptance/job-alert-harvester/welcome-salary-label.test.mjs`: 16 tests, 7 RED, 9 green guards.

| US-05 criterion | Tests | Tags | Status |
|---|---|---|---|
| AC-1 a labelled range reaches the Jobs row | the real `harvest --in <folder>` rebuild over a folder holding one card stating `Salary: £100-150K`: one row with the advert, 100000 and 150000 in the annual cells, and no cell holding `Salary` or a pound sign | `@driving_port`, `@real-io` | 1 RED |
| AC-1 a labelled single figure | `Salary: £118K` fills both annual cells with 118000 and nothing else about pay | `@driving_port` | 1 RED |
| AC-1 a labelled range of any digit counts | table of `Salary: £55-80K`, `Salary: £100-150K` and `Salary: £90-110K`, each read as its two ends | `@driving_port` | 3 RED |
| AC-1 the law over every whole-thousand range | property over any ordered pair in 1 to 999: a labelled range fills the annual cells with its ends and the location is still read | `@driving_port`, `@property` | 1 RED |
| AC-1 the bare form does not change | table of the unlabelled `£90-110K` and `£118K`, still read exactly as today | `@driving_port` | 2 green |
| AC-2 a labelled figure in another currency | a labelled dollar range and a labelled euro range leave every pay cell blank and keep the row with its advert | `@driving_port`, `@error` | 2 green |
| AC-2 every other first line | table of `Pay: £80-90K`, `salary: £80-90K`, `Salary: competitive` and a line of plain text with no figure: every pay cell blank, the row kept, the location still the last line | `@driving_port`, `@error` | 4 green |
| AC-3, AC-4 the pay line is not the location and changes nothing else | the same advert stated with `Salary: £80-95K` and with no pay line gives the same Job, Company, Location and Dedup Key, the stated one fills the annual cells, and no cell holds the pay text | `@driving_port` | 1 RED |
| AC-2 layout 2 still states no salary | a four-paragraph card of DR-0027 leaves every pay cell blank | `@driving_port` | 1 green |

Counts by status: RED 7 (1 rebuild row, 1 single figure, 3 digit-count table rows, 1 property, 1 identity-and-location test), green 9 (2 bare-form guards, 2 other-currency guards, 4 pinned other-first-line guards, 1 layout 2 guard). Tests that are error, edge or property cases: 7 of 16. One property is added and it is the right mechanics: the labelled range is a broad law over every whole-thousand pair, while the label forms the reader must refuse are a closed finite set and stay as examples. The existing properties of `welcome-salary.test.mjs` quantify over the bare forms and stay green.

### [REF] Driving ports, fixtures and support

Ports, both already used by `welcome-salary.test.mjs`: the pure build model `harvest(messages)` for the figures and every guard, and the real `harvest --in <folder> --out <file>` rebuild through `rebuild()` for one Jobs row (example-only, Mandate 11). No new port, no `fetch`, no subprocess beyond that one rebuild, and the reader is never imported directly.

Fixtures: no file was added under `fixtures/wttj/` and no fixture was edited, so the leak check (`wttj-fixture-leak-check.test.mjs`, one file per named alert) and `ALL_WELCOME_ALERTS` in `welcome-yield-per-source.test.mjs` are untouched. The labelled form is not committed as a fixture because the pay line is the only thing that varies: one invented advert plus a pay line covers all ten cases.

New support, one file, `tests/acceptance/job-alert-harvester/support/wttj-salary-label.mjs`. It builds the three paragraphs of the existing layout for one invented advert, with an emphasis of `payLine` and the location, or of the location alone when no pay line is stated, and drops the card into the envelope through `aDigestOf` of `support/wttj-second-layout.mjs`, so no second envelope or markup template is introduced. It exports `PAY_ADVERT` (Harbour Lane Freight, `Delivery Director (Ports)`, tagline `Scheduling software for coastal ports`, location `Bristol, United Kingdom`), `SALARY_LABEL`, `labelled(figure)`, `payLineParagraphs` and `aCardStating(payLine)`. Its only host is example.invalid and its figures are invented; it adds no address, token or tracking value. `support/wttj-fixtures.mjs`, `support/wttj-second-layout.mjs`, `support/wttj-mutations.mjs` and every other support module were not touched.

Each digest was checked against the unchanged reader before the tests were written: all ten scan cleanly and read to exactly one row, so no test can fail by a refusal, and the pinned set was checked to be satisfiable by one change to `sterlingSalaryIn` (an optional `Salary: ` prefix), under which all seven RED tests pass and all nine guards stay green.

### [REF] Test status

`npx vitest run tests/acceptance/job-alert-harvester/welcome-salary-label.test.mjs`: 16 tests, 7 failed, 9 passed, 0 skipped, 0.69 s. Full suite `npx vitest run`: 106 files, 1832 tests, 7 failed, 1825 passed, 0 skipped, 58 s, so all 1816 tests that existed before this wave still pass (1825 − 9 green of mine = 1816). `npm run check:arch`: no dependency violations, 67 modules and 136 dependencies cruised. Per file: `welcome-salary-label.test.mjs` 7 red and 9 green; `support/wttj-salary-label.mjs` is support with no test of its own.

The 7 are RED, not BROKEN. Every one fails on its own assertion about the annual cells: `Min Salary (annual)` and `Max Salary (annual)` read null where the test expects the figures the card states, and the property fails on its first case and shrinks to `[1,1]`. No test fails on an import, a fixture, a setup error or an escaping refusal: the shared `onlyRowOf` helper asserts first that the digest reads cleanly and that it gives exactly one row, with a WHAT/WHY/HOW message, so a broken support module could never be mistaken for a result about salary. The 7 were committed held as `it.skip` (commit `a52d2bb`), so the suite stayed green until DELIVER enabled them. Budget: the 15 pure tests are 5 ms or less each (the property 5 ms over its 100 cases), and the one rebuild test is about 180 ms of subprocess work.

### [REF] Pinned wording and decisions (flagged for the human)

1. **The label is read case-sensitively.** `salary: £80-90K` states no salary we read. Real mail is template-generated, so the case is fixed, and the reader is strict elsewhere (DR-0027 refuses a shape rather than guess). The brief left this open and one green guard pins it. Say if a case-insensitive label is wanted instead.
2. **Only the exact label `Salary: ` is read**, so `Pay: £80-90K` states no salary we read even though it carries a pound figure. The alternative, any label before a sterling figure, would read a line the project has never seen.
3. **One space after the colon, as the text reads after whitespace is collapsed.** The reader already collapses runs of whitespace and trims each line, so `Salary:  £80K` in the markup arrives as `Salary: £80K`; a line with no space (`Salary:£80K`) is not pinned by any test and is not read.
4. **The four other-first-line guards are green today for a weak reason** (nothing labelled is read at all) and become discriminating only once the label is read. They are then the only tests stopping a loose implementation that reads any label, any case, or any first line holding a pound figure.
5. **A label with no figure (`Salary: competitive`) and any other first line give no salary and keep the row**, as `Salary above your minimum` does today. No refusal is introduced: a pay line the reader does not understand still leaves a row with a blank salary, which is AC-2.
6. **The invented advert's location is `Bristol, United Kingdom`**, unlike the `Remote (within the UK)` every committed fixture carries, so a reader that took the location from anywhere but the last line could not pass by coincidence.

### [REF] Self-completeness audit (nw-at-completeness-check)

Self-assessed, not run through a reviewer: ACCEPTABLE_WITH_DOCUMENTED_GAPS. Both directions close for the four acceptance criteria of US-05 as the defect touches them, and every test traces to one of them. Gaps:
- The real digest that revealed the defect is personal data and cannot be committed, so no test reads it. The pay line's shape is reproduced from the masked shapes the dogfood run reported (`Salary: £999-999K`, `Salary: £99-999K`, `Salary: £99-99K`). Unverified: that a real card writes nothing else between the label and the figure, and that no real card writes the label in another case.
- Fractional and `M` figures (`Salary: £1.2M`, `£85.5K`) are unspecified by DISCUSS and untested here, as in release R1.
- Whether real mail ever writes the pound sign as a character reference is still unknown (R1 gap (d)); such a digest refuses at the scanner, so this wave does not change it.
- The raw salary text that DDD-14 says is kept on the row still has no field at any port (R1 gap (e), H-9), so a labelled line the reader does not read leaves no trace in the workbook.
- A pay line stated on the second of two detail lines, or two pay lines in one emphasis, is not covered: the existing detail-line rule allows one or two lines only and reads the last as the location.
- Performance is not re-measured; the existing reparse-budget test covers it.

### [REF] Left for DELIVER and the human

- Make the 7 RED tests pass by changing `sterlingSalaryIn` in `src/core/parse-wttj.mjs` and nothing else: accept an optional exact `Salary: ` prefix before the existing sterling pattern. The two layout readers, the screen, the registry, the fetch loop and the scanner do not change.
- No existing test, support module or fixture needs editing, and none may change: the bare-form behaviour is pinned by two new guards here and by the existing tests and properties of `welcome-salary.test.mjs`.
- The human decides the four pinned points above, chiefly the case-sensitive and exact-label readings.
- Consider whether a committed fixture should carry the labelled form, so the shape real mail actually sends is represented in `fixtures/wttj/` and not only in a support module.
- Unverified until a real run: that this change fills the annual cells for the real digests the dogfood run read as blank, and whether any other real pay line shape remains unread.

## Wave: DELIVER / [REF] Bugfix: salary label (slice 05 on real mail)

Doc type: Reference. Scope: the DISTILL section above, "Bugfix: salary label (slice 05 on real mail)". Date: 2026-12-10. Branch `fix/wttj-salary-label`, committed, not pushed, no pull request. Paradigm functional: the one changed expression is in `src/core/parse-wttj.mjs`, which stays pure, with no class, no mutation and no `node:` builtin.

### [REF] What changed

`sterlingSalaryIn` reads the label real cards write before the figure it already read. The pattern `STERLING_THOUSANDS` becomes `/^(?:Salary: )?£(\d+)(?:-(\d+))?K$/`: the label is an optional, exact, case-sensitive prefix of the one line the reader already took as the pay line, and nothing else about the reader moved. Because the pattern stays anchored at both ends, the four pinned refusals hold by construction and not by a second check: `Pay: £80-90K` and `salary: £80-90K` do not match the literal prefix, `Salary: competitive` and any other text have no sterling figure after it, and `Salary: $120-150K` and `Salary: €70-90K` have no pound sign. A pay line the reader does not read still leaves a row with blank annual cells, as before, so no refusal is introduced. The two layout readers, the detail-line rule, the screen, the registry, the fetch loop and the scanner are untouched; layout 2 still states no salary at all.

### [REF] Files

| File | Status | Note |
|---|---|---|
| `src/core/parse-wttj.mjs` | Modified | the optional label in `STERLING_THOUSANDS`, and the doc comment of `sterlingSalaryIn` naming the labelled and bare forms |
| `tests/acceptance/job-alert-harvester/welcome-salary-label.test.mjs` | Modified | the 7 held tests enabled; `.skip` removed and nothing else, so no assertion, name or comment changed |
| `docs/feature/welcome-to-the-jungle-source/slices/slice-05-salary-where-stated.md` | Modified | the IN-scope line, which stated only the bare forms |
| `docs/feature/welcome-to-the-jungle-source/feature-delta.md` | Modified | this section |

No test was weakened, deleted or rewritten, no support module or fixture was touched, and no file outside these four changed. Commits: `a59a670` (the fix with its enabled tests) and the docs commit that carries this section.

### [REF] Counts and evidence

Before the change, `npx vitest run`: 106 files, 1832 tests, 1825 passed, 7 skipped, 43 s. After it: 106 files, 1832 tests, 1832 passed, 0 failed, 0 skipped, 44 s, so the 1825 tests that were green before are still green and the 7 held tests now pass. `npx vitest run tests/acceptance/job-alert-harvester/welcome-salary-label.test.mjs`: 16 tests, 16 passed, 0 skipped. `npm run check:arch`: no dependency violations, 67 modules and 136 dependencies cruised, before and after. The architecture check is a separate script in this repository, not part of `vitest run`.

The 7 were enabled one at a time, each confirmed red on its own assertion about the annual cells before the change: the rebuild row, the single figure, the three rows of the digit-count table, the property (failing on its first case and shrinking to `[1,1]`, as DISTILL predicted) and the identity-and-location test. None failed on an import, a refusal or a setup error. One code step then satisfied all 7 at once, which is what DISTILL recorded as the one change needed, so no test of the seven was observed red against an intermediate state; after that step no further test could be red. The nine guards were green throughout and four of them are discriminating only now: they are what stops a looser pattern that reads any label, any case or any first line holding a pound figure.

No Gmail, Sheets or credential access and no `.cache/` read: the one `@real-io` test runs the real `harvest --in <folder> --out <file>` rebuild over a temporary folder of invented records, and every digest is invented text whose one host is example.invalid.

### [REF] Left for the human

- Unverified here: that the real digests the dogfood run read as blank now fill their annual cells. That needs one real run over the cached mail, which this wave did not do and could not, having no access to it.
- The DISTILL gaps stand unchanged: fractional and `M` figures, a pound sign written as a character reference, the raw salary text DDD-14 keeps having no field at any port, and a pay line stated on the second detail line.
- Still open from DISTILL: whether a committed fixture should carry the labelled form, so the shape real mail sends is represented in `fixtures/wttj/` and not only in a support module.

## Wave: DISTILL / [REF] Release R3 Acceptance Tests (US-04, update over every registered source)

Doc type: Reference. Scope: US-04 (the 05:30 update brings both sources into the Sheet) and DR-0028 (update plans every registered source before it fetches any, accepted), rules 1 to 11. Date: 2026-12-16. Branch `test/r3-update-every-source`, cut from `main`. Nothing under `src/` was written, nothing was committed, and no existing test, support module or fixture was edited. No test calls Gmail, Sheets or any real host, and no real credential or `.cache/` was read: `update`, `install` and `status` run as real subprocesses over the Gmail and Sheets loopback fakes, every alert and digest is invented, and every host is `example.invalid`. Reconciliation passed, 0 contradictions: DR-0028 refines DR-0016 (update owns the sequence) and leaves DR-0018 (one scheduled job), DR-0022 (coverage commit) and DR-0023 (registry routing) in force. Paradigm functional; example-only at the subprocess layer (Mandate 11).

### [REF] Scenario list with tags

Two new files, 24 tests, 21 RED (held as `it.skip`), 3 green.

| DR-0028 rule / AC | Tests | Tags | Status |
|---|---|---|---|
| 1, 4, 5 and AC-1: both sources fetched, a line each, one build | yesterday fetched for both senders in registry order, both their adverts in the Jobs tab, one closing total of 2 | `@driving_adapter`, `@real-io` | 1 RED |
| AC-1: every source is fetched before the build | Gmail finished with before the Sheet is first touched, one data batch | `@driving_adapter` | 1 green |
| 4: a quiet source names itself | the new source reports nothing new once, LinkedIn's day is reported, the build still runs, Gmail is asked nothing for the quiet source | `@error` | 1 RED |
| 5: the total sums the sources | a calendar day fetched for both counts twice (2 and 2 per source, closing total 4) | `@driving_adapter` | 1 RED |
| 6 and AC-2: a source's failure stops the run and is named | the new source's fetch refused (`gmail.unauthorized`): exit 1, one stage-failed line naming `fetch wttj`, no build, LinkedIn's day kept; a refused LinkedIn fetch leaves the new source unasked and uncovered | `@error` | 2 RED |
| 6 and AC-2: an interrupted fetch keeps its days and resumes | Gmail's quota (429) from the 8th: the 7th stays committed, nothing is built, and the next run resumes LinkedIn at the 8th, fetches the new source from the 7th, and builds (closing total 5) | `@error` | 1 RED |
| 4: the per-source lines survive a failed build | both sources' lines stay on stdout, stderr ends with the build named and the fetch kept, no closing line | `@error` | 1 RED |
| 3, AC-3 and AC-7: an unseeded source is explained | one unseeded source refuses before any Gmail call with `wttj has no fetched days to start from; run harvest fetch --source wttj --from <day> --to <day> first`, and nothing in the workspace moves; both unseeded are named in one line, LinkedIn first, with the command form once; a preview refuses the same way | `@error` | 3 RED |
| 2: `--from` overrides every source | LinkedIn asked only for its uncovered day, the unseeded source for the three days from the start given, closing total 4 | `@driving_adapter` | 1 RED |
| 7 and AC-4: the preview reports per source | one line per source in registry order before the build's preview, no Gmail request, no write, `.cache/` byte-identical; each source's uncovered days counted from its own coverage | `@error` | 2 RED |
| 1: the ledger is read before any fetch | a real run over a ledger that is a directory, and over one holding text that is not a ledger, stops at `plan stopped at ledger.unreadable`, reaching no service | `@error` | 2 RED |
| 1: planning precedes the mailbox | a new source with only old mail still has its quiet day covered and the run still builds | `@driving_adapter` | 1 RED |
| 8 and AC-6: `status` and `install` warn per source | status warns naming the unseeded source with both ends of the remedy; status warns once per source on an empty ledger; status says nothing when every source is seeded; status reports a ledger it cannot read as `ledger.unreadable` and advises restoring it (two spoilings); install warns naming the source and still writes both files; install says nothing when every source is seeded | `@error` | 5 RED, 2 green |

Counts by status: `tests/acceptance/update-subcommand/update-every-source.test.mjs` 17 tests, 16 RED, 1 green; `tests/acceptance/install-subcommand/unseeded-source-warning.test.mjs` 7 tests, 5 RED, 2 green. Tests that are error, edge or preservation cases: 19 of 24. AC-5 (the real 05:30 run after release) is Dan's own observation and has no test here.

### [REF] Driving ports, fixtures and support

Ports, all already used by this feature: `harvest update [--from <day>] [--dry-run]`, `harvest install` and `harvest status`, each a real subprocess through the production composition root, against one loopback origin serving the Gmail and Sheets fakes, with the clock stopped at 07:30 UTC on 10 September 2026 by a `node --import` preload. No new driven adapter and no new seam.

New support, one file, `tests/acceptance/update-subcommand/support/every-source-week.mjs`: a week of both registered sources (LinkedIn alerts with a plain-text part beside Welcome to the Jungle digests with an HTML part only, cached or waiting, each source's ledger interval seeded on its own), the per-source wording DR-0028 pins, and observers that read each source's coverage, the days Gmail was asked for on each source's behalf, and the Jobs tab's rows by their Source label. Digests come from the 13 invented records under `fixtures/wttj/` through `aDigest`; no fixture was added or edited. The existing `update-domain-types.mjs` is untouched, so every existing update test keeps the single-source wording it pins until DELIVER.

### [REF] Test status

`npx vitest run` on the two new files: 24 tests, 3 passed, 21 skipped, under 1 s. Before being held as `it.skip`, each of the 21 was run enabled and observed failing on a public assertion about behaviour that does not exist yet: the per-source `fetched <n> day(s)` and `nothing new` lines are absent (5 tests), the stage word carries no source (2), the preview line carries no source (2), the run exits 0 where DR-0028 says it must refuse or stop (3), the no-baseline refusal names no source (1, `indexOf` −1), `--from` reaches only LinkedIn so the new source is asked for no day (1), the unreadable ledger is still the `fetch` stage (2), the quiet new source is never fetched (1), and `status` and `install` print no warning naming a source and no `ledger.unreadable` line (5, each an empty warning list). None failed on an import, a collection, a fixture or a setup error; every refusal case still exited as it does today with the report or the Sheet intact. Full suite after holding: see the DELIVER note below.

### [REF] Pinned wording and decisions (flagged for human review)

DR-0028 states each line; these tests pin the exact text, with no colon after the source id.

1. `harvest update: <source> fetched <n> day(s)` and `harvest update: <source> nothing new from Gmail` (rule 4).
2. `harvest update --dry-run: <source> would fetch <from>..<to>, <n> uncovered day(s)` (rule 7).
3. `update.stage-failed: fetch <source> stopped at <code>: <detail>`; `lock`, `plan` and `build` keep their single word (rule 6).
4. The one-source remedy verbatim, and `run harvest fetch --source <id> --from <day> --to <day> first for each of them` when several are unseeded (rule 3).
5. `install` and `status` give `run harvest fetch --source <id> --from <day> --to <day>` (rule 8). The `status` line for a ledger it cannot read is pinned only as: one stderr line naming `ledger.unreadable`, matching `/restor/i`, and no `update.no-baseline`. The exact sentence is left to DELIVER.
6. A real run over an unreadable ledger is the `plan` stage (rule 1), which reverses DR-0016 version 1.1.0.

### [REF] Left for DELIVER and the human

Existing assertions that change with the code (DR-0028 rule 9), none touched here:

| File and lines | What changes |
|---|---|
| `tests/acceptance/update-subcommand/support/update-domain-types.mjs:55, 60, 61` | `NOTHING_NEW_LINE`, `dryRunLineFor` and `DRY_RUN_LINE` gain the source; `summaryLineFor` and `SUMMARY_LINE` (57, 58) are unchanged |
| `update-rulings.test.mjs:139, 146, 155` | `expectTheFetchStoppedAtTheLedger` and its two tests move from the `fetch` stage to `plan`, in the assertion and the test name |
| `update-rulings.test.mjs:120, 223` | the dry-run and nothing-new assertions take the new wording |
| `update-options.test.mjs:123, 226, 256, 268, 276` | the nothing-new and dry-run assertions take the new wording |
| `update-options.test.mjs:175-200` (four tests) | the `fetch --from` substring the new remedy extends |
| `update-sequence.test.mjs:93, 114, 131` and `update-fails-closed.test.mjs:195, 196` | the nothing-new assertions take the new wording |
| `support/update-domain-types.mjs:131-132` (`theUsualWeek`) | every week the update tests build must give each registered source a covered interval and some mail, the new source's interval ending on the same day as LinkedIn's, so the existing day counts stand |
| `install-subcommand/support/install-domain-types.mjs:152` and `support-builders.test.mjs:142` | `anInstallation`'s `covered` ledger needs a `wttj` interval too, and the builder test that asserts its one LinkedIn interval follows it; without it `status.test.mjs:114`, `install-refusals.test.mjs:244` and `install-writes-files.test.mjs:93` would see a new warning on stderr |
| `install-subcommand/status.test.mjs:226` | the log fixture still passes (it reads the last line only) but stops being a faithful sample; update it with the rest |

Also for DELIVER: enable the 21 held tests one at a time (`grep -rn "it\.skip" tests/acceptance/update-subcommand tests/acceptance/install-subcommand` must be empty at release), and carry DR-0028 rule 11's document changes (`docs/reference/cli.md`, `docs/reference/refusals.md`, `docs/how-to/run-update-on-a-schedule.md`, and DR-0016's changelog entry).

Not done here and not testable offline: AC-5, the real 05:30 run; and DR-0028 rule 10's backfill condition, which is the human's own check on `.cache/coverage.json` in the scheduled checkout before this branch merges.
