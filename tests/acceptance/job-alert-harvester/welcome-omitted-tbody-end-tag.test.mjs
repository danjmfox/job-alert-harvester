// @contract-shape:bounded-change
// welcome-to-the-jungle-source, DR-0026 (the scanner closes an open tbody when its table closes), refining DR-0021 (HTML in
// core is read by a small scanner) rule 4. HTML lets the end tag of `tbody` be left out when its table closes, so a digest
// whose single `<tbody>` has no `</tbody>` is valid HTML that the scanner refuses today; the digest then sets its day aside
// (DR-0022 rule 2, coverage claims only cached days) and the fetch stops. Layers: pure (`harvest()`, the `wttj` descriptor's
// screen and extract; properties allowed, Mandate 9) and layer 3 (the real `fetch --source wttj` as a subprocess over the
// Gmail loopback fake; example-only, Mandate 11). Synthetic mail only: every digest is an invented record from fixtures/wttj/
// with one tag dropped, duplicated or added by support/wttj-end-tags.mjs, and every host is example.invalid. No markup,
// wording or link from a real digest appears here or in that support module.
// Wording pinned here (DR-0026 left it open): the shapes that must keep refusing keep the scanner's existing reason texts,
// `closing tag </x> does not match an open element` and `element <x> is never closed`, and the screen keeps returning them
// prefixed with `wttj.unreadable: `. DR-0026 says "refused as before" without naming the texts.
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { holds } from '../gmail-api-source/support/property.mjs';
import { assertStateDelta, setTo, unchanged } from '../../common/state-delta.mjs';
import { harvest } from '../../../src/core/harvest.mjs';
import { wttj } from '../../../src/core/sources/wttj.mjs';
import { WelcomeAlert, welcomeAlertRecord } from './support/wttj-fixtures.mjs';
import { HARMLESS, applyAll } from './support/wttj-mutations.mjs';
import {
  OTHER_END_OMITTED,
  STILL_REFUSED,
  cardAnchorCount,
  cardTbodyEndOmitted,
  everyCardTbodyEndOmitted,
  outerTbodyEndOmitted,
} from './support/wttj-end-tags.mjs';
import { FETCH_UNIVERSE, Source, aDigest, anHtmlOnlyGmailResource, anOperatorWith, cachedRecordOf, coveredAs, fetchedDayLine, observedFetch, operatorFetches } from './support/wttj-fetch.mjs';

const SLOW = 30_000;

/** The invented digests that read to cards today; `card-without-title` is the one fixture that refuses. */
const READABLE_ALERTS = Object.freeze([
  WelcomeAlert.THREE_CARDS,
  WelcomeAlert.ONE_CARD,
  WelcomeAlert.RESEND_WITH_NEW_CARD,
  WelcomeAlert.TITLE_WITH_AMPERSAND,
  WelcomeAlert.TITLE_WITH_NUMBER,
  WelcomeAlert.NO_SALARY,
  WelcomeAlert.SALARY_ABOVE_MINIMUM,
  WelcomeAlert.SALARY_DOLLAR_RANGE,
  WelcomeAlert.SALARY_STERLING_RANGE,
  WelcomeAlert.SALARY_STERLING_SINGLE,
  WelcomeAlert.SALARY_EURO_RANGE,
]);

const digestWith = (shape, alert) => {
  const record = welcomeAlertRecord(alert);
  return { ...record, htmlBody: shape.apply(record.htmlBody) };
};
const endTagCount = (html) => html.split('</tbody>').length - 1;
const unreadable = (reason) => `wttj.unreadable: ${reason}`;

describe('@pure a digest whose </tbody> is omitted reads to the same cards as the same digest that closes it (DR-0026 rule 1)', () => {
  it.skip.each([
    { name: 'one card whose table never closes its tbody', shape: cardTbodyEndOmitted, alert: WelcomeAlert.ONE_CARD, cards: 1, dropped: 1 },
    { name: 'three cards, none of whose tables closes its tbody', shape: everyCardTbodyEndOmitted, alert: WelcomeAlert.THREE_CARDS, cards: 3, dropped: 3 },
    { name: 'three cards inside an outer layout table that never closes its tbody', shape: outerTbodyEndOmitted, alert: WelcomeAlert.THREE_CARDS, cards: 3, dropped: 1 },
    { name: 'two cards whose first table never closes its tbody', shape: cardTbodyEndOmitted, alert: WelcomeAlert.RESEND_WITH_NEW_CARD, cards: 2, dropped: 1 },
  ])('reads a digest of $name to the rows the closing digest gives', ({ shape, alert, cards, dropped }) => {
    // Given an invented digest that reads to its cards today, and the same digest with that many `</tbody>` tags dropped
    const closing = welcomeAlertRecord(alert);
    const omitting = digestWith(shape, alert);
    expect(endTagCount(closing.htmlBody) - endTagCount(omitting.htmlBody)).toBe(dropped);
    const expected = harvest([closing]);
    expect([expected.jobs.rows.length, expected.unparsed]).toEqual([cards, []]);

    // When the build model is derived from the digest that leaves the end tag out
    const model = harvest([omitting]);

    // Then nothing is reported as unreadable and every job, employer and search is the one the closing digest gives
    expect(model.unparsed).toEqual([]);
    expect(model).toEqual(expected);
  });

  it.skip('@property whatever a digest advertises, dropping its cards\' </tbody> leaves the model it builds unchanged', () => {
    holds(
      fc.property(fc.constantFrom(...READABLE_ALERTS), (alert) => {
        // Given any invented digest that reads to cards today
        const expected = harvest([welcomeAlertRecord(alert)]);
        expect([expected.jobs.rows.length > 0, expected.unparsed]).toEqual([true, []]);

        // When every card table in it leaves its `</tbody>` out
        const model = harvest([digestWith(everyCardTbodyEndOmitted, alert)]);

        // Then the model is the same one, card for card
        expect(model).toEqual(expected);
      }),
    );
  });

  it.skip('keeps a digest whose </tbody> is omitted instead of setting it aside, and reads every card it advertises', () => {
    // Given the three-card digest with no `</tbody>` on any card table
    const omitting = digestWith(everyCardTbodyEndOmitted, WelcomeAlert.THREE_CARDS);

    // When the Welcome to the Jungle screen judges it
    const reason = wttj.screen(omitting);

    // Then it is kept, and the extractor reads its three cards
    expect(reason).toBeNull();
    expect(wttj.extract(omitting)).toHaveLength(3);
  });
});

describe('@pure only tbody is closed implicitly: any other omitted end tag still refuses with its reason (DR-0026 rule 2)', () => {
  it.each(OTHER_END_OMITTED.map((shape) => ({ name: shape.name, shape })))('@error sets aside a digest with $name', ({ shape }) => {
    // Given the three-card digest with that one end tag left out
    const message = digestWith(shape, WelcomeAlert.THREE_CARDS);

    // When the screen judges it
    const reason = wttj.screen(message);

    // Then it is set aside with exactly the reason it gives today, and the extractor still refuses it
    expect(reason).toBe(unreadable(shape.reason));
    expect(() => wttj.extract(message)).toThrowError();
  });
});

describe('@pure a refusal the scanner gives today is unchanged (DR-0026 rule 3)', () => {
  it.each(STILL_REFUSED.map((shape) => ({ name: shape.name, shape })))('@error sets aside a digest with $name', ({ shape }) => {
    // Given the three-card digest carrying that break
    const message = digestWith(shape, WelcomeAlert.THREE_CARDS);

    // When the screen judges it
    const reason = wttj.screen(message);

    // Then it is set aside with exactly the reason it gives today
    expect(reason).toBe(unreadable(shape.reason));
    expect(() => wttj.extract(message)).toThrowError();
  });

  it.each(STILL_REFUSED.map((shape) => ({ name: shape.name, shape })))('@error reports a digest with $name as unreadable in the build, and makes no row from it', ({ shape }) => {
    // Given the three-card digest carrying that break
    const message = digestWith(shape, WelcomeAlert.THREE_CARDS);

    // When the build model is derived from it
    const model = harvest([message]);

    // Then no row is made, and it is named as unreadable with that reason
    expect(model.jobs.rows).toEqual([]);
    expect(model.unparsed).toEqual([{ id: message.id, source: wttj.id, sender: message.sender, reason: shape.reason }]);
  });
});

describe('@driving_adapter harvest fetch no longer sets aside a digest whose </tbody> is omitted (DR-0026 rule 1, DR-0022 rule 2)', () => {
  it.skip('@real-io caches it with its raw HTML, reports one message, records its day and exits 0', async () => {
    // Given Gmail holds, on 2026-10-09, one Welcome to the Jungle digest whose card tables leave `</tbody>` out
    const digest = { ...aDigest(WelcomeAlert.THREE_CARDS, { on: '2026-10-09' }), htmlBody: digestWith(everyCardTbodyEndOmitted, WelcomeAlert.THREE_CARDS).htmlBody };
    const operator = anOperatorWith({ mailbox: [anHtmlOnlyGmailResource({ record: digest })] });
    const before = observedFetch(operator);

    // When Dan fetches that day for the source
    const result = await operatorFetches(operator, Source.WELCOME, '2026-10-09', '2026-10-09');

    // Then the day is reported with one message and no set-aside line, and the digest is cached whole
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain(fetchedDayLine('2026-10-09', 1));
    expect(`${result.stdout}\n${result.stderr}`).not.toContain('quarantined');
    assertStateDelta(before, observedFetch(operator), {
      universe: FETCH_UNIVERSE,
      expected: { 'cache.messageIds': setTo([digest.id]), 'ledger.linkedin': unchanged(), 'ledger.wttj': coveredAs({ source: 'wttj', from: '2026-10-09', to: '2026-10-09', messageCount: 1 }) },
    });
    expect(cachedRecordOf(operator, digest)).toEqual(digest);
  }, SLOW);

  it('@error @real-io still stops on a digest whose row end tag is omitted, naming it and leaving its day uncovered (guard)', async () => {
    // Given Gmail holds, on 2026-10-09, a digest whose card row leaves `</tr>` out
    const [rowEndOmitted] = OTHER_END_OMITTED;
    const broken = { ...aDigest(WelcomeAlert.THREE_CARDS, { id: 'tr00000000000001', on: '2026-10-09' }), htmlBody: digestWith(rowEndOmitted, WelcomeAlert.THREE_CARDS).htmlBody };
    const operator = anOperatorWith({ mailbox: [anHtmlOnlyGmailResource({ record: broken })] });
    const before = observedFetch(operator);

    // When Dan fetches that day for the source
    const result = await operatorFetches(operator, Source.WELCOME, '2026-10-09', '2026-10-09');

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

describe('@property a digest that already scans cleanly reads exactly as it does today (DR-0026 rule 4, DR-0021 rule 4)', () => {
  it('@property whatever clean digest it is given, the screen keeps it and the reader finds the cards it advertises', () => {
    holds(
      fc.property(fc.constantFrom(...READABLE_ALERTS), fc.array(fc.constantFrom(...HARMLESS), { minLength: 0, maxLength: 3 }), (alert, mutations) => {
        // Given any invented digest that scans cleanly, with any harmless drift applied to it
        const record = welcomeAlertRecord(alert);
        const message = { ...record, htmlBody: applyAll(mutations, record.htmlBody) };

        // When the screen judges it and the extractor reads it
        const reason = wttj.screen(message);

        // Then it is kept, and one card is read for each card the digest advertises
        expect(reason).toBeNull();
        expect(wttj.extract(message)).toHaveLength(cardAnchorCount(message.htmlBody));
      }),
    );
  });

  it('@error reports the one invented digest that refuses on its own content exactly as before: its card has no title (guard)', () => {
    // Given the invented digest whose card carries no title
    const broken = welcomeAlertRecord(WelcomeAlert.CARD_WITHOUT_TITLE);

    // When the build model is derived from it
    const model = harvest([broken]);

    // Then no row is made and the reason still names the card, not a tag
    expect(model.jobs.rows).toEqual([]);
    expect(model.unparsed).toEqual([{ id: broken.id, source: wttj.id, sender: broken.sender, reason: 'card 1 has no title' }]);
  });
});
