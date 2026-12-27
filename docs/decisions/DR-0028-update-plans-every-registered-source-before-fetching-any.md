---
id: DR-0028
status: accepted
dateCreated: 2026-12-16
domain: job-alert-harvester
refines: DR-0016
relatedTo: [DR-0006, DR-0018, DR-0022, DR-0023]
changelog:
  - date: 2026-12-16
    version: 1.0.0
    note: Accepted by the human on 2026-12-16 by merging pull request 32.
  - date: 2026-12-16
    version: 0.1.0
    note: Drafted by the DESIGN wave of release R3 of welcome-to-the-jungle-source (US-04). It records DDD-12 and DDD-17, which the human accepted on 2026-10-27, and settles the order, the wording and the stage names that follow from them. Not accepted.
  - date: 2026-12-16
    version: 0.2.0
    note: Revised for the findings of the independent review. Rule 10 states a checkable completion condition for the backfill and what a set-aside day costs it; rules 3 and 8 give both ends of the fetch remedy; rule 9 names more of the tests whose pinned wording changes and pins the default week fixture; rule 8 says what status prints for a ledger it cannot read; rule 11 names the documents that change at DELIVER. Not accepted.
---

# `harvest update` plans every registered source before it fetches any

## Context

`harvest update` brings the tracker up to date in one command: it plans a range from the coverage ledger and the clock, fetches, and builds the Sheet only if the fetch succeeded (DR-0016, update owns the sequence). A macOS LaunchAgent runs it at 05:30 from the operator's checkout (DR-0018, install generates the scheduler files).

`update` is wired to one source. `src/cli/harvest.mjs` passes the constant `DEFAULT_SOURCE` (`'linkedin'`) to `runUpdateCommand` at line 556 and to `runInstallCommand` at line 618, and `src/cli/update.mjs` takes a single `source` argument. The source registry now holds two descriptors, `linkedin` and `wttj` (`src/core/sources/registry.mjs`), and `build` already routes every cached message through it (DR-0023, registry routing). So the morning run caches LinkedIn mail only, and Welcome to the Jungle adverts reach the Sheet only when the operator fetches them by hand.

Three facts shape what a second source costs. A source with no interval in the ledger makes the planner return `update.no-baseline`, so a naive loop would refuse every morning. The ledger is read inside the fetch stage today (`fetchOutcome` in `src/cli/update.mjs`), which is why DR-0016 version 1.1.0 ruled that a real run names an unreadable ledger's stage `fetch`. And `harvest status` does not read the ledger at all: `runStatusCommand` passes neither a ledger reader nor a source, so the `update.no-baseline` warning in `src/core/install-plan.mjs` fires for `install` only, and only for LinkedIn.

A second source was DR-0016's own revisit trigger. This record is that revisit.

## Options Considered

### Option A: plan every registered source, then fetch each in turn, then build once (chosen)

- **What:** `update` reads the ledger once, plans a range for every source in the registry, and starts no fetch until every source has a range. It then fetches each source in registry order and builds the Sheet once, only if every fetch succeeded.
- **Advantage:** a source that cannot be planned is named before any Gmail call is made, so the operator learns what is missing without the run having spent anything. One scheduled command still serves both senders, and the registry stays the only place a source is declared.
- **Disadvantage:** one source's failure stops the whole morning, including the other source's rows. The run also costs one Gmail probe per source.
- This is DDD-12 and DDD-17, both accepted by the human on 2026-10-27.

### Option B: `--from` applies only to a source with no ledger

- **What:** the override seeds a new source without reaching back over a source that already has coverage.
- **Advantage:** an operator cannot accidentally re-walk LinkedIn from an early day.
- **Disadvantage:** it changes DR-0016 decision 6, under which `--from` simply overrides the start day, and it gives one option two meanings depending on the ledger's contents. Rejected.

### Option C: a `--source` option on `update` and one scheduled job per source

- **What:** each source gets its own run and its own LaunchAgent.
- **Advantage:** one source's failure leaves the other's morning alone.
- **Disadvantage:** it contradicts the single job `install` generates (DR-0018 rule 1), and two jobs would race for the Sheets write window and for the run lock. Rejected.

### Option D: build from the sources that succeeded and exit 1 afterwards

- **What:** a failing source is reported, the build runs from whatever is cached, and the run still exits 1.
- **Advantage:** a Welcome to the Jungle template change would not cost that morning's LinkedIn rows.
- **Disadvantage:** the Sheet would be built from a cache known to have a gap, which is exactly what DR-0016 rule 5 refuses. The human saw this alternative and rejected it on 2026-10-27 (DDD-17).

## Decision

**`update` plans every registered source from one read of the ledger, fetches each source in registry order, and builds the Sheet once if every fetch succeeded. Any source's failure stops the run before the build.**

1. **Order and planning.** Sources are planned and fetched in the order the registry declares them, which is `linkedin` then `wttj` (`src/core/sources/registry.mjs`). The ledger is read once, before any fetch, and every source's range is planned from that one read. No Gmail call is made until every source has a range. Because the ledger is now read before any fetch, a ledger that cannot be read is the `plan` stage in a real run as well as in a preview. That replaces DR-0016 version 1.1.0's ruling that a real run names the ledger's stage `fetch`.
2. **Options.** `--from <day>` overrides the start day of every source, as DR-0016 decision 6 says. `update` gains no `--source` option: an operator who wants to move one source alone uses `harvest fetch --source <id>`. There is no cap on the number of days a single run may fetch.
3. **The no-baseline refusal names the source.** `update.no-baseline` lists every source that has neither an interval in the ledger nor a start day, in registry order, and gives the command that seeds it. For one source the detail is `wttj has no fetched days to start from; run harvest fetch --source wttj --from <day> --to <day> first`. For several it names them all in one line and gives the command form once, as `run harvest fetch --source <id> --from <day> --to <day> first for each of them`. Both ends are part of the remedy because `fetch` requires them (`src/cli/harvest.mjs:184`), so a remedy that gives only `--from` ends in a usage error. The refusal is raised once, after every source has been planned, so a first run does not learn about its second missing source on a second attempt. Today's text names no source and omits both `--source` and `--to`, so following it either seeds LinkedIn or fails outright.
4. **One report line per source.** After a source's fetch, `update` prints `harvest update: <source> fetched <n> day(s)`, or `harvest update: <source> nothing new from Gmail` when that source committed no day. The source is its registry id, as `harvest fetch` already prints it. These lines replace DR-0016 decision 3's single unqualified nothing-new line, and like it they precede the build's own output and stay when the build then fails.
5. **The closing line is unchanged.** A successful run still ends with `harvest update: complete, fetched <n> day(s), built the Sheet`, and it is still the last line on stdout. `<n>` is now the total of the day windows committed across every source, so a calendar day fetched for both sources counts twice. The per-source lines of rule 4 are what explain that total. The wording is kept because `harvest status` reports this line as its "last output line" field and the how-to tells the operator to look for it.
6. **A failure names its source and stops the run.** The stage word of a per-source stage carries the source, so a failure reads `update.stage-failed: fetch wttj stopped at <code>: <detail>`. The `lock`, `plan` and `build` stages keep their single word. The first source to fail ends the run: later sources are not fetched, no build happens, the exit is 1, and days already committed are kept and resumed on the next run (DR-0016 rule 5, unchanged).
7. **The preview reports per source.** `harvest update --dry-run` prints one line per source, in registry order, before the build's own preview: `harvest update --dry-run: <source> would fetch <from>..<to>, <n> uncovered day(s)`. The preview is still handed no fetch capability, so it cannot call Gmail, and it still ignores the run lock.
8. **`install` and `status` warn for each unseeded source.** The baseline warning in `src/core/install-plan.mjs` becomes a warning per source, naming the source, over the list of registry ids the shell passes in place of today's single `DEFAULT_SOURCE`. The warning gives the same remedy as rule 3, both ends included: `run harvest fetch --source <id> --from <day> --to <day>`. `harvest status` gains the ledger read it does not have today and emits those warnings on stderr, where its other note already goes. A ledger `status` cannot read is reported as what it is and not as a missing baseline: `status` prints one stderr line naming `ledger.unreadable`, and advises restoring the ledger rather than seeding a source, because seeding is the wrong remedy for a damaged file. `install` keeps its present behaviour, under which an unreadable ledger counts as no baseline (`intervalsOrNull` in `src/cli/install.mjs:39-45`), so the test at `tests/acceptance/install-subcommand/install-refusals.test.mjs:220-227` stays as it is. `status` still exits 0 whenever it can print a report (DR-0018 rule 8).
9. **Existing pinned wording changes with the code.** The test support module `tests/acceptance/update-subcommand/support/update-domain-types.mjs` owns the pinned lines: `NOTHING_NEW_LINE` (line 55), `dryRunLineFor` (line 60) and `DRY_RUN_LINE` (line 61) gain the source, while `summaryLineFor` and `SUMMARY_LINE` (lines 57 and 58) are unchanged. The helper `expectTheFetchStoppedAtTheLedger` in `tests/acceptance/update-subcommand/update-rulings.test.mjs` (line 139) and its two tests at lines 146 and 155 change from the `fetch` stage to the `plan` stage, in both the assertion and the test name. The dry-run assertions in `update-rulings.test.mjs` (line 120) and `update-options.test.mjs` (lines 226, 256, 268 and 276) and the nothing-new assertions in `update-options.test.mjs` (line 123), `update-sequence.test.mjs` (lines 93, 114 and 131) and `update-fails-closed.test.mjs` (lines 195 and 196) take the new wording and no other change. The four tests of the describe block at `update-options.test.mjs:175-200` assert the substring `fetch --from`, which the new remedy of rule 3 extends, and the nothing-new assertion at `update-rulings.test.mjs:223` takes the new wording. Every week the update tests build must give each registered source both a covered interval and some mail, because an unseeded source refuses at planning time and a sender whose undated listing is empty refuses `gmail.sender-matches-nothing` at the Gmail probe. The default week, `theUsualWeek` (`update-domain-types.mjs:131-132`), gives `wttj` a covered interval that ends on the same day as LinkedIn's, so that a source with nothing waiting in the mailbox commits no day and the existing day-count assertions keep the number they assert today. The install fixtures need the same: `anInstallation`'s `covered` ledger holds one LinkedIn interval (`tests/acceptance/install-subcommand/support/install-domain-types.mjs:152`), so the tests that assert an empty stderr, at `status.test.mjs:114`, `install-refusals.test.mjs:244` and `install-writes-files.test.mjs:93`, would see a new `wttj` warning until that ledger carries a `wttj` interval too. The log fixture in `tests/acceptance/install-subcommand/status.test.mjs` (line 226) still passes, because that test reads only the last line, but it stops being a faithful sample of a real log and is updated with the rest. This list is what DESIGN found by reading; it is not a guarantee that no other assertion is reached, and DISTILL treats a further failure of pinned wording as expected work rather than a surprise.
10. **The Welcome to the Jungle backfill is finished before this release merges.** The human decided on 2026-12-16 that the first backfill is done by hand with `harvest fetch --source wttj`, in chunks. It is run from the checkout the LaunchAgent names as its working directory, because `.cache/coverage.json` resolves against that directory and a backfill run in a worktree leaves the scheduled job's ledger untouched. It is complete when `.cache/coverage.json` holds exactly one `wttj` interval whose `from` is the start day the operator chose and whose `to` is the last UTC day that had ended when the last chunk ran. The operator checks it by reading the `wttj` entries of that file: one entry with those two ends means every day between them is covered, and two or more entries mean a day inside the range is still uncovered and the morning run would meet it again every morning. A day the screen sets aside blocks that condition (DR-0022, coverage commit). Until the screen or the template that refuses it is fixed, the interval cannot close, and the merge waits: with the hole in place the plan succeeds, because a baseline exists, and the run then meets that day every morning and exits 1 at the `wttj` fetch with no build. The merge to `main` happens only after the condition holds, because the job runs whatever the checkout holds when it fires (DR-0018), and a missing `wttj` baseline on the first morning would refuse before any fetch and cost LinkedIn's rows as well. After the merge the operator pulls `main` in that checkout, so the job runs the merged code rather than the commit it held before. The checkout is left on `main`, and never on the R3 branch, at 05:30. A backfill chunk is not run across 05:30: a hand `fetch` takes no run lock, so a chunk still running when the job fires would have the scheduled `update` fetching the same source at the same time.
11. **The documents that describe this behaviour change with it at DELIVER.** `docs/reference/cli.md` carries the `update` stdout, stderr and notes rows and the `install` stderr row, all of which quote the single-source wording and the `fetch stopped at ledger.unreadable` stage. `docs/reference/refusals.md` carries the `update.no-baseline` remedy, the `update.stage-failed` stage list and the `ledger.unreadable` entry, which names the same stage. `docs/how-to/run-update-on-a-schedule.md` tells the operator which lines a good and a failed morning end with, and what the `update.no-baseline` warning means. On acceptance, DR-0016 gains a changelog entry and a pointer to this record, as it gained one for DR-0018.

## Exceptions

Revisit if:

- **A source stops sending mail.** Each source is fetched through the Gmail adapter, whose probe lists the sender's mail with no date bound and refuses `gmail.sender-matches-nothing` when that listing is empty. A source the operator unsubscribes from, or one whose sending address changes, would then stop the whole morning run. A way to mark a source dormant would be needed.
- **A wedged day stops the mornings.** A day holding a message the screen sets aside stays uncovered (DR-0022, coverage commit) and is attempted again every morning. The operator escape DR-0022's own exceptions describe becomes more valuable once one source's wedged day also costs the other source's rows.
- **One source's failure blocking every build becomes unacceptable.** Option D above is the alternative, and DR-0022's exceptions name the same trigger from the fetch side.
- **The summed day count in the closing line misleads.** Per-source counts in the closing line would replace the total, at the cost of the wording `status` and the how-to depend on.
- **A scheduler needs to know which source failed without reading text.** This sharpens DR-0016's first exception: the failing source now has to be parsed out of the stage word as well as the stage.
- **A single `--from` over every source becomes expensive.** Once a source's history is long, an override meant to seed one source re-plans every other source from the same day. Option B is the alternative.
