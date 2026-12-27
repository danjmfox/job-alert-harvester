// PURE. The planning and summarising halves of `harvest update` (DR-0016, DR-0028): the range every registered source
// is to fetch, what follows the fetch, and the closing lines and exit status of an outcome.
import { clampToSettledDays, mergeIntervals, subtractCoverage } from './coverage.mjs';

/** The refusal codes `update` names (DR-0016 decision 2, Q-f and Q-g). */
export const UpdateRefusal = Object.freeze({
  NO_BASELINE: 'update.no-baseline',
  STAGE_FAILED: 'update.stage-failed',
  ALREADY_RUNNING: 'update.already-running',
});

/** What happens after the fetch stage (DR-0016 decisions 4 and 5). */
export const Next = Object.freeze({
  BUILD: 'build',
  STOP: 'stop',
});

const utcDayOf = (nowIso) => new Date(nowIso).toISOString().slice(0, 10);

const laterOf = (day, otherDay) => (day > otherDay ? day : otherDay);

const earliestCoveredDay = (ledgerIntervals, source) => mergeIntervals(ledgerIntervals.filter((interval) => interval.source === source))[0]?.from;

const STAGE = Object.freeze({ PLAN: 'plan', FETCH: 'fetch', BUILD: 'build' });
const nothingNewLine = (source) => `harvest update: ${source} nothing new from Gmail`;
const fetchedLine = (source, days) => `harvest update: ${source} fetched ${days} day(s)`;
const KEEPS_THE_FETCH = '; the fetch is kept, run update again';
const summaryLine = (days) => `harvest update: complete, fetched ${days} day(s), built the Sheet`;

const failureOf = ({ fetch, build }) => {
  if (!fetch.ok) return { stage: STAGE.FETCH, ...fetch };
  if (build !== null && !build.ok) return { stage: STAGE.BUILD, ...build };
  return null;
};

const stoppedAt = (code) => (code === null ? ' stopped' : ` stopped at ${code}`);

const withDetail = (detail) => (detail === '' ? '' : `: ${detail}`);

/** A per-source stage carries the source it was working on (DR-0028 rule 6); `lock`, `plan` and `build` keep their single word. */
const stageWord = ({ stage, source }) => (source === undefined ? stage : `${stage} ${source}`);

const stageFailedLine = ({ stage, source, code, detail }) =>
  `${UpdateRefusal.STAGE_FAILED}: ${stageWord({ stage, source })}${stoppedAt(code)}${withDetail(detail)}${stage === STAGE.BUILD ? KEEPS_THE_FETCH : ''}`;

/** The `update.stage-failed` line for a preview that could not read the ledger: the preview never fetches, so the stage is `plan`. */
export const planFailedLine = ({ code, detail }) => stageFailedLine({ stage: STAGE.PLAN, code, detail });

const succeeded = (fetch) => ({ stdout: [summaryLine(fetch.windowsCommitted)], stderr: [], status: 0 });

const failed = (failure) => ({ stdout: [], stderr: [stageFailedLine(failure)], status: 1 });

/**
 * @param {{ source: string, from: string, to: string, completedAt: string, messageCount: number }[]} ledgerIntervals every interval the ledger holds
 * @param {string} source the source id whose coverage counts (intervals of other sources are ignored)
 * @param {string} nowIso the clock's instant, ISO 8601 UTC
 * @param {string | undefined} fromOverride `--from`, a calendar day, already validated
 * @returns {{ from: string, to: string } | { refusal: 'update.no-baseline' }} `to` is the UTC day of `nowIso` (never before `from`); the fetch stage clamps it to settled days
 */
export function planUpdateRange(ledgerIntervals, source, nowIso, fromOverride) {
  const start = fromOverride ?? earliestCoveredDay(ledgerIntervals, source);
  if (start === undefined) return { refusal: UpdateRefusal.NO_BASELINE };
  return { from: start, to: laterOf(utcDayOf(nowIso), start) };
}

/** DR-0028 rules 3 and 8: the fetch that seeds a source, both ends included, because `fetch` requires them. */
export const seedCommandFor = (source) => `run harvest fetch --source ${source} --from <day> --to <day>`;

const NO_FETCHED_DAYS = 'has no fetched days to start from';

const namedInOrder = (sources) => (sources.length === 1 ? sources[0] : `${sources.slice(0, -1).join(', ')} and ${sources.at(-1)}`);

/** DR-0028 rule 3: one source is given its own seeding command; several are named together and given the command form once. */
const noBaselineDetail = (sources) =>
  sources.length === 1
    ? `${sources[0]} ${NO_FETCHED_DAYS}; ${seedCommandFor(sources[0])} first`
    : `${namedInOrder(sources)} have no fetched days to start from; run harvest fetch --source <id> --from <day> --to <day> first for each of them`;

const forEverySource = (planner) => (ledgerIntervals, sources, nowIso, fromOverride) => {
  const planned = sources.map((source) => ({ source, ...planner(ledgerIntervals, source, nowIso, fromOverride) }));
  const unseeded = planned.filter(({ refusal }) => refusal !== undefined).map(({ source }) => source);
  return unseeded.length === 0 ? { plans: planned } : { refusal: UpdateRefusal.NO_BASELINE, detail: noBaselineDetail(unseeded) };
};

/**
 * Every registered source's range from one read of the ledger, so that no source is fetched before all of them are planned (DR-0028 rule 1).
 * @param {{ source: string, from: string, to: string }[]} ledgerIntervals every interval the ledger holds
 * @param {string[]} sources the source ids to plan, in the order the registry declares them
 * @param {string} nowIso the clock's instant, ISO 8601 UTC
 * @param {string | undefined} fromOverride `--from`, which overrides the start day of every source
 * @returns {{ plans: { source: string, from: string, to: string }[] } | { refusal: 'update.no-baseline', detail: string }} the refusal names every unseeded source at once
 */
export const planEverySource = forEverySource(planUpdateRange);

/**
 * The same for a preview, each source's uncovered days counted from its own coverage (DR-0028 rule 7).
 * @returns {{ plans: { source: string, from: string, to: string, uncoveredDays: number }[] } | { refusal: 'update.no-baseline', detail: string }}
 */
export const previewEverySource = forEverySource(previewUpdateRange);

/**
 * @param {{ ok: true, windowsCommitted: number } | { ok: false, code: string | null, detail: string, windowsCommitted?: number }} fetchResult
 * @returns {'build' | 'stop'} BUILD for every successful fetch, even one that committed no window; STOP for every failure
 */
export function decideAfterFetch(fetchResult) {
  return fetchResult.ok ? Next.BUILD : Next.STOP;
}

/**
 * @param {FetchResult & { source: string }} fetchResult one source's fetch, named
 * @returns {string[]} the stdout line that source owes once its fetch is done, before the build's own output (DR-0028 rule 4): the days it committed, or that it had nothing new; a failed fetch committed an unknown number and says nothing
 */
export function newsAboutFetch(fetchResult) {
  if (!fetchResult.ok) return [];
  return [fetchResult.windowsCommitted === 0 ? nothingNewLine(fetchResult.source) : fetchedLine(fetchResult.source, fetchResult.windowsCommitted)];
}

/**
 * @param {{ fetch: FetchResult, build: { ok: true } | { ok: false, code: string | null, detail: string } | null }} outcome `build` is null when the fetch failed
 * @returns {{ stdout: string[], stderr: string[], status: 0 | 1 }} status 0 only when both stages succeeded; a failure's last stderr line is its `update.stage-failed` line
 * @typedef {{ ok: true, windowsCommitted: number } | { ok: false, code: string | null, detail: string, windowsCommitted?: number }} FetchResult
 */
export function summariseUpdate(outcome) {
  const failure = failureOf(outcome);
  return failure === null ? succeeded(outcome.fetch) : failed(failure);
}

const daysIn = ({ from, to }) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1;

const uncoveredDaysWithin = (range, ledgerIntervals, source) =>
  subtractCoverage(range, ledgerIntervals.filter((interval) => interval.source === source)).reduce((total, gap) => total + daysIn(gap), 0);

/**
 * @param {{ source: string, from: string, to: string, completedAt: string, messageCount: number }[]} ledgerIntervals every interval the ledger holds
 * @param {string} source the source id whose coverage counts
 * @param {string} nowIso the clock's instant, ISO 8601 UTC
 * @param {string | undefined} fromOverride `--from`, a calendar day, already validated
 * @returns {{ from: string, to: string, uncoveredDays: number } | { refusal: 'update.no-baseline' }} `to` clamped to settled days; zero uncovered days when nothing has settled since `from`
 */
export function previewUpdateRange(ledgerIntervals, source, nowIso, fromOverride) {
  const plan = planUpdateRange(ledgerIntervals, source, nowIso, fromOverride);
  if (plan.refusal !== undefined) return plan;
  const settled = clampToSettledDays(plan, nowIso);
  return settled === null ? { ...plan, uncoveredDays: 0 } : { ...settled, uncoveredDays: uncoveredDaysWithin(settled, ledgerIntervals, source) };
}

/** The stdout line a `harvest update --dry-run` gives for one source (DR-0028 rule 7). */
export const dryRunLine = ({ source, from, to, uncoveredDays }) => `harvest update --dry-run: ${source} would fetch ${from}..${to}, ${uncoveredDays} uncovered day(s)`;
