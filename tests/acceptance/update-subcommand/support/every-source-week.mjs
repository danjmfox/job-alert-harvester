// Domain vocabulary for the release R3 update tests (US-04, the 05:30 update brings both sources into the Sheet, DR-0028).
//
// The existing update support (update-domain-types.mjs) builds a week of LinkedIn mail alone and owns the single-source
// wording DR-0028 replaces. That module is left exactly as it is until DELIVER; this one adds what a week of every
// registered source needs: a mailbox holding LinkedIn alerts (a plain-text part) beside Welcome to the Jungle digests
// (an HTML part only, built from the invented records in fixtures/wttj/), a ledger that may seed each source
// separately, the per-source wording DR-0028 pins, and observers that read each source's coverage back on its own.
//
// Nothing here decides anything a production module decides. Every message is synthetic, every host is example.invalid,
// and the command runs as an operator runs it: a real subprocess through the production composition root, against the
// one loopback origin that serves the Gmail and Sheets fakes, with the clock stopped by a `node --import` preload.

import { join } from 'node:path';

import { createGmailFake } from '../../gmail-api-source/support/gmail-fake.mjs';
import { createGoogleFront } from '../../sheets-api-target/support/google-front.mjs';
import { aGmailResource } from '../../gmail-api-source/support/gmail-domain-types.mjs';
import { anInterval, cachedMessageIds, committedCoverage } from '../../job-alert-harvester/support/domain-types.mjs';
import { aDigest, anHtmlOnlyGmailResource } from '../../job-alert-harvester/support/wttj-fetch.mjs';
import { THREE_CARD_ADVERTS, WELCOME_LABEL, WELCOME_SENDER, WelcomeAlert } from '../../job-alert-harvester/support/wttj-fixtures.mjs';
import { KEY_COLUMN, aSheetsCredentialHome, cacheAlert, fileDigests, keysOf, tabRows, writeJson } from '../../sheets-api-target/support/sheets-domain-types.mjs';
import { aSheetHoldingTheCache, anEmptySheet, dedupKeyOf, messagesOf } from '../../search-yield-summary/support/search-yield-domain-types.mjs';
import { isoDay } from './update-oracle.mjs';

export { WelcomeAlert, aDigest, WELCOME_LABEL, WELCOME_SENDER, THREE_CARD_ADVERTS };
export { RetryRefusal } from './update-domain-types.mjs';
export { YESTERDAY, TODAY, NOW, Role, Search, anAlertOn, operatorRuns, operatorRunsUpdate, aScratchWorkspace, useWorkspaceCleanup } from './update-domain-types.mjs';
export { BUILD_DRY_RUN_HEADING, BUILD_MERGED_LINE, KEEPS_THE_FETCH, STAGE_FAILED_PREFIX, SUMMARY_LINE, UpdateRefusal, summaryLineFor } from './update-domain-types.mjs';
export { includesLine, indexOfLineMatching, lastLineOf, linesOf, stageFailedLinesIn } from './update-domain-types.mjs';
export { gmailListingFailsFrom, sheetRejectsTheDataBatch } from './update-domain-types.mjs';

/** The sources the registry declares, in the order it declares them (src/core/sources/registry.mjs). */
export const Source = Object.freeze({ LINKEDIN: 'linkedin', WELCOME: 'wttj' });
export const REGISTRY_ORDER = Object.freeze([Source.LINKEDIN, Source.WELCOME]);
/** The sender each source's mail comes from, as its descriptor declares it: what a per-source fault or listing is matched on. */
export const SENDER_OF = Object.freeze({ [Source.LINKEDIN]: 'jobalerts-noreply@linkedin.com', [Source.WELCOME]: WELCOME_SENDER });
/** The label the Sheet's Source column carries for each source. */
export const LABEL_OF = Object.freeze({ [Source.LINKEDIN]: 'LinkedIn', [Source.WELCOME]: WELCOME_LABEL });
/** What the three-card digest advertises, as a reader of the Jobs tab sees it: the oracle for "the new source's adverts reached the Sheet". */
export const THE_THREE_CARD_JOBS = Object.freeze(THREE_CARD_ADVERTS.map(({ job, company }) => `${job} at ${company}`));

// ---------------------------------------------------------------- the wording the scenarios pin (DISTILL R3 PINNED DECISIONS)

/** DR-0028 rule 4: what a source's own fetch reports once it is done. */
export const fetchedLineFor = (source, days) => `harvest update: ${source} fetched ${days} day(s)`;
/** DR-0028 rule 4: what a source that committed no day reports. */
export const nothingNewLineFor = (source) => `harvest update: ${source} nothing new from Gmail`;
/** DR-0028 rule 7: what a preview says about one source. */
export const dryRunLineFor = (source, from, to, uncovered) => `harvest update --dry-run: ${source} would fetch ${from}..${to}, ${uncovered} uncovered day(s)`;
export const DRY_RUN_LINE_FOR_A_SOURCE = /^harvest update --dry-run: (\S+) would fetch (\S+)\.\.(\S+), (\d+) uncovered day\(s\)$/;
/** DR-0028 rule 6: the stage word of a per-source stage carries the source. */
export const stageFailedForSource = (stage, source) => `update.stage-failed: ${stage} ${source} stopped at`;
/** DR-0028 rule 3: the remedy one unseeded source is given, both ends included. */
export const noBaselineDetailFor = (source) => `${source} has no fetched days to start from; run harvest fetch --source ${source} --from <day> --to <day> first`;
/** DR-0028 rule 3: the command form several unseeded sources are given, once. */
export const NO_BASELINE_FOR_EACH = 'run harvest fetch --source <id> --from <day> --to <day> first for each of them';
/** DR-0028 rule 8: the remedy `install` and `status` give for a source with no baseline. */
export const baselineRemedyFor = (source) => `run harvest fetch --source ${source} --from <day> --to <day>`;
/** DR-0028 rule 8: what `status` says about a ledger it cannot read. */
export const LEDGER_UNREADABLE = 'ledger.unreadable';

// ---------------------------------------------------------------- the week

const LEDGER = '.cache/coverage.json';
export const ledgerPathOf = (week) => join(week.workspace, LEDGER);
export const cacheRootOf = (week) => join(week.workspace, '.cache/messages');
const inside = (day, { from, to }) => day >= from && day <= to;
const dayOfRecord = (record) => record.date.slice(0, 10);

/** A Welcome to the Jungle digest the mailbox holds but no run reaches: its day is older than any covered day, so the probe has mail and no fetch wants it. */
export const AN_OLD_DIGEST_IN_THE_MAILBOX = Object.freeze(aDigest(WelcomeAlert.NO_SALARY, { on: '2026-09-01' }));

/**
 * An operator's cache, ledger, mailbox and Sheet with both registered sources in them.
 * @param {object} options
 * @param {string} options.workspace the scratch checkout the command runs in
 * @param {object[]} [options.cachedAlerts] LinkedIn alerts already in the cache
 * @param {object[]} [options.waitingAlerts] LinkedIn alerts sitting in the mailbox, not yet fetched
 * @param {object[]} [options.cachedDigests] Welcome to the Jungle digest records already in the cache
 * @param {object[]} [options.waitingDigests] Welcome to the Jungle digest records sitting in the mailbox
 * @param {{ source?: string, from: string, to: string }[] | null} [options.covered] the ledger's intervals; null leaves no ledger file at all
 * @param {'holds-the-cache' | 'headers-only'} [options.sheet] what the Sheet holds before the run
 * @param {object} [options.home] the credential home the run starts with
 */
export function anEverySourceWeek({
  workspace,
  cachedAlerts = [],
  waitingAlerts = [],
  cachedDigests = [],
  waitingDigests = [],
  covered = null,
  sheet = 'holds-the-cache',
  home = aSheetsCredentialHome(),
}) {
  const alerts = messagesOf([...cachedAlerts, ...waitingAlerts]);
  const cachedLinkedIn = alerts.slice(0, cachedAlerts.length);
  const waitingLinkedIn = alerts.slice(cachedAlerts.length);
  [...cachedLinkedIn, ...cachedDigests].forEach((record) => cacheAlert(workspace, record));

  const cachedDaysOf = (source) =>
    (source === Source.LINKEDIN ? cachedLinkedIn : cachedDigests).map(dayOfRecord);
  if (covered !== null) {
    writeJson(
      ledgerPathOf({ workspace }),
      covered.map(({ source = Source.LINKEDIN, from, to }) => anInterval({ source, from, to, messageCount: cachedDaysOf(source).filter((day) => inside(day, { from, to })).length })),
    );
  }

  const gmail = createGmailFake({
    messages: [...waitingLinkedIn.map((record) => aGmailResource({ record })), ...waitingDigests.map((record) => anHtmlOnlyGmailResource({ record }))],
  });
  const sheets = sheet === 'holds-the-cache' ? aSheetHoldingTheCache(workspace) : anEmptySheet();
  return {
    workspace,
    home,
    gmail,
    sheets,
    front: createGoogleFront({ gmail, sheets }),
    cachedIds: [...cachedLinkedIn, ...cachedDigests].map((record) => record.id).sort(),
    waitingIds: [...waitingLinkedIn, ...waitingDigests].map((record) => record.id).sort(),
    waitingAlertIds: waitingLinkedIn.map((record) => record.id),
    waitingDigestIds: waitingDigests.map((record) => record.id),
    waitingAlertKeys: waitingAlerts.flatMap((alert) => alert.adverts.map((advert) => dedupKeyOf(advert.id))),
  };
}

// ---------------------------------------------------------------- observing

/** The coverage the ledger holds for one source, as `from..to` strings. */
export const coveredDaysOf = (week, source) =>
  committedCoverage(ledgerPathOf(week))
    .filter((interval) => interval.source === source)
    .map(({ from, to }) => `${from}..${to}`);

/** The whole ledger entries of one source, completedAt included: the surface a "this source did not move" assertion reads. */
export const ledgerEntriesOf = (week, source) => committedCoverage(ledgerPathOf(week)).filter((interval) => interval.source === source);

/** The jobs the Sheet holds for one source, as `<job> at <company>`: what a reader of the Jobs tab sees that source deliver. */
export const jobsInTheSheetFrom = (week, source) =>
  tabRows(week.sheets.snapshot(), 'Jobs')
    .rows.filter((row) => row.Source === LABEL_OF[source])
    .map((row) => `${row.Job} at ${row.Company}`);

/** Port-exposed observables of the week after a run: the cache, each source's coverage, the Sheet, and what each service saw. */
export const observeEverySourceWeek = (week) => ({
  'cache.messageIds': cachedMessageIds(cacheRootOf(week)),
  'ledger.linkedin': coveredDaysOf(week, Source.LINKEDIN),
  'ledger.wttj': coveredDaysOf(week, Source.WELCOME),
  'sheet.jobKeys': keysOf(week.sheets.snapshot(), 'Jobs', KEY_COLUMN),
  'sheet.writeRequests': week.sheets.writeRequests().length,
  'gmail.requestCount': week.gmail.requests.length,
  'sheets.requestCount': week.sheets.requests.length,
});
export const EVERY_SOURCE_UNIVERSE = Object.freeze([
  'cache.messageIds',
  'ledger.linkedin',
  'ledger.wttj',
  'sheet.jobKeys',
  'sheet.writeRequests',
  'gmail.requestCount',
  'sheets.requestCount',
]);

/** The same plus every file under `.cache/` as digests: for a run that must leave the workspace byte-identical. */
export const observeEverySourceWeekFiles = (week) => ({ ...observeEverySourceWeek(week), 'workspace.files': fileDigests(join(week.workspace, '.cache')) });
export const EVERY_SOURCE_FILES_UNIVERSE = Object.freeze([...EVERY_SOURCE_UNIVERSE, 'workspace.files']);

const asksAbout = (request, source) => String(request.query.q ?? '').includes(`from:${SENDER_OF[source]}`);
const senderOf = (query) => (String(query ?? '').includes(SENDER_OF[Source.WELCOME]) ? Source.WELCOME : Source.LINKEDIN);

/** Gmail refuses one source's listings only, while `failing.on` is true; the other source's mail is served as usual. */
export function gmailListingFailsForSource(week, source, respond) {
  const failing = { on: true };
  week.gmail.override('list', respond, { when: (request) => failing.on && asksAbout(request, source) });
  return failing;
}

/** Whether Gmail was asked anything at all about one source's mail. */
export const gmailWasAskedAbout = (week, source) => week.gmail.requestsTo('list').some((request) => asksAbout(request, source));

/** Every dated listing Gmail was asked for, in the order asked, as `{ source, day }` (the undated sender probe is not a day). */
export const datedListingsOf = (week) =>
  week.gmail
    .requestsTo('list')
    .filter((request) => /after:\d+/.test(request.query.q ?? ''))
    .map((request) => ({ source: senderOf(request.query.q), day: isoDay(Number(request.query.q.match(/after:(\d+)/)[1]) / 86_400) }));

/** The UTC days Gmail was asked for on behalf of one source, in order. */
export const daysAskedForBySource = (week, source) => datedListingsOf(week).filter((listing) => listing.source === source).map(({ day }) => day);

/** The sources Gmail was asked about, each named once, in the order the run reached them. */
export const sourceOrderOf = (week) => [...new Set(datedListingsOf(week).map(({ source }) => source))];
