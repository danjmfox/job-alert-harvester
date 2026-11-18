// @contract-shape:bounded-change
// welcome-to-the-jungle-source, slice 03c (DR-0025: a source may narrow its Gmail query by subject). Welcome to the Jungle
// sends more than job alerts (an onboarding email, application confirmations). Those hold no job card, the screen set them
// aside, and one of them wedged a day for good. Now the source lists only mail whose subject carries its term, so the other
// mail is never listed, read, cached or counted, and a day is covered once its alerts are. Layers: pure (`gmailWindowQuery`,
// the descriptors; properties allowed, Mandate 9) and layer 3 (the real `fetch` as a subprocess over the Gmail loopback fake;
// example-only, Mandate 11). Synthetic mail only: digests come from the invented records in fixtures/wttj/, hosts are example.invalid.
// Wording pinned here (DR-0025 left it open): `gmailWindowQuery(window, { sender, subject })` takes the term as `subject`;
// the descriptor field is `subject`; a term that is blank, or holds a double quote, a backslash or a control character, is
// refused by naming it (a descriptor is static data, so refusing is louder and safer than rewriting). Every other character
// goes inside the quotes unchanged. The loopback fake now filters by `subject:` (see support/gmail-fake.mjs, `subjectMatches`).
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { holds } from '../gmail-api-source/support/property.mjs';
import { subjectMatches } from '../gmail-api-source/support/gmail-fake.mjs';
import { assertStateDelta, setTo, unchanged } from '../../common/state-delta.mjs';
import { gmailWindowQuery } from '../../../src/core/gmail-query.mjs';
import { linkedin } from '../../../src/core/sources/linkedin.mjs';
import { wttj } from '../../../src/core/sources/wttj.mjs';
import { WELCOME_SENDER, WelcomeAlert } from './support/wttj-fixtures.mjs';
import {
  FETCH_UNIVERSE,
  NonAlert,
  Source,
  aDigest,
  aGmailResource,
  aHealthyLinkedInAlert,
  aNonAlertMessage,
  anHtmlOnlyGmailResource,
  anOperatorWith,
  coveredAs,
  fetchedDayLine,
  listQueriesOf,
  messageIdsAskedFor,
  observedFetch,
  operatorFetches,
} from './support/wttj-fetch.mjs';

const SLOW = 30_000;
const LINKEDIN_SENDER = 'jobalerts-noreply@linkedin.com';
const TERM = 'New match';
const ONE_DAY = { from: '2026-10-09', to: '2026-10-09' };
const ONE_DAY_BOUNDS = 'after:1791504000 before:1791590400';
const THREE_DAYS_BOUNDS = 'after:1791504000 before:1791763200';
const WITH_CARD_FREE_BODY = (record) => ({ ...record, htmlBody: '<html><body><p>Your matches are on their way.</p></body></html>' });
const isControl = (character) => /[\p{Cc}]/u.test(character);

describe('@pure gmailWindowQuery adds the source\'s subject term after the sender term (DR-0025 rule 1)', () => {
  it.skip('puts subject:"<term>" between the sender and the day bounds', () => {
    expect(gmailWindowQuery(ONE_DAY, { sender: WELCOME_SENDER, subject: TERM })).toBe(`from:${WELCOME_SENDER} subject:"${TERM}" ${ONE_DAY_BOUNDS}`);
  });

  it.skip.each([
    { name: 'a multi-day window', window: { from: '2026-10-09', to: '2026-10-11' }, bounds: THREE_DAYS_BOUNDS },
    { name: 'a window across a year boundary', window: { from: '2026-12-31', to: '2026-12-31' }, bounds: 'after:1798675200 before:1798761600' },
  ])('keeps the day bounds for $name and the same order of terms', ({ window, bounds }) => {
    expect(gmailWindowQuery(window, { sender: WELCOME_SENDER, subject: TERM })).toBe(`from:${WELCOME_SENDER} subject:"${TERM}" ${bounds}`);
  });

  it.each([{ name: 'no options beyond the sender', options: { sender: LINKEDIN_SENDER } }, { name: 'a subject that is undefined', options: { sender: LINKEDIN_SENDER, subject: undefined } }])(
    'gives a descriptor with $name exactly the query it gets today (guard)',
    ({ options }) => {
      expect(gmailWindowQuery(ONE_DAY, options)).toBe(`from:${LINKEDIN_SENDER} ${ONE_DAY_BOUNDS}`);
    },
  );

  it.skip('@error refuses a blank term, which would look narrowed and select every message', () => {
    for (const subject of ['', '   ']) expect(() => gmailWindowQuery(ONE_DAY, { sender: WELCOME_SENDER, subject })).toThrowError(/subject/);
  });
});

describe('@pure a subject term is written into the query safely (DR-0025 rule 1; the escaping rule is pinned here and flagged for review)', () => {
  it.skip.each(['Hello: world', 'C++ (remote) - lead', 'Ça va & plus', "it's here", 'a:b from:other@example.invalid-ish', 'after:5', 'New match: 50%'])(
    'carries %j inside the quotes unchanged',
    (subject) => {
      expect(gmailWindowQuery(ONE_DAY, { sender: WELCOME_SENDER, subject })).toBe(`from:${WELCOME_SENDER} subject:"${subject}" ${ONE_DAY_BOUNDS}`);
    },
  );

  it.skip.each([
    { name: 'a double quote', subject: 'New "match"' },
    { name: 'a quote that would close the phrase and add a term', subject: 'x" from:someone@example.invalid "y' },
    { name: 'a backslash', subject: 'New \\match' },
    { name: 'a line break', subject: 'New\nmatch' },
    { name: 'a tab', subject: 'New\tmatch' },
  ])('@error refuses a term with $name, naming it', ({ subject }) => {
    expect(() => gmailWindowQuery(ONE_DAY, { sender: WELCOME_SENDER, subject })).toThrowError(/subject/);
  });

  it.skip('@property writes any acceptable term as one quoted phrase, with the sender first and the bounds last', () => {
    const acceptable = fc.string({ minLength: 1, unit: 'grapheme' }).filter((term) => term.trim() !== '' && ![...term].some((c) => c === '"' || c === '\\' || isControl(c)));
    holds(
      fc.property(acceptable, (subject) => {
        const query = gmailWindowQuery(ONE_DAY, { sender: WELCOME_SENDER, subject });
        expect(query).toBe(`from:${WELCOME_SENDER} subject:"${subject}" ${ONE_DAY_BOUNDS}`);
        expect(query.split('"')).toHaveLength(3);
      }),
    );
  });

  it.skip('@property refuses any term holding a double quote, wherever it falls', () => {
    holds(
      fc.property(fc.string({ unit: 'grapheme' }), fc.string({ unit: 'grapheme' }), (before, after) => {
        expect(() => gmailWindowQuery(ONE_DAY, { sender: WELCOME_SENDER, subject: `${before}"${after}` })).toThrowError(/subject/);
      }),
    );
  });
});

describe('@pure the descriptors say which subject each source lists (DR-0025 rules 1 and 2, DR-0006 descriptors are data)', () => {
  it.skip('gives Welcome to the Jungle the term "New match"', () => {
    expect(wttj.subject).toBe(TERM);
  });

  it('gives LinkedIn no subject term (guard)', () => {
    expect(linkedin.subject).toBeUndefined();
  });
});

describe('@pure the loopback fake filters a list by subject the way Gmail\'s subject: term does (support check, not a product rule)', () => {
  it.each([
    ['New match: Scrum Master at Litware Platforms', 'New match', true],
    ['new MATCH: lowercase subject', 'New match', true],
    ['Your New Match is here', 'New match', true],
    ['Welcome to the Jungle!', 'New match', false],
    ['Application Received: Product Operations Manager at Goodnotes', 'New match', false],
    ['A match that is new', 'New match', false],
    ['Renewmatch', 'New match', false],
    ['New job, then a match', 'New match', false],
    ['anything at all', '', true],
  ])('reads subject %j against term %j as %s', (subject, term, expected) => {
    expect(subjectMatches(subject, term)).toBe(expected);
  });
});

describe('@driving_adapter harvest fetch lists only the mail whose subject carries the source\'s term (DR-0025 rules 1 and 3)', () => {
  it.skip('asks Gmail for the day with the subject term after the sender, and probes the sender with no subject term', async () => {
    // Given Gmail holds a Welcome to the Jungle digest on 2026-10-09
    const digest = aDigest(WelcomeAlert.THREE_CARDS, { on: '2026-10-09' });
    const operator = anOperatorWith({ mailbox: [anHtmlOnlyGmailResource({ record: digest })] });

    // When Dan fetches that day for the new source
    const result = await operatorFetches(operator, Source.WELCOME, '2026-10-09', '2026-10-09');

    // Then the sender probe is the bare sender and every day listing carries the term after it
    expect(result.status, result.stderr).toBe(0);
    const [probe, ...listings] = listQueriesOf(operator);
    expect(probe).toBe(`from:${WELCOME_SENDER}`);
    expect(listings).toEqual([`from:${WELCOME_SENDER} subject:"${TERM}" ${ONE_DAY_BOUNDS}`]);
  }, SLOW);

  it('asks Gmail for a LinkedIn day with exactly the query it has always sent, and probes the bare sender (guard)', async () => {
    // Given Gmail holds a LinkedIn alert on 2026-10-09
    const operator = anOperatorWith({ mailbox: [aGmailResource({ record: aHealthyLinkedInAlert('l1', '2026-10-09') })] });

    // When Dan fetches that day for LinkedIn
    const result = await operatorFetches(operator, Source.LINKEDIN, '2026-10-09', '2026-10-09');

    // Then there is no subject term in either query
    expect(result.status, result.stderr).toBe(0);
    expect(listQueriesOf(operator)).toEqual([`from:${LINKEDIN_SENDER}`, `from:${LINKEDIN_SENDER} ${ONE_DAY_BOUNDS}`]);
  }, SLOW);

  it('@error still refuses with the sender-matches-nothing refusal when the sender has sent nothing, even if other mail has "New match" in its subject (guard)', async () => {
    // Given a mailbox holding only a LinkedIn alert whose subject says "New match"
    const lookalike = { ...aHealthyLinkedInAlert('l1', '2026-10-09'), subject: 'New match: a job at Datum Corp' };
    const operator = anOperatorWith({ mailbox: [aGmailResource({ record: lookalike })] });
    const before = observedFetch(operator);

    // When Dan fetches for Welcome to the Jungle
    const result = await operatorFetches(operator, Source.WELCOME, '2026-10-09', '2026-10-09');

    // Then the refusal is the same one, and nothing is cached or recorded
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('gmail.sender-matches-nothing');
    assertStateDelta(before, observedFetch(operator), { universe: FETCH_UNIVERSE });
  }, SLOW);

  it.skip('@error does not refuse a sender whose only mail is not alert mail: the probe passes and the day is covered with no messages (DR-0025 rule 3)', async () => {
    // Given the sender has mailed Dan only an onboarding email, on 2026-10-09
    const onboarding = aNonAlertMessage({ id: 'n1', subject: NonAlert.ONBOARDING, on: '2026-10-09' });
    const operator = anOperatorWith({ mailbox: [onboarding] });
    const before = observedFetch(operator);

    // When Dan fetches that day for the new source
    const result = await operatorFetches(operator, Source.WELCOME, '2026-10-09', '2026-10-09');

    // Then it exits 0 with no refusal, nothing is cached, and the day is covered with zero messages
    expect(result.status, result.stderr).toBe(0);
    expect(result.stderr).not.toContain('gmail.sender-matches-nothing');
    expect(result.stdout).toContain(fetchedDayLine('2026-10-09', 0));
    assertStateDelta(before, observedFetch(operator), {
      universe: FETCH_UNIVERSE,
      expected: { 'cache.messageIds': unchanged(), 'ledger.linkedin': unchanged(), 'ledger.wttj': coveredAs({ source: 'wttj', from: '2026-10-09', to: '2026-10-09', messageCount: 0 }) },
    });
  }, SLOW);
});

describe('@driving_adapter a day with one digest and other mail from the sender is covered by the digest alone (DR-0025 rules 5 and 6)', () => {
  const day = '2026-10-09';
  const aDayWithOneDigestAndTwoOthers = () => {
    const digest = aDigest(WelcomeAlert.THREE_CARDS, { on: day });
    const onboarding = aNonAlertMessage({ id: 'n1', subject: NonAlert.ONBOARDING, on: day, time: '08:00:00' });
    const confirmation = aNonAlertMessage({ id: 'n2', subject: NonAlert.APPLICATION_RECEIVED, on: day, time: '12:30:00' });
    return { digest, ids: { onboarding: onboarding.id, confirmation: confirmation.id }, operator: anOperatorWith({ mailbox: [anHtmlOnlyGmailResource({ record: digest }), onboarding, confirmation] }) };
  };

  it.skip('@walking_skeleton @driving_adapter @real-io records the day with one message, caches only the digest, and exits 0', async () => {
    // Given Gmail holds, on 2026-10-09, one digest, an onboarding email and an application confirmation from the same sender
    const { digest, operator } = aDayWithOneDigestAndTwoOthers();
    const before = observedFetch(operator);

    // When Dan fetches that day for the new source
    const result = await operatorFetches(operator, Source.WELCOME, day, day);

    // Then it exits 0 reporting one message, only the digest is cached, and the day is covered with one message
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain(fetchedDayLine(day, 1));
    expect(`${result.stdout}\n${result.stderr}`).not.toContain('quarantined');
    assertStateDelta(before, observedFetch(operator), {
      universe: FETCH_UNIVERSE,
      expected: { 'cache.messageIds': setTo([digest.id]), 'ledger.linkedin': unchanged(), 'ledger.wttj': coveredAs({ source: 'wttj', from: day, to: day, messageCount: 1 }) },
    });
  }, SLOW);

  it.skip('never asks Gmail for the other mail, in either format, so it is neither listed nor read', async () => {
    // Given the same day
    const { digest, ids, operator } = aDayWithOneDigestAndTwoOthers();

    // When Dan fetches it
    const result = await operatorFetches(operator, Source.WELCOME, day, day);

    // Then every message Gmail was asked for is the digest (a listed message is always asked for, so none was listed)
    expect(result.status, result.stderr).toBe(0);
    const asked = messageIdsAskedFor(operator);
    expect(asked).toContain(digest.id);
    expect(asked).not.toContain(ids.onboarding);
    expect(asked).not.toContain(ids.confirmation);
  }, SLOW);

  it.skip('@error leaves every day covered when digests and other mail interleave over several days, counting only the digests', async () => {
    // Given 2026-10-09 has a digest and a confirmation, 2026-10-10 only a confirmation, and 2026-10-11 a digest and an onboarding email
    const first = aDigest(WelcomeAlert.THREE_CARDS, { on: '2026-10-09' });
    const third = aDigest(WelcomeAlert.ONE_CARD, { on: '2026-10-11' });
    const mailbox = [
      anHtmlOnlyGmailResource({ record: first }),
      aNonAlertMessage({ id: 'n1', subject: NonAlert.APPLICATION_RECEIVED, on: '2026-10-09' }),
      aNonAlertMessage({ id: 'n2', subject: NonAlert.APPLICATION_RECEIVED, on: '2026-10-10' }),
      anHtmlOnlyGmailResource({ record: third }),
      aNonAlertMessage({ id: 'n3', subject: NonAlert.ONBOARDING, on: '2026-10-11' }),
    ];
    const operator = anOperatorWith({ mailbox });
    const before = observedFetch(operator);

    // When Dan fetches the three days
    const result = await operatorFetches(operator, Source.WELCOME, '2026-10-09', '2026-10-11');

    // Then the days are covered with two messages between them and only the digests are cached
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain(fetchedDayLine('2026-10-10', 0));
    assertStateDelta(before, observedFetch(operator), {
      universe: FETCH_UNIVERSE,
      expected: { 'cache.messageIds': setTo([first.id, third.id].sort()), 'ledger.linkedin': unchanged(), 'ledger.wttj': coveredAs({ source: 'wttj', from: '2026-10-09', to: '2026-10-11', messageCount: 2 }) },
    });
    expect(messageIdsAskedFor(operator).filter((id) => id.startsWith('n'))).toEqual([]);
  }, SLOW);
});

describe('@driving_adapter mail that matches the subject but holds no readable card still sets its day aside (DR-0025 rule 4, DR-0022 rule 2)', () => {
  it('@error stops on a "New match" message with no job card, names it, and leaves its day uncovered (guard)', async () => {
    // Given a message titled "New match: ..." whose body holds no job card
    const hollow = WITH_CARD_FREE_BODY(aDigest(WelcomeAlert.ONE_CARD, { id: 'hollow1', on: '2026-10-09' }));
    const operator = anOperatorWith({ mailbox: [anHtmlOnlyGmailResource({ record: hollow })] });
    const before = observedFetch(operator);

    // When Dan fetches that day for the new source
    const result = await operatorFetches(operator, Source.WELCOME, '2026-10-09', '2026-10-09');

    // Then the run stops with the set-aside refusal naming it, and nothing is cached or recorded
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('fetch.message-quarantined');
    expect(result.stderr).toContain('hollow1');
    assertStateDelta(before, observedFetch(operator), {
      universe: FETCH_UNIVERSE,
      expected: { 'cache.messageIds': unchanged(), 'ledger.linkedin': unchanged(), 'ledger.wttj': unchanged() },
    });
  }, SLOW);

  it.skip('@error names the broken digest and not the other mail from the sender, and still never reads that other mail', async () => {
    // Given one digest with a card that has no title, beside an application confirmation, on the same day
    const broken = aDigest(WelcomeAlert.CARD_WITHOUT_TITLE, { on: '2026-10-09' });
    const confirmation = aNonAlertMessage({ id: 'n2', subject: NonAlert.APPLICATION_RECEIVED, on: '2026-10-09' });
    const operator = anOperatorWith({ mailbox: [anHtmlOnlyGmailResource({ record: broken }), confirmation] });
    const before = observedFetch(operator);

    // When Dan fetches that day
    const result = await operatorFetches(operator, Source.WELCOME, '2026-10-09', '2026-10-09');

    // Then the refusal names the broken digest only, the day is not recorded, and the confirmation was never requested
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('fetch.message-quarantined');
    expect(result.stderr).toContain(broken.id);
    expect(result.stderr).not.toContain('n2');
    assertStateDelta(before, observedFetch(operator), {
      universe: FETCH_UNIVERSE,
      expected: { 'cache.messageIds': unchanged(), 'ledger.linkedin': unchanged(), 'ledger.wttj': unchanged() },
    });
    expect(messageIdsAskedFor(operator)).not.toContain('n2');
  }, SLOW);
});
