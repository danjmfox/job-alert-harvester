// PURE. Reads a Welcome to the Jungle job-alert digest into one raw row per card, or refuses (DR-0021).
// The card is an anchor wrapping a table of class es-content-body, read by the layout it matches exactly (DR-0027).
// Layout 1, three paragraphs: 1 the employer, 2 the tagline, 3 the title, a line break, and an em of [salary,] location.
// Layout 2, four paragraphs: 1 the title and a line break, 2 the company, 3 the tagline and an empty em, 4 the em of the location; no salary.
// The card link is an opaque click-tracking URL: it is stored, never requested.

import { scanHtml } from './html-scan.mjs';
import { fuzzyKey } from './dedup.mjs';
import { refuseMessage } from './sources/refusal.mjs';

const CARD_TABLE_CLASS = 'es-content-body';
const WHITESPACE_RUN = /\s+/g;
const STERLING_THOUSANDS = /^(?:Salary: )?£(\d+)(?:-(\d+))?K$/;

const elementsIn = (node) => (typeof node === 'string' ? [] : node.children.filter((child) => typeof child !== 'string'));
const descendantsIn = (node) => elementsIn(node).flatMap((child) => [child, ...descendantsIn(child)]);
const named = (tag) => (element) => element.tag === tag;
const hasClass = (name) => (element) => (element.attributes.class ?? '').split(WHITESPACE_RUN).includes(name);
const tidy = (text) => text.replace(WHITESPACE_RUN, ' ').trim();

const textOf = (node) => (typeof node === 'string' ? node : node.children.map(textOf).join(''));

/** The anchor-wrapped card tables, in document order. */
const cardAnchorsIn = (root) =>
  descendantsIn(root).filter((element) => element.tag === 'a' && elementsIn(element).some((child) => child.tag === 'table' && hasClass(CARD_TABLE_CLASS)(child)));

/** An element's children split into lines at each line break, each line's text tidied. */
const linesOf = (element) =>
  element.children
    .reduce((lines, child) => (child.tag === 'br' ? [...lines, ''] : [...lines.slice(0, -1), lines.at(-1) + textOf(child)]), [''])
    .map(tidy);

/** A sterling salary line, £NNNK or £NNN-NNNK under the exact case-sensitive label `Salary: ` or bare, as annual pounds; any other line states no figure we read. */
const sterlingSalaryIn = (line) => {
  const match = STERLING_THOUSANDS.exec(line ?? '');
  if (!match) return { min: null, max: null };
  const [, low, high = low] = match;
  return { min: Number(low) * 1000, max: Number(high) * 1000 };
};

const needed = (value, what, position) => value || refuseMessage(`card ${position} has no ${what}`);

const unmatched = (position, detail) => refuseMessage(`card ${position} does not match the four-paragraph layout: ${detail}`);

const strongTextIn = (paragraph) => tidy(textOf(descendantsIn(paragraph).find(named('strong')) ?? ''));
const emphasisIn = (paragraph) => descendantsIn(paragraph).find(named('em'));

const rowOf = ({ company, title, location, href, salary }) => ({
  dedupKey: fuzzyKey('wttj', company, title, location),
  title,
  company,
  location,
  advertLink: href,
  minSalary: salary.min,
  maxSalary: salary.max,
});

/** Layout 1 (DR-0021): the employer, the tagline, then the title, a line break and an em of [salary,] location. */
function readThreeParagraphCard(paragraphs, href, position) {
  const [employerParagraph, , titleParagraph] = paragraphs;
  const company = needed(strongTextIn(employerParagraph), 'employer', position);
  const title = needed(strongTextIn(titleParagraph), 'title', position);
  const emphasis = emphasisIn(titleParagraph);
  const lines = emphasis ? linesOf(emphasis) : [];
  if (lines.length < 1 || lines.length > 2) refuseMessage(`card ${position} has ${lines.length} detail lines, expected 1 or 2`);
  const location = needed(lines.at(-1), 'location', position);
  return rowOf({ company, title, location, href, salary: sterlingSalaryIn(lines.length === 2 ? lines[0] : null) });
}

/** Layout 2 (DR-0027 rule 2): the title and a line break, the company, the tagline with an empty em, the location emphasised. No salary (rule 3). */
function readFourParagraphCard(paragraphs, href, position) {
  const [titleParagraph, companyParagraph, taglineParagraph, locationParagraph] = paragraphs;
  if (!elementsIn(titleParagraph).some(named('br'))) unmatched(position, 'no line break after the first paragraph');
  const taglineEmphasis = emphasisIn(taglineParagraph);
  if (taglineEmphasis === undefined) unmatched(position, 'no emphasis in the third paragraph');
  if (tidy(textOf(taglineEmphasis)) !== '') unmatched(position, 'text in the third paragraph\'s emphasis');
  const title = needed(strongTextIn(titleParagraph), 'title', position);
  const company = needed(strongTextIn(companyParagraph), 'employer', position);
  const locationEmphasis = emphasisIn(locationParagraph);
  if (locationEmphasis === undefined) unmatched(position, 'no emphasis in the fourth paragraph');
  const locationLines = linesOf(locationEmphasis);
  if (locationLines.length !== 1) unmatched(position, `${locationLines.length} lines in the fourth paragraph's emphasis, expected 1`);
  const location = needed(locationLines[0], 'location', position);
  return rowOf({ company, title, location, href, salary: { min: null, max: null } });
}

function readCard(anchor, position) {
  const href = needed(anchor.attributes.href, 'link', position);
  const paragraphs = descendantsIn(anchor).filter(named('p'));
  if (paragraphs.length === 3) return readThreeParagraphCard(paragraphs, href, position);
  if (paragraphs.length === 4) return readFourParagraphCard(paragraphs, href, position);
  return refuseMessage(`card ${position} has ${paragraphs.length} paragraphs, expected 3 or 4`);
}

/** One message -> the raw rows its cards advertise. Refuses a message it cannot read in full. */
export function extractWelcomeJobs(message) {
  if (typeof message.htmlBody !== 'string') refuseMessage('the message has no HTML part');
  const scan = scanHtml(message.htmlBody);
  if (!scan.ok) refuseMessage(scan.reason);

  const anchors = cardAnchorsIn(scan.root);
  if (anchors.length === 0) refuseMessage('the message holds no job card');

  return anchors.map((anchor, index) => ({
    ...readCard(anchor, index + 1),
    rate: null,
    searchTerm: null,
    seenAt: message.date,
    messageId: message.id,
    sender: message.sender,
  }));
}
