import { describe, expect, it } from 'vitest';
import { JOBS_COLUMNS } from '../../../src/core/harvest.mjs';

describe('a new tracker header puts the rating and category beside the job title', () => {
  it('lists Role Family, Fit Score and Fit Reason directly after Job, in that order', () => {
    const jobAt = JOBS_COLUMNS.indexOf('Job');

    expect(JOBS_COLUMNS.slice(jobAt, jobAt + 4)).toEqual(['Job', 'Role Family', 'Fit Score', 'Fit Reason']);
  });
});
