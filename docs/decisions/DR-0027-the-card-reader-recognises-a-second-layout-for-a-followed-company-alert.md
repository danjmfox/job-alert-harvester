---
id: DR-0027
status: accepted
dateCreated: 2026-12-07
domain: job-alert-harvester
refines: DR-0021
relatedTo: [DR-0022, DR-0025, DR-0026]
changelog:
  - date: 2026-12-07
    version: 0.1.0
    note: Drafted after a long Welcome to the Jungle fetch in a scratch folder stopped on a digest whose cards use a layout the reader does not know. Not accepted.
  - date: 2026-12-07
    version: 1.0.0
    note: Accepted by the human on 2026-12-07 as drafted.
  - date: 2026-12-07
    version: 1.0.1
    note: Rule 5 states the changed refusal wording and the replacement of tests that pin the old wording, at the human's request.
---

# The card reader recognises a second layout, for a followed company's new-job alert

## Context

The Welcome to the Jungle card reader (`src/core/parse-wttj.mjs`) finds each card's fields by fixed position and refuses a card that deviates (DR-0021). A card is an anchor holding three paragraphs: the company, the tagline, and the title followed by a line break and an emphasised line with the location (and, when shown, a salary line before it).

A long fetch run in a scratch folder on 2026-12-07 stopped on a message sent on 2025-11-05 at 17:38 UTC, with the reason "card 1 has 4 paragraphs, expected 3". The message is a different kind of email from the daily digest. It announces that a followed company has just posted a job and carries one card. Its subject still starts "New match:", so the subject filter of DR-0025 selects it. The 118 digests fetched before it, 273 cards in all, use only the three-paragraph layout.

The card in the new kind of email holds four paragraphs, in this order: the job title (which can include a bracketed part) followed by a line break; the company; the tagline, then a line break and an empty emphasised element; and the location, in an emphasised element. It shows no salary.

Accepting four paragraphs under the existing positions would put the title in the company field and the company in the tagline, and write wrong rows to the Sheet without any error. The refusal is correct today. The cost is that the fetch stops on the day, and once release R3 runs `update` for every source, `update` would exit 1 each morning.

## Options Considered

### Option A: recognise the second layout as an exact, separate shape (chosen)
- A card is read by the layout whose shape it matches exactly. Anything else is refused as today.
- Advantage: fields come from known positions, so a wrong field assignment cannot happen quietly. A third layout still stops the fetch.
- Disadvantage: each new layout needs a decision and a code change.

### Option B: find the fields by their content, not by position
- Advantage: copes with reordered cards.
- Disadvantage: a heuristic can put a tagline in the title field with no error. DR-0021 chose to refuse what it does not know for this reason.
- Verdict: rejected.

### Option C: leave the refusal and skip those messages
- Advantage: no change to the reader.
- Disadvantage: the day stays uncovered and the fetch cannot get past it. Skipping needs a way to tell the loop to ignore a message, which DR-0022 deliberately avoided.
- Verdict: rejected.

## Decision

**The card reader reads a card by the layout it matches exactly, and recognises one new layout beside the existing one.**

1. Layout 1 is the existing shape: three paragraphs, read as now. Its behaviour does not change.
2. Layout 2 is a card with exactly four paragraphs, in this shape:
   - paragraph 1: a `strong` element holding the title, followed by a line break;
   - paragraph 2: a `strong` element holding the company;
   - paragraph 3: the tagline as text, a line break, and an `em` element holding no text;
   - paragraph 4: an `em` element holding exactly one line of text, the location.
3. A layout 2 card has no salary. Its salary fields stay empty.
4. A layout 2 card whose paragraph 3 `em` holds any text is refused, with a reason that names the card. That is a shape the project has not seen, and the empty element may be where a salary appears.
5. A card that matches neither layout is refused. The paragraph-count refusal changes from "card 1 has 5 paragraphs, expected 3" to "card 1 has 5 paragraphs, expected 3 or 4". Existing tests that pin the old wording are replaced with the new wording in the same change, and no other assertion in them is altered.
6. The row for a layout 2 card has the same fields as a layout 1 row. The title is the whole text of the `strong` element in paragraph 1, bracketed part included. The deduplication key is built from the company, title and location as for layout 1.

## Exceptions

Revisit if:
- A third card layout appears. Weigh Option B again, or adopt a library, against DR-0021 rule 4.
- A layout 2 card shows a salary. Rule 4 refuses it, which stops the fetch until the salary position is known.
- The company in paragraph 2 turns out not to be the company. This was inferred from one real card whose second paragraph has the same length as the company named in its subject line, and from the description of the card as displayed.
