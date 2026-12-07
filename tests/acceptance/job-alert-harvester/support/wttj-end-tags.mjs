// End-tag shapes an invented Welcome to the Jungle digest can carry (DR-0026: the scanner closes an open tbody when its
// table closes). Each shape is `{ name, apply(html) -> html }` over the HTML of the invented records in fixtures/wttj/,
// and a refused shape also carries the `reason` the scanner gives for it today. The shapes know the card layout of those
// records (an anchor wrapping a table of class es-content-body, whose tbody sits inside outer layout tables) and nothing
// else. No markup here comes from a real digest: every shape drops, duplicates or adds one tag of an invented record.

const CARD_SOURCE = '<a href="https:\\/\\/example\\.invalid\\/ls\\/click[^"]*">\\s*<table class="es-content-body"[\\s\\S]*?<\\/table>\\s*<\\/a>';

const CARD_TABLE_OPEN = /(<table class="es-content-body"[^>]*>\s*)/;
const CARD_TBODY_END = /<\/tbody>(\s*<\/table>)/;
const OUTER_TBODY_END = /<\/tbody>(\s*<\/table>\s*<\/body>)/;

const shape = (name, apply) => Object.freeze({ name, apply });
const refusedShape = (name, reason, apply) => Object.freeze({ name, reason, apply });

/** `change` applied to the first card alone, or to every card. */
const inCards = (which, change) => (html) => {
  let seen = 0;
  return html.replace(new RegExp(CARD_SOURCE, 'g'), (card) => {
    seen += 1;
    return which === 'every' || seen === 1 ? change(card) : card;
  });
};

/** How many cards a digest advertises, counted from its anchors, independently of what the reader makes of them. */
export const cardAnchorCount = (html) => (html.match(/<a href="https:\/\/example\.invalid\/ls\/click[^"]*">/g) ?? []).length;

// ------------------------------------------------- tbody left for its table to close (DR-0026 rules 1 and 4)

/** The first card table's `</tbody>` dropped, so its own `</table>` meets the open tbody: the shape the 2025-11-05 digest has. */
export const cardTbodyEndOmitted = shape('a card table whose </tbody> is omitted', inCards('first', (card) => card.replace(CARD_TBODY_END, '$1')));

/** Every card table's `</tbody>` dropped. */
export const everyCardTbodyEndOmitted = shape('every card table with its </tbody> omitted', inCards('every', (card) => card.replace(CARD_TBODY_END, '$1')));

/** The outer layout table's `</tbody>` dropped, so the same omission sits at the outermost nesting level. */
export const outerTbodyEndOmitted = shape('the outer layout table with its </tbody> omitted', (html) => html.replace(OUTER_TBODY_END, '$1'));

export const TBODY_END_OMITTED = Object.freeze([cardTbodyEndOmitted, everyCardTbodyEndOmitted, outerTbodyEndOmitted]);

// ------------------------------------------- every other omitted end tag stays loud (DR-0026 rule 2)

/** The card row's `</tr>` dropped: the `</tbody>` then meets the open row. */
export const rowEndOmitted = refusedShape('a card row whose </tr> is omitted', 'closing tag </tbody> does not match an open element', inCards('first', (card) => card.replace(/<\/tr>\s*/, '')));

/** The card cell's `</td>` dropped: the `</tr>` then meets the open cell. */
export const cellEndOmitted = refusedShape('a card cell whose </td> is omitted', 'closing tag </tr> does not match an open element', inCards('first', (card) => card.replace(/<\/td>\s*/, '')));

/** A head section added to the card table with its `</thead>` dropped: the `</table>` then meets the open head section. */
export const headSectionEndOmitted = refusedShape(
  'a card table head section whose </thead> is omitted',
  'closing tag </table> does not match an open element',
  inCards('first', (card) => card.replace(CARD_TABLE_OPEN, '$1<thead><tr><td>Top matches for you</td></tr>\n')),
);

/** A foot section added to the card table with its `</tfoot>` dropped: the `</table>` then meets the open foot section. */
export const footSectionEndOmitted = refusedShape(
  'a card table foot section whose </tfoot> is omitted',
  'closing tag </table> does not match an open element',
  inCards('first', (card) => card.replace(/(<\/table>)/, '<tfoot><tr><td>Sent to you by Example Jobs</td></tr>\n$1')),
);

export const OTHER_END_OMITTED = Object.freeze([rowEndOmitted, cellEndOmitted, headSectionEndOmitted, footSectionEndOmitted]);

// ----------------------------------------------------- refusals that stay as they are (DR-0026 rule 3)

/** A second `</tbody>` after the card table's own, with no open tbody left to close. */
export const strayTbodyEnd = refusedShape(
  'a </tbody> with no open tbody',
  'closing tag </tbody> does not match an open element',
  inCards('first', (card) => card.replace(CARD_TBODY_END, '</tbody>\n</tbody>$1')),
);

/** The document cut off while the outer layout table's tbody is still open, so no `</table>` ever arrives for it. */
export const tbodyNeverClosed = refusedShape('a tbody still open at the end of the document', 'element <tbody> is never closed', (html) => html.slice(0, html.lastIndexOf('</tbody>')));

/** The card table's `</tbody>` and its `</table>` both dropped, so the open tbody is met by the card's `</a>`. */
export const cardTableEndAlsoOmitted = refusedShape(
  'an open tbody met by a closing tag that is not its table\'s',
  'closing tag </a> does not match an open element',
  inCards('first', (card) => card.replace(CARD_TBODY_END, '')),
);

/** A mismatch that has nothing to do with table sections: an emphasis end tag closing a strong element. */
export const unrelatedMismatch = refusedShape('an emphasis end tag closing a strong element', 'closing tag </em> does not match an open element', inCards('first', (card) => card.replace('</strong></p>', '</em></p>')));

export const STILL_REFUSED = Object.freeze([strayTbodyEnd, tbodyNeverClosed, cardTableEndAlsoOmitted, unrelatedMismatch]);
