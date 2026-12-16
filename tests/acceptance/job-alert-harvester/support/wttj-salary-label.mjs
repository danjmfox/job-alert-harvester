// Cards of the existing three-paragraph layout whose emphasis holds a pay line above the location (slice 05, US-05,
// DDD-14: sterling only). Real digests write that line with a label, a colon and a space before the figure
// (`Salary: £100-150K`); the committed fixtures of fixtures/wttj/ use the bare `£NNN-NNNK` form, which real mail never
// sends. This module builds either form over one invented advert, so a test names the pay line and not the markup.
//
// Every card here is invented text dropped into the envelope of an invented record of fixtures/wttj/, reusing
// `aDigestOf` of support/wttj-second-layout.mjs: the one host is example.invalid, and the company, job, tagline and
// location are made up. No markup, wording, figure, link or address from a real message appears here.

import { aDigestOf } from './wttj-second-layout.mjs';

const paragraph = (inner) => `<p style="margin:0;">${inner}</p>`;

/** The invented job these cards advertise. Its location is unlike every committed fixture's, so a reader that took the location from another line could not pass by coincidence. */
export const PAY_ADVERT = Object.freeze({
  company: 'Harbour Lane Freight',
  job: 'Delivery Director (Ports)',
  tagline: 'Scheduling software for coastal ports',
  location: 'Bristol, United Kingdom',
  advertLink: 'https://example.invalid/ls/click?upn=u001.pay-1',
});

/** The label real digests put before the figure, as the reader must come to know it. */
export const SALARY_LABEL = 'Salary: ';

/** A labelled pay line, as a real card writes one. */
export const labelled = (figure) => `${SALARY_LABEL}${figure}`;

/**
 * The three paragraphs of the existing layout for `advert`: the employer, the tagline, then the title, a line break
 * and an emphasis of `payLine` and the location. `payLine` of null leaves the emphasis holding the location alone.
 */
export const payLineParagraphs = ({ advert = PAY_ADVERT, payLine = null } = {}) =>
  Object.freeze([
    paragraph(`<strong>${advert.company}</strong>`),
    paragraph(advert.tagline),
    paragraph(`<strong>${advert.job}</strong><br><em>${payLine === null ? advert.location : `${payLine}<br>${advert.location}`}</em>`),
  ]);

/** A digest whose one card states `payLine` above its location; null states no pay line at all. */
export const aCardStating = (payLine, { advert = PAY_ADVERT, id = 'pay11ne000000001', on = '2026-12-02' } = {}) =>
  aDigestOf(payLineParagraphs({ advert, payLine }), { id, on, subject: `New match: ${advert.job} at ${advert.company}` });
