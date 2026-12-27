// @contract-shape:bounded-change
// US-04 AC-6 and DR-0028 rule 8: a ledger that covers LinkedIn alone leaves the new source with no baseline, so the 05:30
// update would refuse every morning before fetching anything. `harvest status` gains the ledger read it does not have
// today and warns per source on stderr, naming the source and the fetch that seeds it, both ends included; `install`
// warns the same way and still writes both files, because the operator fixes a baseline with a fetch, not by
// reinstalling. A ledger `status` cannot read is reported as what it is, with restoring the ledger as the remedy.
// Subprocess layer: example-only (Mandate 11); the launchctl and osascript shims stand in for the host's.
import { describe, expect, it } from 'vitest';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { anInterval } from '../job-alert-harvester/support/domain-types.mjs';
import {
  anInstallation,
  hasBeenInstalled,
  linesOf,
  operatorRunsInstall,
  operatorRunsStatus,
  statusFieldOf,
  useWorkspaceCleanup,
  warningsIn,
  writeJson,
} from './support/install-domain-types.mjs';

useWorkspaceCleanup();

const SLOW = 30_000;
const NO_BASELINE = 'update.no-baseline';
const LEDGER_UNREADABLE = 'ledger.unreadable';
const LINKEDIN = 'linkedin';
const WELCOME = 'wttj';
/** DR-0028 rule 8: the remedy a source with no baseline is given, both ends of the fetch included. */
const remedyFor = (source) => `run harvest fetch --source ${source} --from <day> --to <day>`;
const baselineWarningsNaming = (stderr, source) => linesOf(stderr).filter((line) => line.includes(NO_BASELINE) && line.includes(source));
/** A ledger that covers the same days for every registered source: nothing is unseeded. */
const everySourceSeeded = (site) =>
  writeJson(site.ledgerPath, [
    anInterval({ source: LINKEDIN, from: '2026-09-07', to: '2026-09-09', messageCount: 3 }),
    anInterval({ source: WELCOME, from: '2026-09-07', to: '2026-09-09', messageCount: 3 }),
  ]);

describe('harvest status flags a source the daily update could not plan', () => {
  it('@error a ledger covering LinkedIn alone: status still reports and warns that the update would refuse, naming the unseeded source and the fetch that seeds it', async () => {
    // Given a machine whose coverage ledger covers LinkedIn and nothing else
    const site = anInstallation({ ledger: 'linkedin-only' });
    // When the operator asks harvest status
    const result = await operatorRunsStatus(site);
    // Then it reports as usual, exits 0, and warns on stderr about the source with no baseline, with both ends of the remedy
    expect(result.status, result.stderr).toBe(0);
    expect(statusFieldOf(result.stdout, 'installed')).not.toBeNull();
    expect(baselineWarningsNaming(result.stderr, WELCOME)).toHaveLength(1);
    expect(result.stderr).toContain(remedyFor(WELCOME));
    expect(baselineWarningsNaming(result.stderr, LINKEDIN)).toHaveLength(0);
  }, SLOW);

  it('@error a ledger that holds no interval at all: status warns once for each registered source, naming each', async () => {
    // Given a machine whose coverage ledger is empty
    const site = anInstallation({ ledger: 'empty' });
    // When the operator asks harvest status
    const result = await operatorRunsStatus(site);
    // Then both sources are named, each in its own warning, and the report is still printed
    expect(result.status, result.stderr).toBe(0);
    expect(baselineWarningsNaming(result.stderr, LINKEDIN)).toHaveLength(1);
    expect(baselineWarningsNaming(result.stderr, WELCOME)).toHaveLength(1);
  }, SLOW);

  it('a ledger that covers every registered source: status says nothing about a baseline', async () => {
    // Given a machine whose ledger covers both sources through the 9th
    const site = anInstallation();
    everySourceSeeded(site);
    // When the operator asks harvest status
    const result = await operatorRunsStatus(site);
    // Then the report is printed with no baseline warning at all
    expect(result.status, result.stderr).toBe(0);
    expect(linesOf(result.stderr).filter((line) => line.includes(NO_BASELINE))).toHaveLength(0);
  }, SLOW);

  it('@error a ledger status cannot read is reported as unreadable, with restoring it as the remedy, not as a source to seed', async () => {
    // Given the coverage ledger's place holds a directory, so it cannot be read
    const site = anInstallation();
    rmSync(site.ledgerPath);
    mkdirSync(site.ledgerPath);
    // When the operator asks harvest status
    const result = await operatorRunsStatus(site);
    // Then one stderr line names the ledger's own code and advises restoring it, no source is said to need seeding, and the report still exits 0
    expect(result.status, result.stderr).toBe(0);
    expect(linesOf(result.stderr).filter((line) => line.includes(LEDGER_UNREADABLE))).toHaveLength(1);
    expect(result.stderr).toMatch(/restor/i);
    expect(result.stderr).not.toContain(NO_BASELINE);
    expect(statusFieldOf(result.stdout, 'installed')).not.toBeNull();
  }, SLOW);

  it('@error a ledger holding text that is not a ledger is reported the same way', async () => {
    // Given the coverage ledger holds text that is not a ledger
    const site = anInstallation();
    writeFileSync(site.ledgerPath, 'this is not a ledger', 'utf8');
    // When the operator asks harvest status
    const result = await operatorRunsStatus(site);
    // Then the ledger's own code is named once and no source is said to need seeding
    expect(result.status, result.stderr).toBe(0);
    expect(linesOf(result.stderr).filter((line) => line.includes(LEDGER_UNREADABLE))).toHaveLength(1);
    expect(result.stderr).not.toContain(NO_BASELINE);
  }, SLOW);
});

describe('harvest install warns about each source the daily update could not plan', () => {
  it('@error a ledger covering LinkedIn alone: install warns naming the unseeded source, gives both ends of the fetch, and still writes both files', async () => {
    // Given a machine whose coverage ledger covers LinkedIn and nothing else
    const site = anInstallation({ ledger: 'linkedin-only' });
    // When the operator runs install
    const result = await operatorRunsInstall(site);
    // Then it succeeds with a warning that names the source which would meet the refusal each morning
    expect(result.status, result.stderr).toBe(0);
    expect(warningsIn(result.stderr).filter((line) => line.includes(NO_BASELINE) && line.includes(WELCOME))).toHaveLength(1);
    expect(result.stderr).toContain(remedyFor(WELCOME));
    // And both generated files were written
    expect(hasBeenInstalled(site)).toBe(true);
  }, SLOW);

  it('a ledger that covers every registered source: install warns about no baseline at all', async () => {
    // Given a machine whose ledger covers both sources through the 9th
    const site = anInstallation();
    everySourceSeeded(site);
    // When the operator runs install
    const result = await operatorRunsInstall(site);
    // Then it succeeds with no baseline warning, and both files were written
    expect(result.status, result.stderr).toBe(0);
    expect(warningsIn(result.stderr).filter((line) => line.includes(NO_BASELINE))).toHaveLength(0);
    expect(hasBeenInstalled(site)).toBe(true);
  }, SLOW);
});
