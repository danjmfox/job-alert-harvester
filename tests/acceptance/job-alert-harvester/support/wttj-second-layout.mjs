// Cards of the second layout (DR-0027: the card reader recognises a second layout, for a followed company's new-job
// alert), the shapes that must stay refused, and the reason each one is pinned to. Every card here is invented text
// dropped into the envelope of an invented record of fixtures/wttj/, so a digest keeps the template this source's tests
// have used since release R1. No markup, wording, link, host or address from a real message appears here: the one host
// is example.invalid, the company, job, tagline and location are made up, and the only salary figure is £95K.
// The first-layout table at the end is the oracle for DR-0027 rule 1 (layout 1 behaviour does not change): what each
// committed fixture advertises, written off the fixture by hand rather than taken from the reader.

import { UK_REMOTE, WelcomeAlert, welcomeAlertRecord } from './wttj-fixtures.mjs';

/** One anchor-wrapped card table of the envelope, as the invented records write it. */
const CARD_ANCHOR = /<a href="https:\/\/example\.invalid\/ls\/click[^"]*">\s*<table class="es-content-body"[\s\S]*?<\/table>\s*<\/a>/;

const clickLink = (slug) => `https://example.invalid/ls/click?upn=u001.${slug}`;

/** The invented job a followed company's alert advertises: the title carries a bracketed part, and no salary is stated. */
export const FOLLOWED_ADVERT = Object.freeze({
  company: 'Fourth Coffee Digital',
  job: 'Delivery Manager (Payments)',
  tagline: 'Ordering tools for independent coffee shops',
  location: 'London, United Kingdom',
  advertLink: clickLink('follow-1'),
});

// ------------------------------------------------------------------ the card

const paragraph = (inner) => `<p style="margin:0;">${inner}</p>`;

/** The four paragraphs of the second layout, in the order DR-0027 rule 2 states: title and a break, company, tagline and an empty emphasis, the location emphasised. */
export const secondLayoutParagraphs = ({ job, company, tagline, location } = FOLLOWED_ADVERT) =>
  Object.freeze([
    paragraph(`<strong>${job}</strong><br>`),
    paragraph(`<strong>${company}</strong>`),
    paragraph(`${tagline}<br><em></em>`),
    paragraph(`<em><span>${location}</span></em>`),
  ]);

/** The three paragraphs of the existing layout, for a card that advertises the same job under layout 1. */
export const firstLayoutParagraphs = ({ job, company, tagline, location } = FOLLOWED_ADVERT) =>
  Object.freeze([paragraph(`<strong>${company}</strong>`), paragraph(tagline), paragraph(`<strong>${job}</strong><br><em>${location}</em>`)]);

/** An anchor-wrapped card table holding `paragraphs`: the shape every card of this source has (DR-0021). */
export const aCardHolding = (paragraphs, link = FOLLOWED_ADVERT.advertLink) =>
  [
    `<a href="${link}">`,
    '<table class="es-content-body" width="560" cellspacing="0" cellpadding="0">',
    '<tbody class="greyHover">',
    '<tr>',
    '<td style="padding:16px;">',
    '<img src="https://example.invalid/storage/logo-fourthcoffee.png" alt="logo" width="48" height="48">',
    ...paragraphs,
    '</td>',
    '</tr>',
    '</tbody>',
    '</table>',
    '</a>',
  ].join('\n');

// --------------------------------------------------------------- the digests

const ENVELOPE = WelcomeAlert.ONE_CARD;
const subjectFor = ({ job, company }) => `New match: ${job} at ${company}`;

/** `change` applied to the envelope's own card anchor; an envelope with no card to change is a broken support module, not a test result. */
function aDigestWhoseCardIs(change, { id, on, subject }) {
  const record = welcomeAlertRecord(ENVELOPE);
  const found = CARD_ANCHOR.exec(record.htmlBody);
  if (found === null) {
    throw new Error(
      'the invented envelope holds no card anchor to replace (WHAT), so every digest built here would carry the fixture\'s own card instead of the one the test means (WHY); check CARD_ANCHOR against fixtures/wttj/one-card.json (HOW)',
    );
  }
  return { ...record, id, subject, date: `${on}T17:38:00Z`, htmlBody: record.htmlBody.replace(found[0], () => change(found[0])) };
}

/** A digest carrying one card that holds `paragraphs`. */
export const aDigestOf = (paragraphs, { id = 'f0110ed000000001', on = '2026-11-05', subject = subjectFor(FOLLOWED_ADVERT) } = {}) =>
  aDigestWhoseCardIs(() => aCardHolding(paragraphs), { id, on, subject });

/** A followed company's alert: one card of the second layout, advertising `advert`. */
export const aSecondLayoutDigest = ({ advert = FOLLOWED_ADVERT, id, on } = {}) =>
  aDigestOf(secondLayoutParagraphs(advert), { id, on, subject: subjectFor(advert) });

/** A digest advertising `advert` in a card of the existing layout, for comparing one layout with the other. */
export const aFirstLayoutDigest = ({ advert = FOLLOWED_ADVERT, id = 'f0110ed000000003', on = '2026-11-04' } = {}) =>
  aDigestWhoseCardIs(() => aCardHolding(firstLayoutParagraphs(advert), advert.advertLink), { id, on, subject: subjectFor(advert) });

/** A digest holding the envelope's own layout 1 card and, after it, one card of the second layout. */
export const aMixedLayoutDigest = ({ id = 'f0110ed000000004', on = '2026-11-06' } = {}) =>
  aDigestWhoseCardIs((card) => `${card}\n${aCardHolding(secondLayoutParagraphs(FOLLOWED_ADVERT))}`, { id, on, subject: subjectFor(FOLLOWED_ADVERT) });

/** What the envelope's own card advertises, so a test of the mixed digest names both its cards. */
export const ENVELOPE_ADVERT = Object.freeze({ company: 'Relecloud Health', job: 'Product Owner (Patient Apps)', location: UK_REMOTE, advertLink: clickLink('one-1') });

// ------------------------------------------------- the refusals DISTILL pins

/** The paragraph-count refusal, with the wording DR-0027 rule 5 gives it. */
export const paragraphCountRefusal = (count, position = 1) => `card ${position} has ${count} paragraphs, expected 3 or 4`;

/** The refusal for a four-paragraph card that is not of the second layout. DR-0027 rules 4 and 5 ask only that the reason name the card: this wording is pinned by DISTILL. */
export const fourParagraphRefusal = (detail, position = 1) => `card ${position} does not match the four-paragraph layout: ${detail}`;

const refusedShape = (name, reason, paragraphs) => Object.freeze({ name, reason, paragraphs });

/** A salary figure where the second layout holds an empty emphasis: DR-0027 rule 4 refuses it rather than guess where a salary sits. */
export const salaryInTheEmptyEmphasis = refusedShape(
  'a salary figure in the emphasis of the third paragraph',
  fourParagraphRefusal('text in the third paragraph\'s emphasis'),
  [...secondLayoutParagraphs().slice(0, 2), paragraph(`${FOLLOWED_ADVERT.tagline}<br><em>£95K</em>`), secondLayoutParagraphs()[3]],
);

/** Any other text in that emphasis, refused for the same reason: the rule is about the shape, not about a currency. */
export const adviceInTheEmptyEmphasis = refusedShape(
  'a line of advice in the emphasis of the third paragraph',
  fourParagraphRefusal('text in the third paragraph\'s emphasis'),
  [...secondLayoutParagraphs().slice(0, 2), paragraph(`${FOLLOWED_ADVERT.tagline}<br><em>Salary above your minimum</em>`), secondLayoutParagraphs()[3]],
);

/** The two emphasised paragraphs in the other order, which under the second layout would put the company in the title and the title in the company. */
export const titleAndCompanySwapped = refusedShape(
  'the company first and the title second, the break with the title',
  fourParagraphRefusal('no line break after the first paragraph'),
  [paragraph(`<strong>${FOLLOWED_ADVERT.company}</strong>`), paragraph(`<strong>${FOLLOWED_ADVERT.job}</strong><br>`), ...secondLayoutParagraphs().slice(2)],
);

/** The location as plain text where the second layout emphasises it. */
export const locationNotEmphasised = refusedShape('the location not emphasised', fourParagraphRefusal('no emphasis in the fourth paragraph'), [
  ...secondLayoutParagraphs().slice(0, 3),
  paragraph(FOLLOWED_ADVERT.location),
]);

/** Two paragraphs: the title and the company alone. */
export const twoParagraphs = refusedShape('two paragraphs', paragraphCountRefusal(2), [...secondLayoutParagraphs().slice(0, 2)]);

/** Five paragraphs: the second layout with one more line after it. */
export const fiveParagraphs = refusedShape('five paragraphs', paragraphCountRefusal(5), [...secondLayoutParagraphs(), paragraph('Apply before Friday')]);

/** The four-paragraph cards that match neither layout, and the two cards whose paragraph count matches neither. */
export const REFUSED_FOUR_PARAGRAPH_SHAPES = Object.freeze([salaryInTheEmptyEmphasis, adviceInTheEmptyEmphasis, titleAndCompanySwapped, locationNotEmphasised]);
export const REFUSED_COUNT_SHAPES = Object.freeze([twoParagraphs, fiveParagraphs]);
export const REFUSED_SHAPES = Object.freeze([...REFUSED_FOUR_PARAGRAPH_SHAPES, ...REFUSED_COUNT_SHAPES]);

/** A shape as a digest of its own, so a test names the shape and not the markup. */
export const aDigestWith = (shape, options) => aDigestOf(shape.paragraphs, options);

// ------------------------------------------- the first layout, as it stands today (DR-0027 rule 1)

const firstLayoutCard = (company, title, slug, salary = [null, null]) =>
  Object.freeze({ company, title, location: UK_REMOTE, advertLink: clickLink(slug), minSalary: salary[0], maxSalary: salary[1] });

/**
 * What every invented digest of the existing layout advertises, card by card, in document order. Written off the
 * committed fixtures, so a reader that starts taking fields from other positions fails this table.
 */
export const FIRST_LAYOUT_CARDS = Object.freeze({
  [WelcomeAlert.THREE_CARDS]: Object.freeze([
    firstLayoutCard('Northwind Analytics', 'Technical Product Lead', 'three-1'),
    firstLayoutCard('Fabrikam Security', 'Engineering Manager (AI Platform)', 'three-2'),
    firstLayoutCard('Contoso Data', 'Product Manager (Monitoring)', 'three-3'),
  ]),
  [WelcomeAlert.RESEND_WITH_NEW_CARD]: Object.freeze([
    firstLayoutCard('Northwind Analytics', 'Technical Product Lead', 'resend-1'),
    firstLayoutCard('Tailwind Freight', 'Delivery Lead', 'resend-2'),
  ]),
  [WelcomeAlert.ONE_CARD]: Object.freeze([firstLayoutCard('Relecloud Health', 'Product Owner (Patient Apps)', 'one-1')]),
  [WelcomeAlert.TITLE_WITH_AMPERSAND]: Object.freeze([firstLayoutCard('Coho Retail', 'Data & Analytics Lead', 'ent-1')]),
  [WelcomeAlert.TITLE_WITH_NUMBER]: Object.freeze([firstLayoutCard('Margie Travel', 'Head of Delivery 2', 'num-1')]),
  [WelcomeAlert.NO_SALARY]: Object.freeze([firstLayoutCard('Proseware Systems', 'Programme Delivery Lead', 'abs-1')]),
  [WelcomeAlert.SALARY_ABOVE_MINIMUM]: Object.freeze([firstLayoutCard('Wingtip Software', 'Agile Delivery Manager', 'min-1')]),
  [WelcomeAlert.SALARY_DOLLAR_RANGE]: Object.freeze([firstLayoutCard('Lucerne Robotics', 'Head of Engineering', 'usd-1')]),
  [WelcomeAlert.SALARY_EURO_RANGE]: Object.freeze([firstLayoutCard('Tailspin Mobility', 'Engineering Manager', 'eur-1')]),
  [WelcomeAlert.SALARY_STERLING_RANGE]: Object.freeze([firstLayoutCard('Alpine Logistics', 'Senior Product Owner', 'gbr-1', [90_000, 110_000])]),
  [WelcomeAlert.SALARY_STERLING_SINGLE]: Object.freeze([firstLayoutCard('Litware Platforms', 'Scrum Master', 'one-gbp-1', [118_000, 118_000])]),
  [WelcomeAlert.SALARY_STERLING_SINGLE_LATER]: Object.freeze([firstLayoutCard('Litware Platforms', 'Scrum Master', 'one-gbp-2', [125_000, 125_000])]),
});
