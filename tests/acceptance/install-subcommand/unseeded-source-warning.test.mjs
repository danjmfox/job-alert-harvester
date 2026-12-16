// @contract-shape:bounded-change
// US-04 AC-6: a ledger that covers linkedin alone leaves the new source with no baseline, so the 05:30 update would refuse
// every morning. `harvest status` and `harvest install` both warn and name the source that has none; install still writes
// both files, because the operator fixes the baseline with a fetch, not by reinstalling. Subprocess layer: example-only
// (Mandate 11); the launchctl and osascript shims stand in for the host's.
import { describe, expect, it } from 'vitest';
import {
  anInstallation,
  hasBeenInstalled,
  operatorRunsInstall,
  operatorRunsStatus,
  useWorkspaceCleanup,
  warningsIn,
} from './support/install-domain-types.mjs';

useWorkspaceCleanup();

const SLOW = 30_000;
const UNSEEDED_SOURCE = 'wttj';
const NO_BASELINE = 'update.no-baseline';
const namesTheUnseededSource = (stderr) => warningsIn(stderr).filter((line) => line.includes(NO_BASELINE) && line.includes(UNSEEDED_SOURCE));

describe('an unseeded source is flagged before the first morning', () => {
  it.skip('@error a ledger covering linkedin alone: status warns that the daily update would refuse, naming the source with no baseline', async () => {
    // Given a machine whose coverage ledger covers linkedin and nothing else
    const site = anInstallation({ ledger: 'linkedin-only' });
    // When the operator asks harvest status
    const result = await operatorRunsStatus(site);
    // Then it reports as usual and warns on stderr that the update would refuse, naming the unseeded source
    expect(result.status, result.stderr).toBe(0);
    expect(namesTheUnseededSource(result.stderr).length).toBeGreaterThan(0);
  }, SLOW);

  it.skip('@error a ledger covering linkedin alone: install warns naming the source with no baseline, and still writes both files', async () => {
    // Given a machine whose coverage ledger covers linkedin and nothing else
    const site = anInstallation({ ledger: 'linkedin-only' });
    // When the operator runs install
    const result = await operatorRunsInstall(site);
    // Then it succeeds with a warning that names the refusal and the source that would meet it each morning
    expect(result.status, result.stderr).toBe(0);
    expect(namesTheUnseededSource(result.stderr).length).toBeGreaterThan(0);
    // And both generated files were written
    expect(hasBeenInstalled(site)).toBe(true);
  }, SLOW);
});
