// Domain vocabulary for the update-subcommand acceptance tests (nWave Mandate-12).
//
// Production owns the domain nouns: the refusal codes come from src/. This module adds the operator's week (a cache, a
// ledger, a mailbox and a Sheet, all synthetic), the one origin that serves Gmail and Sheets, the command as an operator
// runs it (a spawned subprocess through the production composition root, the clock stopped by a `node --import`
// preload, an empty-HOME-style credential home with fake credentials), the observers of what the run left behind, and
// the wording the scenarios pin. Nothing here decides anything a production module decides.
//
// A week holds both registered sources (DR-0006): LinkedIn alerts with a plain-text part, and Welcome to the Jungle
// digests with an HTML part only, built from the invented records of fixtures/wttj/. A week that is not about seeding
// the new source gives it a ledger interval running to yesterday, so its fetch has nothing to do and asks Gmail nothing
// (`harvest fetch: wttj ... is already covered`). That keeps every scenario about LinkedIn about LinkedIn.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { createGmailFake, json } from '../../gmail-api-source/support/gmail-fake.mjs';
import { createGoogleFront, withLoopbackFake } from '../../sheets-api-target/support/google-front.mjs';
import { aGmailResource } from '../../gmail-api-source/support/gmail-domain-types.mjs';
import { anInterval, cachedMessageIds, committedCoverage } from '../../job-alert-harvester/support/domain-types.mjs';
import { Source, aDigest, anHtmlOnlyGmailResource } from '../../job-alert-harvester/support/wttj-fetch.mjs';
import { THREE_CARD_ADVERTS, WELCOME_LABEL, WELCOME_SENDER, WelcomeAlert } from '../../job-alert-harvester/support/wttj-fixtures.mjs';
import {
  KEY_COLUMN,
  aSheetsCredentialHome,
  cacheAlert,
  environment,
  fileDigests,
  keysOf,
  runHarvestAsync,
  tabRows,
  writeJson,
} from '../../sheets-api-target/support/sheets-domain-types.mjs';
import { aSheetHoldingTheCache, anAlert, anEmptySheet, dedupKeyOf, messagesOf, theAdverts } from '../../search-yield-summary/support/search-yield-domain-types.mjs';
import { Role, Search } from '../../search-yield-summary/support/yield-vocabulary.mjs';
import { isoDay, secondsAtStartOf } from './update-oracle.mjs';

export { UpdateRefusal, Next } from '../../../../src/core/update-plan.mjs';
export { CliRefusal } from '../../../../src/core/cli-options.mjs';
export { FetchRefusal } from '../../../../src/cli/fetch-loop.mjs';
export { RetryRefusal } from '../../../../src/core/retry-policy.mjs';
export { CredentialRefusal, TokenRefusal } from '../../../../src/core/oauth.mjs';
export { SheetsRefusal } from '../../../../src/core/sheets-refusals.mjs';
export { Role, Search, anAlert, theAdverts, dedupKeyOf };
export { Source, WelcomeAlert, WELCOME_LABEL, WELCOME_SENDER, THREE_CARD_ADVERTS };
export { aScratchWorkspace, useWorkspaceCleanup } from '../../search-yield-summary/support/search-yield-domain-types.mjs';
export { YIELD_HEADING_PREFIX } from '../../search-yield-summary/support/search-yield-domain-types.mjs';
export { fileDigests, runHarvestAsync, writeJson };

// ---------------------------------------------------------------- the clock

/** The instant every scenario's subprocess believes it is: 07:30 UTC on 10 September 2026. */
export const NOW = '2026-09-10T07:30:00.000Z';
export const TODAY = '2026-09-10';
/** The last UTC day that has fully ended at NOW: the newest day a fetch can cover. */
export const YESTERDAY = '2026-09-09';
const FIXED_CLOCK = pathToFileURL(new URL('../../search-yield-summary/support/fixed-clock.mjs', import.meta.url).pathname).href;

const LINKEDIN_SENDER = 'jobalerts-noreply@linkedin.com';
const SENDER_OF = Object.freeze({ [Source.LINKEDIN]: LINKEDIN_SENDER, [Source.WELCOME]: WELCOME_SENDER });

// ---------------------------------------------------------------- the wording the scenarios pin (DISTILL PINNED DECISIONS)

const quoted = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** DR-0016 decision 3, with the source the line is about (US-04: the run says so for that source). */
export const nothingNewLineFor = (source) => `harvest update: ${source} nothing new from Gmail`;
/** Any source's nothing-new line, whoever it names: what a scenario that is not about which source asserts. */
export const NOTHING_NEW = /^harvest update: [a-z]+ nothing new from Gmail$/;
/** One source's nothing-new line, which names that source (DR-0028 rule 4). */
export const nothingNewFor = (source) => new RegExp(`^harvest update: ${quoted(source)} nothing new from Gmail$`);
export const nothingNewLinesIn = (stdout) => linesOf(stdout).filter((line) => NOTHING_NEW.test(line));
/** The closing line of a run whose two stages both succeeded; `days` is every settled day the fetches covered, summed over the sources. */
export const summaryLineFor = (days) => `harvest update: complete, fetched ${days} day(s), built the Sheet`;
export const SUMMARY_LINE = /^harvest update: complete, fetched (\d+) day\(s\), built the Sheet$/;
/** What a preview says for one source: the range a run would fetch (clamped to settled days) and how many of its days that source's ledger does not cover. */
export const dryRunLineForSource = (source, from, to, uncovered) => `harvest update --dry-run: ${source} would fetch ${from}..${to}, ${uncovered} uncovered day(s)`;
/** The same range and count for whichever source the line names: what a scenario that is not about which source asserts. */
export const dryRunLineFor = (from, to, uncovered) => new RegExp(`^harvest update --dry-run: \\S+ would fetch ${quoted(from)}\\.\\.${quoted(to)}, ${uncovered} uncovered day\\(s\\)$`);
export const DRY_RUN_LINE = /^harvest update --dry-run: \S+ would fetch (\S+)\.\.(\S+), (\d+) uncovered day\(s\)$/;
/** The range a preview said it would fetch for one source: the line naming it, or the only line when none names a source. */
export function previewedRangeIn(stdout, source) {
  const lines = linesOf(stdout).filter((line) => DRY_RUN_LINE.test(line));
  const line = lines.find((candidate) => candidate.includes(`${source} `)) ?? (lines.length === 1 ? lines[0] : undefined);
  if (line === undefined) throw new Error(`previewedRangeIn: no preview line for ${source} in ${JSON.stringify(stdout)}`);
  const [, from, to, uncovered] = DRY_RUN_LINE.exec(line);
  return { from, to, uncoveredDays: Number(uncovered) };
}
/** The fetch stage's own progress line for one day (existing behaviour). */
export const FETCHED_DAY_LINE = (day) => new RegExp(`^harvest fetch: ${day}\\.\\.${day} — (\\d+) message\\(s\\)$`);
export const BUILD_MERGED_LINE = 'harvest build: merged';
export const BUILD_DRY_RUN_HEADING = /^harvest build --dry-run: plan for tab /;
export const STAGE_FAILED_PREFIX = 'update.stage-failed:';
/** A stage that stopped at an inner code: the fetch stage names its source, the others carry one word (DR-0028 rule 6). */
export const stageStoppedAt = (stage, code) =>
  new RegExp(`^${quoted(STAGE_FAILED_PREFIX)} ${stage === 'fetch' ? 'fetch [a-z]+' : stage} stopped at ${quoted(code)}`);
export const KEEPS_THE_FETCH = 'the fetch is kept';
export const RUN_AGAIN = 'run update again';

export const linesOf = (text) => text.split('\n').filter((line) => line !== '');
export const lastLineOf = (text) => linesOf(text).at(-1) ?? '';
export const indexOfLineMatching = (text, pattern) => linesOf(text).findIndex((line) => (typeof pattern === 'string' ? line === pattern : pattern.test(line)));
export const includesLine = (text, pattern) => indexOfLineMatching(text, pattern) >= 0;
export const stageFailedLinesIn = (stderr) => linesOf(stderr).filter((line) => line.startsWith(STAGE_FAILED_PREFIX));

// ---------------------------------------------------------------- alerts, digests and the week

/** One LinkedIn alert: the saved search that sent it, the day, and its adverts numbered from `first`. */
export const anAlertOn = (day, { search = Search.BROAD, first, titles = [Role.COACH] }) => anAlert({ search, on: day, adverts: theAdverts(titles, first) });
export const advertKeysOf = (alerts) => alerts.flatMap((alert) => alert.adverts.map((advert) => dedupKeyOf(advert.id)));

/** One Welcome to the Jungle digest: an invented fixture re-dated to `day`, and re-numbered when several share a fixture. */
export const aDigestOn = (day, { alert = WelcomeAlert.THREE_CARDS, id } = {}) => aDigest(alert, { on: day, ...(id === undefined ? {} : { id }) });
/** What the three-card digest advertises, as a reader of the Jobs tab sees it. */
export const THE_THREE_CARD_JOBS = Object.freeze(THREE_CARD_ADVERTS.map(({ job, company }) => `${job} at ${company}`));

const LEDGER = '.cache/coverage.json';
const LOCK = '.cache/update.lock';
export const ledgerPathOf = (week) => join(week.workspace, LEDGER);
export const lockPathOf = (week) => join(week.workspace, LOCK);
export const cacheRootOf = (week) => join(week.workspace, '.cache/messages');
const inside = (day, { from, to }) => day >= from && day <= to;
const dayOf = (record) => record.date.slice(0, 10);

/** Where a week's new-source ledger starts when the scenario is not about seeding it: before every `--from` any scenario gives. */
export const WELCOME_BASELINE_FROM = '2026-08-01';
const SEEDED = Object.freeze([{ from: WELCOME_BASELINE_FROM, to: YESTERDAY }]);

/** The new source's intervals: an explicit list, none, or (by default, when the LinkedIn ledger has intervals) one running to yesterday. */
const welcomeCoverFor = (welcomeCovered, covered) => {
  if (welcomeCovered === null) return [];
  if (welcomeCovered !== 'seeded') return welcomeCovered;
  return covered !== null && covered.length > 0 ? SEEDED : [];
};

/**
 * An operator's cache, ledger, mailbox and Sheet, for both registered sources.
 * @param {object} options
 * @param {object[]} [options.cached] LinkedIn alerts already in the cache (their days are normally covered)
 * @param {object[]} [options.waiting] LinkedIn alerts sitting in the mailbox, not yet fetched
 * @param {{ from: string, to: string, source?: string }[] | null} [options.covered] the ledger's LinkedIn intervals; null leaves no ledger file at all
 * @param {object[]} [options.welcomeCached] Welcome to the Jungle digests already in the cache
 * @param {object[]} [options.welcomeWaiting] Welcome to the Jungle digests sitting in the mailbox
 * @param {{ from: string, to: string }[] | null | 'seeded'} [options.welcomeCovered] the new source's intervals; null for an unseeded source, 'seeded' for one covered to yesterday whenever the LinkedIn ledger has intervals
 * @param {'holds-the-cache' | 'headers-only'} [options.sheet] what the Sheet holds before the run
 * @param {object} [options.home] the credential home the run starts with (a complete one by default)
 */
export function anOperatorsWeek({
  workspace,
  cached = [],
  waiting = [],
  covered = null,
  welcomeCached = [],
  welcomeWaiting = [],
  welcomeCovered = 'seeded',
  sheet = 'holds-the-cache',
  home = aSheetsCredentialHome(),
}) {
  const messages = messagesOf([...cached, ...waiting]);
  messages.slice(0, cached.length).forEach((record) => cacheAlert(workspace, record));
  welcomeCached.forEach((record) => cacheAlert(workspace, record));
  const mailbox = messages.slice(cached.length);
  const welcomeIntervals = welcomeCoverFor(welcomeCovered, covered).map((interval) =>
    anInterval({ source: Source.WELCOME, ...interval, messageCount: welcomeCached.filter((record) => inside(dayOf(record), interval)).length }),
  );
  const intervals = [
    ...(covered ?? []).map((interval) => anInterval({ ...interval, messageCount: cached.filter((alert) => inside(alert.on, interval)).length })),
    ...welcomeIntervals,
  ];
  if (covered !== null || welcomeIntervals.length > 0) writeJson(join(workspace, LEDGER), intervals);
  const gmail = createGmailFake({
    messages: [...mailbox.map((record) => aGmailResource({ record })), ...welcomeWaiting.map((record) => anHtmlOnlyGmailResource({ record }))],
  });
  const sheets = sheet === 'holds-the-cache' ? aSheetHoldingTheCache(workspace) : anEmptySheet();
  return {
    workspace,
    home,
    gmail,
    sheets,
    front: createGoogleFront({ gmail, sheets }),
    cachedIds: messages.slice(0, cached.length).map((record) => record.id),
    waitingIds: mailbox.map((record) => record.id),
    waitingAdvertKeys: advertKeysOf(waiting),
    cachedAdvertKeys: advertKeysOf(cached),
    welcomeCachedIds: welcomeCached.map((record) => record.id),
    welcomeWaitingIds: welcomeWaiting.map((record) => record.id),
  };
}

/** Two days already in the cache and covered through the 8th; yesterday's alert (the 9th) is waiting in the mailbox; the Sheet holds the cache. */
export const USUAL_CACHED = Object.freeze([
  anAlertOn('2026-09-07', { search: Search.BROAD, first: 1, titles: [Role.COACH] }),
  anAlertOn('2026-09-08', { search: Search.REGIONAL, first: 2, titles: [Role.SCRUM] }),
]);
export const USUAL_WAITING = Object.freeze([anAlertOn(YESTERDAY, { search: Search.BROAD, first: 3, titles: [Role.COACH, Role.ANALYST] })]);
/** A mailbox needs some alert from the sender or the fetch's probe refuses (`gmail.sender-matches-nothing`); this one is older than any covered day, so no run fetches it. */
export const AN_OLD_ALERT_IN_THE_MAILBOX = Object.freeze(anAlertOn('2026-09-01', { search: Search.BROAD, first: 9, titles: [Role.OWNER] }));
export const theUsualWeek = (workspace, overrides = {}) =>
  anOperatorsWeek({ workspace, cached: [...USUAL_CACHED], waiting: [...USUAL_WAITING], covered: [{ from: '2026-09-07', to: '2026-09-08' }], ...overrides });

// ---------------------------------------------------------------- running

const clockEnvironment = (clock) => ({ FIXED_CLOCK_ISO: clock, NODE_OPTIONS: `--import=${FIXED_CLOCK}` });

/** Runs `harvest <command> <args>` in the week's workspace against the one origin serving both fakes, with the clock stopped at `clock`. */
export const operatorRuns = (week, command, args = [], { clock = NOW } = {}) =>
  withLoopbackFake(week.front, (baseUrl) =>
    runHarvestAsync([command, ...args], { cwd: week.workspace, env: { ...environment(week.home, baseUrl), ...clockEnvironment(clock) }, timeoutMs: 90_000 }),
  );

/** `harvest update [args]` as an operator (or the scheduler) runs it. */
export const operatorRunsUpdate = (week, ...args) => operatorRuns(week, 'update', args);

// ---------------------------------------------------------------- faults

const askedFor = (request, source) => (request.query.q ?? '').includes(`from:${SENDER_OF[source]}`);
const windowStartsOnOrAfter = (request, fromDay) => Number(request.query.q?.match(/after:(\d+)/)?.[1] ?? 0) >= secondsAtStartOf(fromDay);

/** The mailbox answers `list` with a refusal only while `failing.on` is true, for a window starting on or after `fromDay`. */
export function gmailListingFailsFrom(week, fromDay, respond) {
  const failing = { on: true };
  week.gmail.override('list', respond, { when: (request) => failing.on && windowStartsOnOrAfter(request, fromDay) });
  return failing;
}

/** The same, for one source's listings only: another source's mail is served as usual. */
export function gmailListingFailsForSource(week, source, respond, { fromDay = null } = {}) {
  const failing = { on: true };
  week.gmail.override('list', respond, {
    when: (request) => failing.on && askedFor(request, source) && (fromDay === null || windowStartsOnOrAfter(request, fromDay)),
  });
  return failing;
}

/** The Sheet refuses the data batch only while `failing.on` is true. */
export function sheetRejectsTheDataBatch(week, respond) {
  const failing = { on: true };
  week.sheets.override('batch-update', respond, { when: () => failing.on });
  return failing;
}

export const emptyListing = () => json(200, { resultSizeEstimate: 0 });

// ---------------------------------------------------------------- the lock

const pidIsAlive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === 'EPERM';
  }
};
export { pidIsAlive };

/** A process id that belonged to a process that has exited. */
export function aDeadPid() {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const { pid } = spawnSync(process.execPath, ['-e', '']);
    if (pid && !pidIsAlive(pid)) return pid;
  }
  throw new Error('no dead process id found');
}

/** Leaves `.cache/update.lock` as a running `update` would: the holder's pid, as decimal digits. */
export function aLockHeldBy(week, pid) {
  mkdirSync(join(week.workspace, '.cache'), { recursive: true });
  writeFileSync(lockPathOf(week), String(pid), 'utf8');
}
export const theLockHolder = (week) => (existsSync(lockPathOf(week)) ? readFileSync(lockPathOf(week), 'utf8') : null);

// ---------------------------------------------------------------- observing

/** Port-exposed observables of the week after a run: the cache, the ledger, the Sheet, and how many requests each service saw. */
export function observeWeek(week) {
  return {
    'cache.messageIds': cachedMessageIds(cacheRootOf(week)),
    'ledger.coverage': committedCoverage(ledgerPathOf(week)).map(({ source, from, to }) => ({ source, from, to })),
    'sheet.jobKeys': keysOf(week.sheets.snapshot(), 'Jobs', KEY_COLUMN),
    'sheet.writeRequests': week.sheets.writeRequests().length,
    'gmail.requestCount': week.gmail.requests.length,
    'sheets.requestCount': week.sheets.requests.length,
  };
}
export const WEEK_UNIVERSE = Object.freeze(['cache.messageIds', 'ledger.coverage', 'sheet.jobKeys', 'sheet.writeRequests', 'gmail.requestCount', 'sheets.requestCount']);
/** The same plus every file under `.cache/` (cache, ledger, lock, anything else) as digests: for runs that must change nothing at all. */
export const observeWeekFiles = (week) => ({ ...observeWeek(week), 'workspace.files': fileDigests(join(week.workspace, '.cache')) });
export const WEEK_FILES_UNIVERSE = Object.freeze([...WEEK_UNIVERSE, 'workspace.files']);

/** The UTC days Gmail was asked to list for one source, in the order asked (read from each query's `after:` bound; the probe's undated listing is not a day). */
export const daysGmailWasAskedFor = (week, source = Source.LINKEDIN) =>
  week.gmail
    .requestsTo('list')
    .filter((request) => /after:\d+/.test(request.query.q ?? '') && askedFor(request, source))
    .map((request) => Number(request.query.q.match(/after:(\d+)/)[1]))
    .map((seconds) => isoDay(seconds / 86_400));

/** The coverage the ledger holds for one source, as `from..to` strings. */
export const coveredDaysOf = (week, source) => committedCoverage(ledgerPathOf(week)).filter((interval) => interval.source === source).map(({ from, to }) => `${from}..${to}`);
/** The coverage the ledger holds for linkedin, as `from..to` strings. */
export const coveredDays = (week) => coveredDaysOf(week, Source.LINKEDIN);
/** A state-delta predicate over `ledger.coverage`: one source's intervals read as exactly these `from..to` strings, whatever the other source holds. */
export const coveringFor = (source, ...ranges) => ({
  description: `${source} covered as ${ranges.join(', ')}`,
  holds: (_before, after) => JSON.stringify(after.filter((interval) => interval.source === source).map(({ from, to }) => `${from}..${to}`)) === JSON.stringify(ranges),
});

/** The jobs the Sheet holds for one source's label, as `<job> at <company>`. */
export const jobsInTheSheetFrom = (week, label) =>
  tabRows(week.sheets.snapshot(), 'Jobs')
    .rows.filter((row) => row.Source === label)
    .map((row) => `${row.Job} at ${row.Company}`);
