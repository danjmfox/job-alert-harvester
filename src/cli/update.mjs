// Orchestration of `harvest update` (DR-0016, DR-0028): plan every registered source, fetch each in registry order,
// decide, build once, summarise. Stages and clock arrive as arguments.
import { LockRefusal } from '../adapters/run-lock.mjs';
import {
  Next,
  UpdateRefusal,
  decideAfterFetch,
  dryRunLine,
  newsAboutFetch,
  planEverySource,
  planFailedLine,
  previewEverySource,
  summariseUpdate,
} from '../core/update-plan.mjs';

const ALREADY_RUNNING_GUIDANCE = 'another update holds .cache/update.lock; wait for it to finish';
const LOCK_STAGE = 'lock';

const refuse = (code, guidance) => {
  throw Object.assign(new Error(guidance === undefined ? code : `${code}: ${guidance}`), { code });
};

const withoutLeadingCode = (message, code) => (code && message.startsWith(`${code}: `) ? message.slice(code.length + 2) : message);

const failureOf = (error) => ({ ok: false, code: error?.code ?? null, detail: withoutLeadingCode(String(error?.message ?? error), error?.code) });

const attempt = async (stage, argument) => {
  try {
    return { ok: true, ...(await stage(argument)) };
  } catch (error) {
    return failureOf(error);
  }
};

const orRefuse = (plan) => (plan.refusal === undefined ? plan : refuse(plan.refusal, plan.detail));

const takeLock = (lock) => {
  try {
    lock.probe();
    return lock.acquire();
  } catch (error) {
    if (error?.code === LockRefusal.HELD) refuse(UpdateRefusal.ALREADY_RUNNING, ALREADY_RUNNING_GUIDANCE);
    throw Object.assign(new Error(`${UpdateRefusal.STAGE_FAILED}: ${LOCK_STAGE} stopped at ${error?.code ?? 'unknown'}`), { code: UpdateRefusal.STAGE_FAILED });
  }
};

const raiseStderr = (lines) => {
  throw Object.assign(new Error(lines.join('\n')), { code: UpdateRefusal.STAGE_FAILED });
};

// The ledger is read before any fetch, so a ledger that cannot be read is the plan's failure (DR-0028 rule 1).
const planned = async ({ readLedger, options, sources, now, planner }) => {
  const ledger = await attempt(() => ({ intervals: readLedger() }));
  if (!ledger.ok) raiseStderr([planFailedLine(ledger)]);
  return orRefuse(planner(ledger.intervals, sources, now(), options.from)).plans;
};

/** Each source in turn, stopping at the first failure: later sources are not fetched (DR-0028 rule 6). */
const fetchEachInTurn = async (plans, fetchStage, print) => {
  const outcomes = [];
  for (const { source, from, to } of plans) {
    const outcome = { source, ...(await attempt(fetchStage, { source, from, to })) };
    outcomes.push(outcome);
    newsAboutFetch(outcome).forEach(print);
    if (!outcome.ok) break;
  }
  return outcomes;
};

/** The one fetch outcome the summary speaks of: the first failure, or every source's committed days summed (DR-0028 rule 5). */
const theFetchAsAWhole = (outcomes) =>
  outcomes.find(({ ok }) => !ok) ?? { ok: true, windowsCommitted: outcomes.reduce((total, { windowsCommitted }) => total + windowsCommitted, 0) };

/**
 * @param {{ options: { from?: string }, sources: string[], now: () => string, readLedger: () => object[],
 *           lock: { probe: () => void, acquire: () => () => void },
 *           fetchStage: (range: { source: string, from: string, to: string }) => Promise<{ windowsCommitted: number }>,
 *           buildStage: (options: { flags: Set<string> }) => Promise<unknown>, print: (line: string) => void }} capabilities
 * @returns {Promise<{ windowsCommitted: number }>} a failed stage is thrown as the `update.stage-failed` line
 */
export async function runUpdate({ options, sources, now, readLedger, lock, fetchStage, buildStage, print }) {
  const release = takeLock(lock);
  try {
    const plans = await planned({ readLedger, options, sources, now, planner: planEverySource });
    const fetch = theFetchAsAWhole(await fetchEachInTurn(plans, fetchStage, print));
    const build = decideAfterFetch(fetch) === Next.BUILD ? await attempt(buildStage, { flags: new Set() }) : null;
    const { stdout, stderr, status } = summariseUpdate({ fetch, build });
    stdout.forEach(print);
    if (status !== 0) raiseStderr(stderr);
    return { windowsCommitted: fetch.windowsCommitted };
  } finally {
    release();
  }
}

/**
 * The preview of `harvest update --dry-run`: it is handed no fetch capability, so it cannot fetch.
 * @param {{ options: { from?: string }, sources: string[], now: () => string, readLedger: () => object[],
 *           buildStage: (options: { flags: Set<string> }) => Promise<unknown>, print: (line: string) => void }} capabilities
 */
export async function runUpdatePreview({ options, sources, now, readLedger, buildStage, print }) {
  const plans = await planned({ readLedger, options, sources, now, planner: previewEverySource });
  plans.map(dryRunLine).forEach(print);
  await buildStage({ flags: new Set(['dry-run']) });
}
