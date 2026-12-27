// @contract-shape:bounded-change
// US-04 (the 05:30 update brings both sources into the Sheet) and DR-0028 (update plans every registered source before it
// fetches any): one `harvest update` plans every source in the registry from one read of the ledger, fetches each in
// registry order, reports a line per source, and builds the Sheet once if every fetch succeeded. Any source's failure
// stops the run before the build and names that source. The week holds both senders' mail: LinkedIn alerts with a
// plain-text part and Welcome to the Jungle digests with an HTML part only, all synthetic, every host example.invalid.
// Subprocess layer: each case is a named example (Mandate 11); the Gmail and Sheets fakes script the faults. The clock is
// stopped at 07:30 UTC on 10 September 2026, so yesterday is the 9th.
//
// This file pins the per-source wording DR-0028 rules 3 to 7 introduce; the single-source wording the existing update
// tests pin is left untouched until DELIVER (DR-0028 rule 9, and the DISTILL R3 list in the feature delta).
import { describe, expect, it } from 'vitest';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { assertStateDelta, setTo, unchanged } from '../../common/state-delta.mjs';
import { forbiddenFor, rateLimited } from '../gmail-api-source/support/gmail-fake.mjs';
import {
  AN_OLD_DIGEST_IN_THE_MAILBOX,
  BUILD_DRY_RUN_HEADING,
  BUILD_MERGED_LINE,
  EVERY_SOURCE_FILES_UNIVERSE,
  EVERY_SOURCE_UNIVERSE,
  KEEPS_THE_FETCH,
  NO_BASELINE_FOR_EACH,
  REGISTRY_ORDER,
  Role,
  STAGE_FAILED_PREFIX,
  SUMMARY_LINE,
  Search,
  Source,
  THE_THREE_CARD_JOBS,
  UpdateRefusal,
  RetryRefusal,
  WelcomeAlert,
  YESTERDAY,
  aDigest,
  aScratchWorkspace,
  anAlertOn,
  anEverySourceWeek,
  coveredDaysOf,
  daysAskedForBySource,
  dryRunLineFor,
  fetchedLineFor,
  gmailListingFailsForSource,
  gmailListingFailsFrom,
  gmailWasAskedAbout,
  includesLine,
  indexOfLineMatching,
  jobsInTheSheetFrom,
  lastLineOf,
  ledgerPathOf,
  linesOf,
  noBaselineDetailFor,
  nothingNewLineFor,
  observeEverySourceWeek,
  observeEverySourceWeekFiles,
  operatorRunsUpdate,
  sheetRejectsTheDataBatch,
  sourceOrderOf,
  stageFailedForSource,
  stageFailedLinesIn,
  summaryLineFor,
  useWorkspaceCleanup,
} from './support/every-source-week.mjs';

useWorkspaceCleanup();

const SLOW = 40_000;
const SEVENTH = '2026-09-07';
const EIGHTH = '2026-09-08';
const CARDS_IN_THE_WAITING_DIGEST = THE_THREE_CARD_JOBS.length;
const holdsThat = (description, holds) => ({ description, holds });
const grew = (what) => holdsThat(what, (before, after) => after > before);
const allUnchanged = (names) => Object.fromEntries(names.map((name) => [name, unchanged()]));

/** Both sources covered through the 8th, each with one of yesterday's messages waiting in the mailbox, and the Sheet holding the cache. */
const aMorningWithBothSources = (overrides = {}) =>
  anEverySourceWeek({
    workspace: aScratchWorkspace(),
    cachedAlerts: [anAlertOn(SEVENTH, { first: 1 }), anAlertOn(EIGHTH, { search: Search.REGIONAL, first: 2, titles: [Role.SCRUM] })],
    cachedDigests: [aDigest(WelcomeAlert.ONE_CARD, { on: EIGHTH })],
    waitingAlerts: [anAlertOn(YESTERDAY, { first: 3, titles: [Role.COACH, Role.ANALYST] })],
    waitingDigests: [aDigest(WelcomeAlert.THREE_CARDS, { on: YESTERDAY })],
    covered: [
      { from: SEVENTH, to: EIGHTH },
      { source: Source.WELCOME, from: SEVENTH, to: EIGHTH },
    ],
    ...overrides,
  });

/** Only LinkedIn has ever been fetched: its ledger runs to the 8th, the new source has no interval, and both have mail waiting. */
const aMorningWithTheNewSourceUnseeded = (overrides = {}) =>
  anEverySourceWeek({
    workspace: aScratchWorkspace(),
    cachedAlerts: [anAlertOn(SEVENTH, { first: 1 }), anAlertOn(EIGHTH, { search: Search.REGIONAL, first: 2, titles: [Role.SCRUM] })],
    waitingAlerts: [anAlertOn(YESTERDAY, { first: 3, titles: [Role.COACH] })],
    waitingDigests: [aDigest(WelcomeAlert.THREE_CARDS, { on: SEVENTH }), aDigest(WelcomeAlert.ONE_CARD, { on: YESTERDAY })],
    covered: [{ from: SEVENTH, to: EIGHTH }],
    ...overrides,
  });

describe('@driving_adapter harvest update brings every registered source into the Sheet in one run (US-04, AC-1, DR-0028 rules 1, 4 and 5)', () => {
  it.skip('@driving_adapter @real-io Operator runs update and finds yesterday fetched for both senders, a line each, and one Sheet holding both their adverts', async () => {
    // Given both sources are covered through the 8th and each has one of yesterday's messages waiting in the mailbox
    const week = aMorningWithBothSources();
    const before = observeEverySourceWeek(week);
    // When the operator runs update
    const result = await operatorRunsUpdate(week);
    // Then it succeeds, reports LinkedIn then the new source, and closes with the two days as one total
    expect(result.status, result.stderr).toBe(0);
    expect(includesLine(result.stdout, fetchedLineFor(Source.LINKEDIN, 1))).toBe(true);
    expect(includesLine(result.stdout, fetchedLineFor(Source.WELCOME, 1))).toBe(true);
    expect(indexOfLineMatching(result.stdout, fetchedLineFor(Source.LINKEDIN, 1))).toBeLessThan(indexOfLineMatching(result.stdout, fetchedLineFor(Source.WELCOME, 1)));
    expect(indexOfLineMatching(result.stdout, fetchedLineFor(Source.WELCOME, 1))).toBeLessThan(indexOfLineMatching(result.stdout, BUILD_MERGED_LINE));
    expect(lastLineOf(result.stdout)).toBe(summaryLineFor(2));
    // And Gmail was asked for yesterday on behalf of each source, in registry order
    expect(sourceOrderOf(week)).toEqual([...REGISTRY_ORDER]);
    expect(daysAskedForBySource(week, Source.LINKEDIN)).toEqual([YESTERDAY]);
    expect(daysAskedForBySource(week, Source.WELCOME)).toEqual([YESTERDAY]);
    // And both messages are cached, each source is covered through yesterday, and the Sheet gained the adverts of both
    assertStateDelta(before, observeEverySourceWeek(week), {
      universe: EVERY_SOURCE_UNIVERSE,
      expected: {
        'cache.messageIds': setTo([...week.cachedIds, ...week.waitingIds].sort()),
        'ledger.linkedin': setTo([`${SEVENTH}..${YESTERDAY}`]),
        'ledger.wttj': setTo([`${SEVENTH}..${YESTERDAY}`]),
        'sheet.jobKeys': holdsThat(
          `the ${week.waitingAlertKeys.length} LinkedIn adverts and the ${CARDS_IN_THE_WAITING_DIGEST} cards of the waiting digest appended`,
          (was, now) => now.length === was.length + week.waitingAlertKeys.length + CARDS_IN_THE_WAITING_DIGEST && week.waitingAlertKeys.every((key) => now.includes(key)),
        ),
        'sheet.writeRequests': grew('the data was written'),
        'gmail.requestCount': grew('Gmail was read'),
        'sheets.requestCount': grew('the Sheet was read and written'),
      },
    });
    // And the three jobs the waiting digest advertises are in the Jobs tab under the new source's own name
    expect(jobsInTheSheetFrom(week, Source.WELCOME)).toEqual(expect.arrayContaining([...THE_THREE_CARD_JOBS]));
  }, SLOW);

  it('no source is fetched after the build starts: Gmail is finished with before the Sheet is first touched, and one data batch is sent', async () => {
    // Given both sources have one of yesterday's messages waiting
    const week = aMorningWithBothSources();
    // When the operator runs update
    const result = await operatorRunsUpdate(week);
    // Then every Gmail call happened before the first Sheets call, and the Sheet was written once
    expect(result.status, result.stderr).toBe(0);
    const trace = week.front.trace;
    expect(trace.findLastIndex((entry) => entry.service === 'gmail')).toBeLessThan(trace.findIndex((entry) => entry.service === 'sheets'));
    expect(week.sheets.requestsTo('batch-update')).toHaveLength(1);
  }, SLOW);

  it.skip('@error a source with nothing waiting says so for itself, and the run still fetches the other and builds', async () => {
    // Given the new source is already covered through yesterday with nothing waiting, and LinkedIn still has yesterday to fetch
    const week = anEverySourceWeek({
      workspace: aScratchWorkspace(),
      cachedAlerts: [anAlertOn(SEVENTH, { first: 1 }), anAlertOn(EIGHTH, { search: Search.REGIONAL, first: 2, titles: [Role.SCRUM] })],
      cachedDigests: [aDigest(WelcomeAlert.ONE_CARD, { on: YESTERDAY })],
      waitingAlerts: [anAlertOn(YESTERDAY, { first: 3, titles: [Role.COACH] })],
      covered: [
        { from: SEVENTH, to: EIGHTH },
        { source: Source.WELCOME, from: SEVENTH, to: YESTERDAY },
      ],
    });
    // When the operator runs update
    const result = await operatorRunsUpdate(week);
    // Then the quiet source is named as having nothing new, once, LinkedIn's day is reported, and the build runs
    expect(result.status, result.stderr).toBe(0);
    expect(linesOf(result.stdout).filter((line) => line === nothingNewLineFor(Source.WELCOME))).toHaveLength(1);
    expect(includesLine(result.stdout, fetchedLineFor(Source.LINKEDIN, 1))).toBe(true);
    expect(includesLine(result.stdout, BUILD_MERGED_LINE)).toBe(true);
    expect(lastLineOf(result.stdout)).toBe(summaryLineFor(1));
    expect(daysAskedForBySource(week, Source.WELCOME)).toEqual([]);
  }, SLOW);

  it.skip('a calendar day fetched for both sources counts twice in the closing line, and each source\'s own line explains the total', async () => {
    // Given both sources are covered to the 7th and each has mail waiting for the 8th and for yesterday
    const week = anEverySourceWeek({
      workspace: aScratchWorkspace(),
      cachedAlerts: [anAlertOn(SEVENTH, { first: 1 })],
      cachedDigests: [aDigest(WelcomeAlert.SALARY_STERLING_RANGE, { on: SEVENTH })],
      waitingAlerts: [anAlertOn(EIGHTH, { search: Search.REGIONAL, first: 2, titles: [Role.SCRUM] }), anAlertOn(YESTERDAY, { first: 3, titles: [Role.COACH] })],
      waitingDigests: [aDigest(WelcomeAlert.THREE_CARDS, { on: EIGHTH }), aDigest(WelcomeAlert.ONE_CARD, { on: YESTERDAY })],
      covered: [
        { from: SEVENTH, to: SEVENTH },
        { source: Source.WELCOME, from: SEVENTH, to: SEVENTH },
      ],
    });
    // When the operator runs update
    const result = await operatorRunsUpdate(week);
    // Then each source reports its two days and the closing line totals four
    expect(result.status, result.stderr).toBe(0);
    expect(includesLine(result.stdout, fetchedLineFor(Source.LINKEDIN, 2))).toBe(true);
    expect(includesLine(result.stdout, fetchedLineFor(Source.WELCOME, 2))).toBe(true);
    expect(lastLineOf(result.stdout)).toBe(summaryLineFor(4));
    expect(daysAskedForBySource(week, Source.LINKEDIN)).toEqual([EIGHTH, YESTERDAY]);
    expect(daysAskedForBySource(week, Source.WELCOME)).toEqual([EIGHTH, YESTERDAY]);
    expect(coveredDaysOf(week, Source.WELCOME)).toEqual([`${SEVENTH}..${YESTERDAY}`]);
  }, SLOW);
});

describe('@driving_adapter a source that fails stops the morning before the build and is named (US-04, AC-2, DR-0028 rule 6)', () => {
  it.skip('@error the new source\'s fetch failing stops the run: no build, exit 1, the stage names the new source, and LinkedIn\'s day is kept', async () => {
    // Given both sources have yesterday waiting, and Gmail refuses every listing of the new source's mail
    const week = aMorningWithBothSources();
    gmailListingFailsForSource(week, Source.WELCOME, () => forbiddenFor('forbidden'));
    // When the operator runs update
    const result = await operatorRunsUpdate(week);
    // Then one stage-failed line, last on stderr, names the fetch of that source and Gmail's own code
    expect(result.status).toBe(1);
    expect(stageFailedLinesIn(result.stderr)).toHaveLength(1);
    expect(lastLineOf(result.stderr).startsWith(stageFailedForSource('fetch', Source.WELCOME))).toBe(true);
    expect(lastLineOf(result.stderr)).toContain(RetryRefusal.UNAUTHORIZED);
    // And nothing was built, the Sheet was never reached, and LinkedIn's fetched day is kept and reported
    expect(includesLine(result.stdout, BUILD_MERGED_LINE)).toBe(false);
    expect(linesOf(result.stdout).some((line) => SUMMARY_LINE.test(line))).toBe(false);
    expect(week.sheets.requests).toHaveLength(0);
    expect(includesLine(result.stdout, fetchedLineFor(Source.LINKEDIN, 1))).toBe(true);
    expect(coveredDaysOf(week, Source.LINKEDIN)).toEqual([`${SEVENTH}..${YESTERDAY}`]);
    expect(coveredDaysOf(week, Source.WELCOME)).toEqual([`${SEVENTH}..${EIGHTH}`]);
  }, SLOW);

  it.skip('@error the first source to fail ends the run: a failed LinkedIn fetch leaves the new source unasked and uncovered', async () => {
    // Given Gmail refuses every listing of LinkedIn's mail
    const week = aMorningWithBothSources();
    gmailListingFailsForSource(week, Source.LINKEDIN, () => forbiddenFor('forbidden'));
    // When the operator runs update
    const result = await operatorRunsUpdate(week);
    // Then the failure names LinkedIn's fetch, and the new source was never asked about at all
    expect(result.status).toBe(1);
    expect(lastLineOf(result.stderr).startsWith(stageFailedForSource('fetch', Source.LINKEDIN))).toBe(true);
    expect(gmailWasAskedAbout(week, Source.WELCOME)).toBe(false);
    expect(coveredDaysOf(week, Source.WELCOME)).toEqual([`${SEVENTH}..${EIGHTH}`]);
    expect(week.sheets.requests).toHaveLength(0);
  }, SLOW);

  it.skip('@error a fetch interrupted by Gmail\'s quota keeps the days already committed, and the next run resumes at the first uncovered day', async () => {
    // Given both sources are covered to the 6th, each has mail waiting for the 7th, 8th and 9th, and Gmail answers any listing from the 8th with a quota refusal
    const week = anEverySourceWeek({
      workspace: aScratchWorkspace(),
      cachedAlerts: [anAlertOn('2026-09-05', { first: 1 }), anAlertOn('2026-09-06', { search: Search.REGIONAL, first: 2, titles: [Role.SCRUM] })],
      cachedDigests: [aDigest(WelcomeAlert.SALARY_STERLING_RANGE, { on: '2026-09-06' })],
      waitingAlerts: [anAlertOn(SEVENTH, { first: 3 }), anAlertOn(EIGHTH, { first: 4, titles: [Role.OWNER] }), anAlertOn(YESTERDAY, { first: 5, titles: [Role.COACH] })],
      waitingDigests: [
        aDigest(WelcomeAlert.THREE_CARDS, { on: SEVENTH }),
        aDigest(WelcomeAlert.ONE_CARD, { on: EIGHTH }),
        aDigest(WelcomeAlert.SALARY_ABOVE_MINIMUM, { on: YESTERDAY }),
      ],
      covered: [
        { from: '2026-09-05', to: '2026-09-06' },
        { source: Source.WELCOME, from: '2026-09-05', to: '2026-09-06' },
      ],
    });
    const failing = gmailListingFailsFrom(week, EIGHTH, () => rateLimited());
    // When the operator runs update
    const stopped = await operatorRunsUpdate(week);
    // Then the run stops at LinkedIn's fetch with Gmail's quota code, the 7th stays committed and nothing is built
    expect(stopped.status).toBe(1);
    expect(stageFailedLinesIn(stopped.stderr)).toHaveLength(1);
    expect(lastLineOf(stopped.stderr).startsWith(stageFailedForSource('fetch', Source.LINKEDIN))).toBe(true);
    expect(lastLineOf(stopped.stderr)).toContain(RetryRefusal.QUOTA_EXHAUSTED);
    expect(coveredDaysOf(week, Source.LINKEDIN)).toEqual([`2026-09-05..${SEVENTH}`]);
    expect(coveredDaysOf(week, Source.WELCOME)).toEqual(['2026-09-05..2026-09-06']);
    expect(week.sheets.requests).toHaveLength(0);
    // And once Gmail answers again, the next run resumes LinkedIn at the 8th, fetches the new source from the 7th, and builds
    failing.on = false;
    const resumed = await operatorRunsUpdate(week);
    expect(resumed.status, resumed.stderr).toBe(0);
    expect(daysAskedForBySource(week, Source.LINKEDIN).slice(-2)).toEqual([EIGHTH, YESTERDAY]);
    expect(daysAskedForBySource(week, Source.WELCOME)).toEqual([SEVENTH, EIGHTH, YESTERDAY]);
    expect(includesLine(resumed.stdout, fetchedLineFor(Source.LINKEDIN, 2))).toBe(true);
    expect(includesLine(resumed.stdout, fetchedLineFor(Source.WELCOME, 3))).toBe(true);
    expect(lastLineOf(resumed.stdout)).toBe(summaryLineFor(5));
    expect(coveredDaysOf(week, Source.LINKEDIN)).toEqual([`2026-09-05..${YESTERDAY}`]);
    expect(coveredDaysOf(week, Source.WELCOME)).toEqual([`2026-09-05..${YESTERDAY}`]);
  }, SLOW);

  it.skip('@error the per-source lines stay on stdout when the build then fails, and the refusal says the fetch is kept', async () => {
    // Given both sources have yesterday waiting and the Sheet refuses the data batch
    const week = aMorningWithBothSources();
    sheetRejectsTheDataBatch(week, () => forbiddenFor('forbidden'));
    // When the operator runs update
    const result = await operatorRunsUpdate(week);
    // Then both sources' lines are still on stdout, and stderr ends with the build named and the fetch kept
    expect(result.status).toBe(1);
    expect(includesLine(result.stdout, fetchedLineFor(Source.LINKEDIN, 1))).toBe(true);
    expect(includesLine(result.stdout, fetchedLineFor(Source.WELCOME, 1))).toBe(true);
    expect(linesOf(result.stdout).some((line) => SUMMARY_LINE.test(line))).toBe(false);
    expect(lastLineOf(result.stderr).startsWith(`${STAGE_FAILED_PREFIX} build`)).toBe(true);
    expect(lastLineOf(result.stderr)).toContain(KEEPS_THE_FETCH);
  }, SLOW);
});

describe('@driving_adapter a source with no fetched days is explained before anything is fetched (US-04, AC-3, AC-7, DR-0028 rule 3)', () => {
  it.skip('@error an unseeded new source refuses before any Gmail call, naming the source and the command that seeds it, both ends included', async () => {
    // Given only LinkedIn has a ledger interval and the operator gives no start day
    const week = aMorningWithTheNewSourceUnseeded();
    const before = observeEverySourceWeekFiles(week);
    // When the operator runs update
    const result = await operatorRunsUpdate(week);
    // Then it refuses for want of a baseline, naming the source and the fetch that seeds it
    expect(result.status).toBe(1);
    expect(lastLineOf(result.stderr)).toContain(UpdateRefusal.NO_BASELINE);
    expect(result.stderr).toContain(noBaselineDetailFor(Source.WELCOME));
    expect(result.stdout).toBe('');
    // And neither service was reached and nothing in the workspace moved
    expect(week.gmail.requests).toHaveLength(0);
    expect(week.sheets.requests).toHaveLength(0);
    assertStateDelta(before, observeEverySourceWeekFiles(week), { universe: EVERY_SOURCE_FILES_UNIVERSE, expected: allUnchanged(EVERY_SOURCE_FILES_UNIVERSE) });
  }, SLOW);

  it.skip('@error both sources unseeded are named together in one refusal, in registry order, with the command form given once', async () => {
    // Given a ledger that holds no interval at all
    const week = anEverySourceWeek({
      workspace: aScratchWorkspace(),
      waitingAlerts: [anAlertOn(YESTERDAY, { first: 1 })],
      waitingDigests: [aDigest(WelcomeAlert.THREE_CARDS, { on: YESTERDAY })],
      covered: [],
      sheet: 'headers-only',
    });
    // When the operator runs update
    const result = await operatorRunsUpdate(week);
    // Then one refusal names both sources, LinkedIn first, and gives the fetch form once
    expect(result.status).toBe(1);
    const refusals = linesOf(result.stderr).filter((line) => line.includes(UpdateRefusal.NO_BASELINE));
    expect(refusals).toHaveLength(1);
    expect(refusals[0].indexOf(Source.LINKEDIN)).toBeGreaterThanOrEqual(0);
    expect(refusals[0].indexOf(Source.LINKEDIN)).toBeLessThan(refusals[0].indexOf(Source.WELCOME));
    expect(refusals[0]).toContain(NO_BASELINE_FOR_EACH);
    expect(week.gmail.requests).toHaveLength(0);
  }, SLOW);

  it.skip('@error a preview refuses the same way, naming the unseeded source', async () => {
    // Given only LinkedIn has a ledger interval
    const week = aMorningWithTheNewSourceUnseeded();
    // When the operator previews the update
    const result = await operatorRunsUpdate(week, '--dry-run');
    // Then the preview refuses for want of a baseline, naming the source
    expect(result.status).toBe(1);
    expect(lastLineOf(result.stderr)).toContain(UpdateRefusal.NO_BASELINE);
    expect(result.stderr).toContain(noBaselineDetailFor(Source.WELCOME));
    expect(result.stdout).toBe('');
  }, SLOW);

  it.skip('--from gives every source its start day, so the unseeded source is fetched from that day and LinkedIn from where it left off', async () => {
    // Given only LinkedIn has a ledger interval, running to the 8th, and the new source has digests waiting from the 7th
    const week = aMorningWithTheNewSourceUnseeded();
    // When the operator runs update --from 7 September
    const result = await operatorRunsUpdate(week, '--from', SEVENTH);
    // Then LinkedIn is asked only for its uncovered day and the new source for the three days from the start given
    expect(result.status, result.stderr).toBe(0);
    expect(daysAskedForBySource(week, Source.LINKEDIN)).toEqual([YESTERDAY]);
    expect(daysAskedForBySource(week, Source.WELCOME)).toEqual([SEVENTH, EIGHTH, YESTERDAY]);
    expect(includesLine(result.stdout, fetchedLineFor(Source.LINKEDIN, 1))).toBe(true);
    expect(includesLine(result.stdout, fetchedLineFor(Source.WELCOME, 3))).toBe(true);
    expect(lastLineOf(result.stdout)).toBe(summaryLineFor(4));
    expect(coveredDaysOf(week, Source.WELCOME)).toEqual([`${SEVENTH}..${YESTERDAY}`]);
  }, SLOW);
});

describe('@driving_adapter harvest update --dry-run previews every source and fetches none of them (US-04, AC-4, DR-0028 rule 7)', () => {
  it.skip('@error the preview prints one line per source, in registry order, before the build\'s own preview, and makes no Gmail request and no write', async () => {
    // Given both sources are covered through the 8th with yesterday waiting
    const week = aMorningWithBothSources();
    const before = observeEverySourceWeekFiles(week);
    // When the operator runs update --dry-run
    const result = await operatorRunsUpdate(week, '--dry-run');
    // Then each source's range and uncovered days are printed, LinkedIn first, then the build's preview
    expect(result.status, result.stderr).toBe(0);
    expect(includesLine(result.stdout, dryRunLineFor(Source.LINKEDIN, SEVENTH, YESTERDAY, 1))).toBe(true);
    expect(includesLine(result.stdout, dryRunLineFor(Source.WELCOME, SEVENTH, YESTERDAY, 1))).toBe(true);
    expect(indexOfLineMatching(result.stdout, dryRunLineFor(Source.LINKEDIN, SEVENTH, YESTERDAY, 1))).toBeLessThan(
      indexOfLineMatching(result.stdout, dryRunLineFor(Source.WELCOME, SEVENTH, YESTERDAY, 1)),
    );
    expect(indexOfLineMatching(result.stdout, dryRunLineFor(Source.WELCOME, SEVENTH, YESTERDAY, 1))).toBeLessThan(indexOfLineMatching(result.stdout, BUILD_DRY_RUN_HEADING));
    // And Gmail was never contacted, nothing was written, and every file under .cache is as it was
    expect(week.gmail.requests).toHaveLength(0);
    expect(week.sheets.writeRequests()).toHaveLength(0);
    assertStateDelta(before, observeEverySourceWeekFiles(week), {
      universe: EVERY_SOURCE_FILES_UNIVERSE,
      expected: { ...allUnchanged(EVERY_SOURCE_FILES_UNIVERSE), 'sheets.requestCount': grew('the Sheet was read for the preview') },
    });
  }, SLOW);

  it.skip('@error the preview counts each source\'s uncovered days from its own coverage', async () => {
    // Given LinkedIn is covered through the 8th and the new source only for the 5th
    const week = anEverySourceWeek({
      workspace: aScratchWorkspace(),
      cachedAlerts: [anAlertOn(SEVENTH, { first: 1 }), anAlertOn(EIGHTH, { search: Search.REGIONAL, first: 2, titles: [Role.SCRUM] })],
      cachedDigests: [aDigest(WelcomeAlert.ONE_CARD, { on: '2026-09-05' })],
      waitingAlerts: [anAlertOn(YESTERDAY, { first: 3, titles: [Role.COACH] })],
      waitingDigests: [aDigest(WelcomeAlert.THREE_CARDS, { on: YESTERDAY })],
      covered: [
        { from: SEVENTH, to: EIGHTH },
        { source: Source.WELCOME, from: '2026-09-05', to: '2026-09-05' },
      ],
    });
    // When the operator runs update --dry-run
    const result = await operatorRunsUpdate(week, '--dry-run');
    // Then LinkedIn shows one uncovered day from the 7th and the new source four from the 5th
    expect(result.status, result.stderr).toBe(0);
    expect(includesLine(result.stdout, dryRunLineFor(Source.LINKEDIN, SEVENTH, YESTERDAY, 1))).toBe(true);
    expect(includesLine(result.stdout, dryRunLineFor(Source.WELCOME, '2026-09-05', YESTERDAY, 4))).toBe(true);
    expect(week.gmail.requests).toHaveLength(0);
  }, SLOW);
});

describe('@driving_adapter harvest update reads the ledger before it fetches anything, so an unreadable ledger is the plan stage (DR-0028 rule 1)', () => {
  const unreadableLedgers = [
    [
      'a ledger place that holds a directory',
      (week) => {
        rmSync(ledgerPathOf(week));
        mkdirSync(ledgerPathOf(week));
      },
    ],
    ['a ledger holding text that is not a ledger', (week) => writeFileSync(ledgerPathOf(week), 'this is not a ledger', 'utf8')],
  ];

  for (const [label, spoil] of unreadableLedgers) {
    it.skip(`@error a real run over ${label} stops at the plan, before any Gmail call, and changes nothing`, async () => {
      // Given the coverage ledger cannot be read
      const week = aMorningWithBothSources();
      spoil(week);
      // When the operator runs update
      const result = await operatorRunsUpdate(week);
      // Then the plan is named with the ledger's own code, once, last on stderr, and no service was reached
      expect(result.status).toBe(1);
      expect(stageFailedLinesIn(result.stderr)).toHaveLength(1);
      expect(lastLineOf(result.stderr).startsWith(`${STAGE_FAILED_PREFIX} plan stopped at ledger.unreadable`)).toBe(true);
      expect(result.stdout).toBe('');
      expect(week.gmail.requests).toHaveLength(0);
      expect(week.sheets.requests).toHaveLength(0);
    }, SLOW);
  }

  it.skip('@error a mailbox the new source has never written to is still only met at the fetch, after every source has been planned', async () => {
    // Given both sources are covered through the 8th but the mailbox holds no recent mail from the new source
    const week = aMorningWithBothSources({ waitingDigests: [AN_OLD_DIGEST_IN_THE_MAILBOX] });
    // When the operator runs update
    const result = await operatorRunsUpdate(week);
    // Then LinkedIn's day is fetched first and the new source's quiet day is covered with no message, so the run still builds
    expect(result.status, result.stderr).toBe(0);
    expect(includesLine(result.stdout, fetchedLineFor(Source.LINKEDIN, 1))).toBe(true);
    expect(includesLine(result.stdout, fetchedLineFor(Source.WELCOME, 1))).toBe(true);
    expect(lastLineOf(result.stdout)).toBe(summaryLineFor(2));
    expect(coveredDaysOf(week, Source.WELCOME)).toEqual([`${SEVENTH}..${YESTERDAY}`]);
  }, SLOW);
});
