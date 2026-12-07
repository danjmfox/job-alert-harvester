// @contract-shape:bounded-change
// welcome-to-the-jungle-source, DR-0027 (the card reader recognises a second layout, for a followed company's new-job
// alert), refining DR-0021 (HTML in core is read by a small scanner, fields by fixed position). A followed company's
// alert carries one card of four paragraphs: the title and a line break, the company, the tagline with an empty
// emphasis, and the location emphasised. The reader refuses it today, which stops the fetch on that day (DR-0022 rule 2,
// coverage claims only cached days). Layers: pure (`harvest()`, the `wttj` descriptor's screen and extract), the real
// `harvest --in <folder>` rebuild for the Jobs row, and layer 3 (the real `fetch --source wttj` as a subprocess over the
// Gmail loopback fake; example-only, Mandate 11). Synthetic mail only: every digest is built by support/wttj-second-layout.mjs
// from invented text inside the envelope of an invented record of fixtures/wttj/, and every host is example.invalid. No
// markup, wording, link or address from a real message appears here or in that support module.
// Wording pinned here (DR-0027 rule 5 gives the first, rule 4 asks only that the reason name the card):
//   - a card whose paragraph count matches neither layout: `card N has M paragraphs, expected 3 or 4`;
//   - a four-paragraph card that is not of the second layout: `card N does not match the four-paragraph layout: <detail>`,
//     with `text in the third paragraph's emphasis`, `no line break after the first paragraph` and
//     `no emphasis in the fourth paragraph` as the three details. The screen keeps returning a reason prefixed
//     `wttj.unreadable: `. Both are flagged for the human in the DISTILL note of the feature delta.
import { afterEach, describe, expect, it } from 'vitest';
import { assertStateDelta, setTo, unchanged } from '../../common/state-delta.mjs';
import { harvest } from '../../../src/core/harvest.mjs';
import { wttj } from '../../../src/core/sources/wttj.mjs';
import { isUnreadableMessage } from '../../../src/core/sources/refusal.mjs';
import { WELCOME_LABEL, WelcomeAlert, aFolderHolding, cleanUpFolders, rebuild, welcomeAlertRecord } from './support/wttj-fixtures.mjs';
import { extraParagraph } from './support/wttj-mutations.mjs';
import {
  FETCH_UNIVERSE,
  Source,
  anHtmlOnlyGmailResource,
  anOperatorWith,
  cachedRecordOf,
  coveredAs,
  fetchedDayLine,
  observedFetch,
  operatorFetches,
} from './support/wttj-fetch.mjs';
import {
  ENVELOPE_ADVERT,
  FIRST_LAYOUT_CARDS,
  FOLLOWED_ADVERT,
  REFUSED_COUNT_SHAPES,
  REFUSED_FOUR_PARAGRAPH_SHAPES,
  REFUSED_SHAPES,
  aDigestWith,
  aFirstLayoutDigest,
  aMixedLayoutDigest,
  aSecondLayoutDigest,
  adviceInTheEmptyEmphasis,
  fourParagraphRefusal,
  locationNotEmphasised,
  salaryInTheEmptyEmphasis,
  titleAndCompanySwapped,
} from './support/wttj-second-layout.mjs';

afterEach(cleanUpFolders);

const SLOW = 30_000;

const PAY_CELLS = ['Min Salary (annual)', 'Max Salary (annual)', 'Min Salary (hourly)', 'Day Rate'];
const NO_PAY = Object.freeze(Object.fromEntries(PAY_CELLS.map((column) => [column, null])));
const payOf = (row) => Object.fromEntries(PAY_CELLS.map((column) => [column, row[column]]));
const advertisedBy = ({ company, title, location, advertLink, minSalary, maxSalary }) => ({ company, title, location, advertLink, minSalary, maxSalary });
/** An advert as the card a reader of either layout should give for it, salary included: no card here states one. */
const asCard = ({ company, job, location, advertLink }) => ({ company, title: job, location, advertLink, minSalary: null, maxSalary: null });

/** `read` over a message, or the refusal the source gives instead of reading it, so a test that expects cards fails on its own assertion. */
function orRefusal(read, record) {
  try {
    return read(wttj.extract(record));
  } catch (error) {
    if (!isUnreadableMessage(error)) throw error;
    return `refused: ${error.message}`;
  }
}

/** The cards a message reads to, each as what it advertises. */
const cardsRead = (record) => orRefusal((cards) => cards.map(advertisedBy), record);

/** The deduplication key of the one card a message reads to. */
const keyOfTheCardIn = (record) => orRefusal((cards) => cards.map(({ dedupKey }) => dedupKey).join(' and '), record);
const unreadable = (reason) => `wttj.unreadable: ${reason}`;
const reasonsFor = (record) => harvest([record]).unparsed.map(({ reason }) => reason);

describe('@pure every alert of the existing layout reads to exactly the cards it advertises today (DR-0027 rule 1)', () => {
  it.each(Object.keys(FIRST_LAYOUT_CARDS).map((alert) => ({ alert, expected: FIRST_LAYOUT_CARDS[alert] })))(
    'reads the invented alert $alert to its own employer, title, location, link and salary (guard)',
    ({ alert, expected }) => {
      // Given one of the invented alerts of the three-paragraph layout, and what it advertises card by card
      const record = welcomeAlertRecord(alert);

      // When the source reads it
      const cards = cardsRead(record);

      // Then every card is the one the alert advertises, in order, and nothing is set aside
      expect(wttj.screen(record)).toBeNull();
      expect(cards).toEqual(expected.map((card) => ({ ...card })));
    },
  );
});

describe('@driving_port a followed company\'s alert becomes one Jobs row (DR-0027 rules 2, 3 and 6)', () => {
  it.skip('shows the job, the company, the location and the card link, with every pay cell blank and the tagline nowhere', () => {
    // Given a cached alert whose single card uses the four-paragraph layout
    const folder = aFolderHolding({ records: [aSecondLayoutDigest()] });

    // When Dan builds a workbook from the folder
    const built = rebuild(folder);

    // Then one Welcome to the Jungle row carries the advert, no pay cell is filled in, and the tagline is in no cell
    expect(built.status, built.stderr).toBe(0);
    expect(built.tabs.Jobs).toHaveLength(1);
    const [row] = built.tabs.Jobs;
    expect(row).toMatchObject({ Company: FOLLOWED_ADVERT.company, Job: FOLLOWED_ADVERT.job, Location: FOLLOWED_ADVERT.location, 'Advert Link': FOLLOWED_ADVERT.advertLink, Source: WELCOME_LABEL });
    expect(payOf(row)).toEqual(NO_PAY);
    expect(Object.values(row).filter((cell) => typeof cell === 'string' && cell.includes(FOLLOWED_ADVERT.tagline))).toEqual([]);
  }, SLOW);
});

describe('@pure the second layout takes each field from its own paragraph (DR-0027 rules 2, 3 and 6)', () => {
  it.skip('keeps the bracketed part of the title whole, reads the company from the second paragraph and the location from the emphasis of the fourth', () => {
    // Given a followed company's alert, whose title carries a bracketed part and whose location sits inside a span
    const record = aSecondLayoutDigest();

    // When the source reads it
    const cards = cardsRead(record);

    // Then one card is read, with the whole title, the company, the location and no salary
    expect(cards).toEqual([asCard(FOLLOWED_ADVERT)]);
  });

  it.skip('gives the job the same key as the existing layout gives the same company, title and location', () => {
    // Given the same job advertised in a card of each layout
    const second = aSecondLayoutDigest();
    const first = aFirstLayoutDigest();

    // When the source reads both
    const fromSecond = keyOfTheCardIn(second);

    // Then both carry the same deduplication key, so one job is never two rows
    expect(fromSecond).toBe(keyOfTheCardIn(first));
  });

  it.skip('counts the job advertised in both layouts as one job seen twice', () => {
    // Given the same job advertised on one day under the existing layout and the next day under the new one
    const first = aFirstLayoutDigest({ on: '2026-11-04' });
    const second = aSecondLayoutDigest({ on: '2026-11-05' });

    // When the build model is derived from both
    const model = harvest([first, second]);

    // Then it is one row, seen twice, first seen on the earlier day
    expect(model.unparsed).toEqual([]);
    expect(model.jobs.rows).toHaveLength(1);
    expect(model.jobs.rows[0]).toMatchObject({ Company: FOLLOWED_ADVERT.company, Job: FOLLOWED_ADVERT.job, 'Times Seen': 2, 'First Seen': first.date });
  });

  it.skip('reads both cards of an alert that carries one card of each layout', () => {
    // Given an alert whose first card uses the existing layout and whose second uses the new one
    const record = aMixedLayoutDigest();

    // When the source reads it
    const cards = cardsRead(record);

    // Then each card is read from its own layout, in document order
    expect(cards).toEqual([asCard(ENVELOPE_ADVERT), asCard(FOLLOWED_ADVERT)]);
  });
});

describe('@pure a four-paragraph card whose third paragraph holds text is refused and names the card (DR-0027 rule 4)', () => {
  it.skip.each([salaryInTheEmptyEmphasis, adviceInTheEmptyEmphasis].map((shape) => ({ name: shape.name, shape })))('@error sets aside an alert with $name, making no row from it', ({ shape }) => {
    // Given an alert whose card holds text where the new layout holds an empty emphasis, which may be where a salary appears
    const record = aDigestWith(shape);

    // When the build model is derived from it
    const model = harvest([record]);

    // Then no row is made, and the reason names the card and what does not match
    expect(model.jobs.rows).toEqual([]);
    expect(model.unparsed).toEqual([{ id: record.id, source: wttj.id, sender: record.sender, reason: shape.reason }]);
  });
});

describe('@pure a card whose paragraph count matches neither layout is refused with that count (DR-0027 rule 5)', () => {
  it.skip.each(REFUSED_COUNT_SHAPES.map((shape) => ({ name: shape.name, shape })))('@error sets aside an alert whose card has $name', ({ shape }) => {
    // Given an alert whose card has neither three nor four paragraphs
    const record = aDigestWith(shape);

    // When the build model is derived from it
    const model = harvest([record]);

    // Then no row is made, and the reason names the card, its count and both counts the reader knows
    expect(model.jobs.rows).toEqual([]);
    expect(model.unparsed).toEqual([{ id: record.id, source: wttj.id, sender: record.sender, reason: shape.reason }]);
  });
});

describe('@pure a four-paragraph card in another shape is refused and says what does not match (DR-0027 rule 5)', () => {
  it.skip.each([titleAndCompanySwapped, locationNotEmphasised].map((shape) => ({ name: shape.name, shape })))('@error sets aside an alert whose card has $name', ({ shape }) => {
    // Given an alert whose card has four paragraphs that are not those of the new layout
    const record = aDigestWith(shape);

    // When the build model is derived from it
    const model = harvest([record]);

    // Then no row is made, so neither the company nor the title can land in the other's cell, and the reason says what does not match
    expect(model.jobs.rows).toEqual([]);
    expect(model.unparsed).toEqual([{ id: record.id, source: wttj.id, sender: record.sender, reason: shape.reason }]);
  });

  it.skip('@error keeps setting aside a three-paragraph card with one more line added to it, which is no layout the reader knows', () => {
    // Given the three-card alert with an extra line added to its first card, the drift the existing tests already call harmful
    const record = welcomeAlertRecord(WelcomeAlert.THREE_CARDS);
    const drifted = { ...record, htmlBody: extraParagraph.apply(record.htmlBody) };

    // When the build model is derived from it
    const model = harvest([drifted]);

    // Then no row is made from any of its cards, and the reason names the first card
    expect(model.jobs.rows).toEqual([]);
    expect(reasonsFor(drifted)).toEqual([fourParagraphRefusal('no line break after the first paragraph')]);
  });
});

describe('@pure the screen keeps an alert of the new layout and sets aside every shape the reader cannot read (DR-0027 rules 2, 4 and 5, DDD-16)', () => {
  it.skip('keeps a followed company\'s alert, and the reader finds its one card', () => {
    // Given a followed company's alert
    const record = aSecondLayoutDigest();

    // When the Welcome to the Jungle screen judges it
    const reason = wttj.screen(record);

    // Then it is kept, and the extractor reads its card
    expect(reason).toBeNull();
    expect(wttj.extract(record)).toHaveLength(1);
  });

  it.skip.each(REFUSED_SHAPES.map((shape) => ({ name: shape.name, shape })))('@error sets aside an alert whose card has $name, with the reason the reader gives', ({ shape }) => {
    // Given an alert whose card matches neither layout
    const record = aDigestWith(shape);

    // When the screen judges it
    const reason = wttj.screen(record);

    // Then it is set aside with that reason, and the extractor still refuses it
    expect(reason).toBe(unreadable(shape.reason));
    expect(() => wttj.extract(record)).toThrowError();
  });
});

describe('@driving_adapter harvest fetch covers a day whose alert uses the second layout (DR-0027 rule 2, DR-0022 rule 2)', () => {
  it.skip('@real-io caches it with its raw HTML, reports one message, records its day and exits 0', async () => {
    // Given Gmail holds, on 2026-11-05, one followed company's alert of the four-paragraph layout
    const digest = aSecondLayoutDigest({ on: '2026-11-05' });
    const operator = anOperatorWith({ mailbox: [anHtmlOnlyGmailResource({ record: digest })] });
    const before = observedFetch(operator);

    // When Dan fetches that day for the source
    const result = await operatorFetches(operator, Source.WELCOME, '2026-11-05', '2026-11-05');

    // Then the day is reported with one message and no set-aside line, and the alert is cached whole
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain(fetchedDayLine('2026-11-05', 1));
    expect(`${result.stdout}\n${result.stderr}`).not.toContain('quarantined');
    assertStateDelta(before, observedFetch(operator), {
      universe: FETCH_UNIVERSE,
      expected: { 'cache.messageIds': setTo([digest.id]), 'ledger.linkedin': unchanged(), 'ledger.wttj': coveredAs({ source: 'wttj', from: '2026-11-05', to: '2026-11-05', messageCount: 1 }) },
    });
    expect(cachedRecordOf(operator, digest)).toEqual(digest);
  }, SLOW);

  it('@error @real-io still stops on an alert whose card matches neither layout, naming it and leaving its day uncovered (guard)', async () => {
    // Given Gmail holds, on 2026-11-05, an alert whose card holds a salary figure where the new layout holds an empty emphasis
    const broken = aDigestWith(salaryInTheEmptyEmphasis, { id: 'f0110ed000000002', on: '2026-11-05' });
    const operator = anOperatorWith({ mailbox: [anHtmlOnlyGmailResource({ record: broken })] });
    const before = observedFetch(operator);

    // When Dan fetches that day for the source
    const result = await operatorFetches(operator, Source.WELCOME, '2026-11-05', '2026-11-05');

    // Then the run stops with the set-aside refusal naming it, and nothing is cached or recorded
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('fetch.message-quarantined');
    expect(result.stderr).toContain(broken.id);
    assertStateDelta(before, observedFetch(operator), {
      universe: FETCH_UNIVERSE,
      expected: { 'cache.messageIds': unchanged(), 'ledger.linkedin': unchanged(), 'ledger.wttj': unchanged() },
    });
  }, SLOW);
});
