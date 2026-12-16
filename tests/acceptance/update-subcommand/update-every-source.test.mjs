// @contract-shape:bounded-change
// US-04 (the 05:30 update brings both sources into the Sheet): DDD-12 (`update` loops every source) and DDD-17 (a source's
// failure blocks the Sheet build). The run plans every source first, fetches each in turn (linkedin, then wttj), builds once
// and only when every fetch succeeded, reports per source, and takes `--from` as every source's start day. Subprocess layer:
// each case is a named example (Mandate 11); the Gmail and Sheets fakes serve both senders and script the failures.
import { describe, expect, it } from 'vitest';
import { assertStateDelta, unchanged } from '../../common/state-delta.mjs';
import { forbiddenFor, rateLimited } from '../gmail-api-source/support/gmail-fake.mjs';
import {
  BUILD_MERGED_LINE,
  DRY_RUN_LINE,
  RetryRefusal,
  SUMMARY_LINE,
  Source,
  THE_THREE_CARD_JOBS,
  UpdateRefusal,
  WELCOME_BASELINE_FROM,
  WELCOME_LABEL,
  WEEK_FILES_UNIVERSE,
  YESTERDAY,
  aDigestOn,
  aScratchWorkspace,
  anAlertOn,
  anOperatorsWeek,
  coveredDaysOf,
  coveringFor,
  daysGmailWasAskedFor,
  dryRunLineForSource,
  gmailListingFailsForSource,
  includesLine,
  jobsInTheSheetFrom,
  lastLineOf,
  linesOf,
  nothingNewLineFor,
  observeWeek,
  observeWeekFiles,
  operatorRunsUpdate,
  stageFailedLinesIn,
  stageStoppedAt,
  summaryLineFor,
  useWorkspaceCleanup,
} from './support/update-domain-types.mjs';

useWorkspaceCleanup();

const SLOW = 60_000;
const FIRST_DAY = '2026-09-07';
const AN_OLD_DIGEST_IN_THE_MAILBOX = Object.freeze(aDigestOn('2026-08-05', { id: 'd16e5700000000a9' }));
const allUnchanged = (names) => Object.fromEntries(names.map((name) => [name, unchanged()]));
const grew = (what) => ({ description: what, holds: (before, after) => after > before });
const buildLinesIn = (stdout) => linesOf(stdout).filter((line) => line === BUILD_MERGED_LINE);
const dryRunLinesIn = (stdout) => linesOf(stdout).filter((line) => DRY_RUN_LINE.test(line));

/** Both sources covered to the 8th: linkedin's alert and a Welcome digest wait for yesterday, and the Sheet holds no rows yet. */
const aWeekWithNewMailInBothSources = () =>
  anOperatorsWeek({
    workspace: aScratchWorkspace(),
    cached: [anAlertOn(FIRST_DAY, { first: 1 })],
    waiting: [anAlertOn(YESTERDAY, { first: 2 })],
    covered: [{ from: FIRST_DAY, to: '2026-09-08' }],
    welcomeCovered: [{ from: WELCOME_BASELINE_FROM, to: '2026-09-08' }],
    welcomeWaiting: [aDigestOn(YESTERDAY, { id: 'd16e5700000000b1' })],
    sheet: 'headers-only',
  });

describe('@driving_adapter harvest update brings every source into one Sheet', () => {
  it.skip('both sources have new mail: each is fetched and covered to yesterday, the Sheet gains the Welcome adverts, and the Sheet is built once', async () => {
    // Given both sources are covered to the 8th and each has a message waiting for yesterday
    const week = aWeekWithNewMailInBothSources();
    const before = observeWeek(week);
    // When the scheduled update runs
    const result = await operatorRunsUpdate(week);
    // Then it succeeds, closes with the two days fetched across the sources, and built the Sheet exactly once
    expect(result.status, result.stderr).toBe(0);
    expect(lastLineOf(result.stdout)).toBe(summaryLineFor(2));
    expect(buildLinesIn(result.stdout)).toHaveLength(1);
    // And Gmail was asked for yesterday for each source, and each source's ledger now runs to yesterday
    expect(daysGmailWasAskedFor(week, Source.LINKEDIN)).toEqual([YESTERDAY]);
    expect(daysGmailWasAskedFor(week, Source.WELCOME)).toEqual([YESTERDAY]);
    expect(coveredDaysOf(week, Source.LINKEDIN)).toEqual([`${FIRST_DAY}..${YESTERDAY}`]);
    expect(coveredDaysOf(week, Source.WELCOME)).toEqual([`${WELCOME_BASELINE_FROM}..${YESTERDAY}`]);
    // And the Jobs tab holds the digest's adverts under the Welcome to the Jungle source
    expect(jobsInTheSheetFrom(week, WELCOME_LABEL)).toEqual(expect.arrayContaining([...THE_THREE_CARD_JOBS]));
    assertStateDelta(before, observeWeek(week), {
      universe: ['cache.messageIds', 'ledger.coverage', 'sheet.jobKeys'],
      expected: {
        'cache.messageIds': {
          description: "yesterday's alert and yesterday's digest cached",
          holds: (b, a) => a.length === b.length + 2 && [...week.waitingIds, ...week.welcomeWaitingIds].every((id) => a.includes(id)),
        },
        'ledger.coverage': coveringFor(Source.WELCOME, `${WELCOME_BASELINE_FROM}..${YESTERDAY}`),
        'sheet.jobKeys': { description: 'the adverts of both sources appended', holds: (b, a) => a.length > b.length },
      },
    });
  }, SLOW);

  it.skip('only the new source has nothing new: the run says so for that source by name and still builds the Sheet', async () => {
    // Given linkedin has yesterday's alert waiting, and the Welcome mailbox holds only a digest from a day already covered
    const week = anOperatorsWeek({
      workspace: aScratchWorkspace(),
      cached: [anAlertOn(FIRST_DAY, { first: 1 })],
      waiting: [anAlertOn(YESTERDAY, { first: 2 })],
      covered: [{ from: FIRST_DAY, to: '2026-09-08' }],
      welcomeCovered: [{ from: WELCOME_BASELINE_FROM, to: '2026-09-08' }],
      welcomeWaiting: [AN_OLD_DIGEST_IN_THE_MAILBOX],
      sheet: 'headers-only',
    });
    // When the scheduled update runs
    const result = await operatorRunsUpdate(week);
    // Then the nothing-new line names the new source, the Sheet was still built, and linkedin's adverts are in it
    expect(result.status, result.stderr).toBe(0);
    expect(includesLine(result.stdout, nothingNewLineFor(Source.WELCOME))).toBe(true);
    expect(includesLine(result.stdout, nothingNewLineFor(Source.LINKEDIN))).toBe(false);
    expect(buildLinesIn(result.stdout)).toHaveLength(1);
    expect(linesOf(result.stdout).some((line) => SUMMARY_LINE.test(line))).toBe(true);
    expect(observeWeek(week)['sheet.jobKeys']).toEqual(expect.arrayContaining([...week.waitingAdvertKeys]));
  }, SLOW);

  it.skip('@error the new source\'s listing is refused: the run exits 1 naming the fetch and the source, builds nothing, and keeps the days linkedin committed', async () => {
    // Given both sources have a message waiting for yesterday, and Gmail refuses every listing for the Welcome sender
    const week = aWeekWithNewMailInBothSources();
    gmailListingFailsForSource(week, Source.WELCOME, () => forbiddenFor('forbidden'));
    // When the scheduled update runs
    const result = await operatorRunsUpdate(week);
    // Then the failure names the fetch stage, the source it was working on, and Gmail's own code, last on stderr
    expect(result.status).toBe(1);
    expect(stageFailedLinesIn(result.stderr)).toHaveLength(1);
    expect(lastLineOf(result.stderr)).toMatch(stageStoppedAt('fetch', RetryRefusal.UNAUTHORIZED));
    expect(lastLineOf(result.stderr)).toContain(Source.WELCOME);
    // And no build ran, and linkedin keeps the day it had already committed
    expect(buildLinesIn(result.stdout)).toHaveLength(0);
    expect(week.sheets.writeRequests()).toHaveLength(0);
    expect(coveredDaysOf(week, Source.LINKEDIN)).toEqual([`${FIRST_DAY}..${YESTERDAY}`]);
  }, SLOW);

  it.skip('@error the new source has no ledger and no start day: the run refuses before any fetch, naming the source and the refusal', async () => {
    // Given linkedin is covered to the 8th and the new source has no coverage at all
    const week = anOperatorsWeek({
      workspace: aScratchWorkspace(),
      cached: [anAlertOn(FIRST_DAY, { first: 1 })],
      waiting: [anAlertOn(YESTERDAY, { first: 2 })],
      covered: [{ from: FIRST_DAY, to: '2026-09-08' }],
      welcomeCovered: null,
      welcomeWaiting: [AN_OLD_DIGEST_IN_THE_MAILBOX],
      sheet: 'headers-only',
    });
    // When the scheduled update runs with no start day
    const result = await operatorRunsUpdate(week);
    // Then it refuses for want of a baseline, names the source that has none, and asked Gmail nothing
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(UpdateRefusal.NO_BASELINE);
    expect(result.stderr).toContain(Source.WELCOME);
    expect(week.gmail.requests).toHaveLength(0);
    expect(buildLinesIn(result.stdout)).toHaveLength(0);
    expect(week.sheets.writeRequests()).toHaveLength(0);
  }, SLOW);

  it.skip('a preview names every source with its own range and uncovered days, makes no Gmail request and writes nothing', async () => {
    // Given both sources have yesterday uncovered
    const week = aWeekWithNewMailInBothSources();
    const before = observeWeekFiles(week);
    // When the operator runs update --dry-run
    const result = await operatorRunsUpdate(week, '--dry-run');
    // Then one preview line per source names the range it would fetch and its uncovered day
    expect(result.status, result.stderr).toBe(0);
    expect(includesLine(result.stdout, dryRunLineForSource(Source.LINKEDIN, FIRST_DAY, YESTERDAY, 1))).toBe(true);
    expect(includesLine(result.stdout, dryRunLineForSource(Source.WELCOME, WELCOME_BASELINE_FROM, YESTERDAY, 1))).toBe(true);
    expect(dryRunLinesIn(result.stdout)).toHaveLength(2);
    // And Gmail was never contacted and nothing under .cache changed
    expect(week.gmail.requests).toHaveLength(0);
    expect(week.sheets.writeRequests()).toHaveLength(0);
    assertStateDelta(before, observeWeekFiles(week), {
      universe: WEEK_FILES_UNIVERSE,
      expected: { ...allUnchanged(WEEK_FILES_UNIVERSE), 'sheets.requestCount': grew('the Sheet was read for the preview') },
    });
  }, SLOW);

  it.skip('only linkedin is seeded: a start day seeds the new source, both are fetched, and the new one is covered from that day', async () => {
    // Given only the linkedin ledger exists, and each source has a message waiting for yesterday
    const week = anOperatorsWeek({
      workspace: aScratchWorkspace(),
      cached: [anAlertOn(FIRST_DAY, { first: 1 })],
      waiting: [anAlertOn(YESTERDAY, { first: 2 })],
      covered: [{ from: FIRST_DAY, to: '2026-09-08' }],
      welcomeCovered: null,
      welcomeWaiting: [aDigestOn(YESTERDAY, { id: 'd16e5700000000c1' })],
      sheet: 'headers-only',
    });
    // When the operator runs update with the 8th as the start day
    const result = await operatorRunsUpdate(week, '--from', '2026-09-08');
    // Then both sources were fetched from that day and the new source is covered from it
    expect(result.status, result.stderr).toBe(0);
    expect(daysGmailWasAskedFor(week, Source.LINKEDIN)).toEqual(['2026-09-08', YESTERDAY]);
    expect(daysGmailWasAskedFor(week, Source.WELCOME)).toEqual(['2026-09-08', YESTERDAY]);
    expect(coveredDaysOf(week, Source.WELCOME)).toEqual([`2026-09-08..${YESTERDAY}`]);
    expect(buildLinesIn(result.stdout)).toHaveLength(1);
    expect(jobsInTheSheetFrom(week, WELCOME_LABEL)).toEqual(expect.arrayContaining([...THE_THREE_CARD_JOBS]));
  }, SLOW);

  it.skip('@error seeding the new source is stopped by a quota refusal partway: the days before it are kept as one range, nothing is built, and the next run finishes the seeding', async () => {
    // Given neither source has coverage, digests wait for the 7th and 8th, and Gmail refuses the Welcome listings from the 8th on
    const week = anOperatorsWeek({
      workspace: aScratchWorkspace(),
      covered: [],
      waiting: [anAlertOn(FIRST_DAY, { first: 1 }), anAlertOn('2026-09-08', { first: 2 }), anAlertOn(YESTERDAY, { first: 3 })],
      welcomeCovered: null,
      welcomeWaiting: [aDigestOn(FIRST_DAY, { id: 'd16e5700000000d1' }), aDigestOn('2026-09-08', { id: 'd16e5700000000d2' })],
      sheet: 'headers-only',
    });
    const failing = gmailListingFailsForSource(week, Source.WELCOME, () => rateLimited(), { fromDay: '2026-09-08' });
    // When the operator runs update with the 7th as the start day for every source
    const stopped = await operatorRunsUpdate(week, '--from', FIRST_DAY);
    // Then the run exits 1 at the fetch with Gmail's quota code, builds nothing, and the new source keeps the 7th alone as one range
    expect(stopped.status).toBe(1);
    expect(lastLineOf(stopped.stderr)).toMatch(stageStoppedAt('fetch', RetryRefusal.QUOTA_EXHAUSTED));
    expect(buildLinesIn(stopped.stdout)).toHaveLength(0);
    expect(week.sheets.writeRequests()).toHaveLength(0);
    expect(coveredDaysOf(week, Source.WELCOME)).toEqual([`${FIRST_DAY}..${FIRST_DAY}`]);
    // And when Gmail answers again, the next run resumes the seeding and builds
    failing.on = false;
    const resumed = await operatorRunsUpdate(week, '--from', FIRST_DAY);
    expect(resumed.status, resumed.stderr).toBe(0);
    expect(coveredDaysOf(week, Source.WELCOME)).toEqual([`${FIRST_DAY}..${YESTERDAY}`]);
    expect(buildLinesIn(resumed.stdout)).toHaveLength(1);
  }, SLOW);
});
