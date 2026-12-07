// @contract-shape:bounded-change
// welcome-to-the-jungle-source, slice 05 (US-05, DDD-14, OQ-03) on real mail: a card that states a salary writes it
// with a label, a colon and a space before the figure (`Salary: £100-150K`), so every real sterling salary is read as
// blank today. The reader must fill the annual columns from the labelled sterling form as well as from the bare
// `£NNNK` and `£NNN-NNNK` forms the committed fixtures use, and must still leave them blank for every other pay line.
// Layers: the pure build model `harvest()` for the figures and the guards, and one run of the real
// `harvest --in <folder> --out <file>` rebuild for the Jobs row (example-only, Mandate 11).
// Synthetic mail only: every digest is invented text built by support/wttj-salary-label.mjs inside the envelope of an
// invented record of fixtures/wttj/, the one host is example.invalid, and no figure, wording or address of a real
// message appears here.
// Wording and behaviour pinned here, the brief leaving each open (all four are flagged in the DISTILL note):
//   - the label is read case-sensitively: `salary: £80-90K` states no salary we read;
//   - only the exact label `Salary: ` is read: `Pay: £80-90K` states no salary we read;
//   - a label with no figure (`Salary: competitive`) and any other first line state no salary we read, as today;
//   - a labelled non-sterling figure (`Salary: $120-150K`, `Salary: €70-90K`) stays blank, as the bare form does.
import { afterEach, describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { harvest } from '../../../src/core/harvest.mjs';
import { holds } from '../gmail-api-source/support/property.mjs';
import { WELCOME_LABEL, aFolderHolding, cleanUpFolders, rebuild } from './support/wttj-fixtures.mjs';
import { aSecondLayoutDigest } from './support/wttj-second-layout.mjs';
import { PAY_ADVERT, aCardStating, labelled } from './support/wttj-salary-label.mjs';

afterEach(cleanUpFolders);

const SLOW = 30_000;

const MIN_ANNUAL = 'Min Salary (annual)';
const MAX_ANNUAL = 'Max Salary (annual)';
const PAY_CELLS = [MIN_ANNUAL, MAX_ANNUAL, 'Min Salary (hourly)', 'Day Rate'];
const payOf = (row) => Object.fromEntries(PAY_CELLS.map((column) => [column, row[column]]));
const NO_PAY = Object.freeze({ [MIN_ANNUAL]: null, [MAX_ANNUAL]: null, 'Min Salary (hourly)': null, 'Day Rate': null });
const annual = (min, max) => ({ ...NO_PAY, [MIN_ANNUAL]: min, [MAX_ANNUAL]: max });

/** The one Jobs row a digest gives through the pure build model; a digest that gives no row, or two, fails here. */
function onlyRowOf(record) {
  const model = harvest([record]);
  expect(model.unparsed, 'the invented digest reads cleanly (WHAT), so a refusal here is a broken support module and not a result about salary (WHY); check support/wttj-salary-label.mjs against the card layout (HOW)').toEqual([]);
  expect(model.jobs.rows).toHaveLength(1);
  return model.jobs.rows[0];
}

const identityOf = ({ Job, Company, 'Dedup Key': key, Location }) => ({ Job, Company, key, Location });

describe('@driving_port a labelled sterling salary fills the annual columns (US-05, AC-1)', () => {
  it.skip('@real-io shows 100000 and 150000 in the Jobs row of a card stating Salary: £100-150K', () => {
    // Given a cached alert whose one card states Salary: £100-150K above its location
    const folder = aFolderHolding({ records: [aCardStating(labelled('£100-150K'))] });

    // When Dan builds a workbook from the folder holding it
    const built = rebuild(folder);

    // Then one row carries the advert, the annual cells read 100000 and 150000, and no pay text lands in another cell
    expect(built.status, built.stderr).toBe(0);
    expect(built.tabs.Jobs).toHaveLength(1);
    const [row] = built.tabs.Jobs;
    expect(row).toMatchObject({ Company: PAY_ADVERT.company, Job: PAY_ADVERT.job, Location: PAY_ADVERT.location, Source: WELCOME_LABEL });
    expect(payOf(row)).toEqual(annual(100_000, 150_000));
    expect(Object.values(row).filter((cell) => typeof cell === 'string' && (cell.includes('Salary') || cell.includes('£')))).toEqual([]);
  }, SLOW);

  it.skip('reads a labelled single figure, Salary: £118K, as 118000 in both annual cells', () => {
    // Given a card stating Salary: £118K
    // When the build model is derived from it
    const row = onlyRowOf(aCardStating(labelled('£118K')));

    // Then both annual cells read 118000 and nothing else about pay is filled in
    expect(payOf(row)).toEqual(annual(118_000, 118_000));
  });

  it.skip.each([
    { figure: '£55-80K', min: 55_000, max: 80_000 },
    { figure: '£100-150K', min: 100_000, max: 150_000 },
    { figure: '£90-110K', min: 90_000, max: 110_000 },
  ])('reads a labelled range of any digit counts, Salary: $figure, as $min and $max', ({ figure, min, max }) => {
    // Given a card stating a labelled range written with two or three digits either side
    // When the build model is derived from it
    const row = onlyRowOf(aCardStating(labelled(figure)));

    // Then the annual cells read its two ends
    expect(payOf(row)).toEqual(annual(min, max));
  });

  it.skip('@property any labelled sterling range of whole thousands fills the annual cells with its ends', () => {
    const thousands = fc.integer({ min: 1, max: 999 });
    const orderedPair = fc.tuple(thousands, thousands).map(([a, b]) => (a <= b ? [a, b] : [b, a]));

    holds(
      fc.property(orderedPair, ([low, high]) => {
        // Given a card stating any labelled sterling range
        // When the build model is derived from it
        const row = onlyRowOf(aCardStating(labelled(`£${low}-${high}K`)));

        // Then the annual cells read its two ends and the location is still read
        expect(payOf(row)).toEqual(annual(low * 1000, high * 1000));
        expect(row.Location).toBe(PAY_ADVERT.location);
      }),
    );
  });
});

describe('@driving_port the bare sterling form keeps being read exactly as it is today (guard)', () => {
  it.each([
    { figure: '£90-110K', min: 90_000, max: 110_000 },
    { figure: '£118K', min: 118_000, max: 118_000 },
  ])('still reads an unlabelled $figure as $min and $max', ({ figure, min, max }) => {
    // Given a card stating a bare sterling figure, the form the committed fixtures use
    // When the build model is derived from it
    const row = onlyRowOf(aCardStating(figure));

    // Then the annual cells read it, as they do today
    expect(payOf(row)).toEqual(annual(min, max));
  });
});

describe('@driving_port a labelled figure in another currency stays blank (US-05, AC-2, guard)', () => {
  it.each([
    { currency: 'dollar', figure: '$120-150K' },
    { currency: 'euro', figure: '€70-90K' },
  ])('@error leaves every pay cell blank for a labelled $currency figure, and keeps the row', ({ figure }) => {
    // Given a card whose labelled pay line states a dollar or a euro figure, which the reader does not read
    // When the build model is derived from it
    const row = onlyRowOf(aCardStating(labelled(figure)));

    // Then the row exists with its advert and every pay cell is blank
    expect(payOf(row)).toEqual(NO_PAY);
    expect(row).toMatchObject({ Company: PAY_ADVERT.company, Job: PAY_ADVERT.job, Location: PAY_ADVERT.location });
  });
});

describe('@driving_port every other first line states no salary we read (US-05, AC-2, pinned by DISTILL)', () => {
  it.each([
    { name: 'another label before a pound figure', payLine: 'Pay: £80-90K' },
    { name: 'the label in another case before a pound figure', payLine: 'salary: £80-90K' },
    { name: 'the label with no figure after it', payLine: 'Salary: competitive' },
    { name: 'a line of text that states no figure at all', payLine: 'Hiring now across our coastal teams' },
  ])('@error leaves every pay cell blank for $name, keeping the row and its location', ({ payLine }) => {
    // Given a card whose emphasis holds two lines, the first of which is not a labelled sterling figure
    // When the build model is derived from it
    const row = onlyRowOf(aCardStating(payLine));

    // Then every pay cell is blank, the row exists, and the location is still the last line
    expect(payOf(row)).toEqual(NO_PAY);
    expect(row.Location).toBe(PAY_ADVERT.location);
  });
});

describe('@driving_port the pay line is never the location and changes nothing else about the row (US-05, AC-3, AC-4)', () => {
  it.skip('keeps Bristol, United Kingdom as the location, the same job, company and key as a card stating no salary, and puts no pay text in another cell', () => {
    // Given the same advert in a card stating Salary: £80-95K and in a card stating no salary at all
    const stated = onlyRowOf(aCardStating(labelled('£80-95K')));
    const silent = onlyRowOf(aCardStating(null));

    // When the two rows are compared
    // Then the stated card fills the annual cells, both rows carry the same job, company, location and key, and no cell holds the pay line
    expect(payOf(stated)).toEqual(annual(80_000, 95_000));
    expect(payOf(silent)).toEqual(NO_PAY);
    expect(identityOf(stated)).toEqual(identityOf(silent));
    expect(stated.Location).toBe(PAY_ADVERT.location);
    expect(Object.values(stated).filter((cell) => typeof cell === 'string' && (cell.includes('Salary') || cell.includes('£')))).toEqual([]);
  });

  it('still reads no salary from a card of the four-paragraph layout, whose location is its only detail line (guard)', () => {
    // Given a followed company's alert, whose card has four paragraphs and states no salary
    // When the build model is derived from it
    const row = onlyRowOf(aSecondLayoutDigest());

    // Then every pay cell is blank, as the second layout states no salary at all
    expect(payOf(row)).toEqual(NO_PAY);
  });
});
