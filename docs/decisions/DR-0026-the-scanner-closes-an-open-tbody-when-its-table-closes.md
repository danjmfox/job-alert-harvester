---
id: DR-0026
status: accepted
dateCreated: 2026-12-07
domain: job-alert-harvester
refines: DR-0021
relatedTo: [DR-0019, DR-0022, DR-0025]
changelog:
  - date: 2026-12-07
    version: 1.0.0
    note: Drafted and accepted by the human on 2026-12-07 (narrow option) after a long Welcome to the Jungle fetch in a scratch folder stopped on a digest the scanner refused.
---

# The scanner closes an open `tbody` when its table closes

## Context

The small in-repo HTML scanner (`src/core/html-scan.mjs`, DR-0021) refuses any document whose closing tags do not match its open elements. DR-0021 rule 4 named a trigger to revisit: the first scanner defect found in dogfood.

That trigger has fired. A long fetch of Welcome to the Jungle mail, run in a scratch folder on 2026-12-07, stopped on a digest sent on 2025-11-05 at 17:38 UTC. Its single `<tbody>` element has no `</tbody>`, so the later `</table>` meets an open `tbody` and the scanner refuses with "closing tag </table> does not match an open element". A digest sent earlier that day closes its `tbody` and reads fine. The fetch then stopped on a second digest, around 2025-11-07, with the same reason. It was not examined further, so it is assumed to have the same cause.

HTML allows the end tag of `tbody` to be left out when the table closes, so the digest is valid HTML and the scanner is stricter than HTML. A refused digest sets its day aside (DR-0022 rules 2 and 3), so the fetch stops and the scheduled `update` would exit 1 every morning once release R3 runs it for every source.

## Options Considered

### Option A: close an open `tbody` when its table closes, and nothing else (chosen)
- Advantage: fixes the one defect seen, follows the HTML rule for that element, and leaves every other layout change loud.
- Disadvantage: the next omitted end tag of another kind stops the fetch again.

### Option B: treat every optional end tag as implied (`tr`, `td`, `th`, `thead`, `tfoot` as well)
- Advantage: prevents the next variant of the same kind.
- Disadvantage: loosens the scanner on one data point and could hide a real layout break inside a card.
- Verdict: rejected for now.

### Option C: replace the scanner with a library such as `parse5`
- Advantage: correct on malformed HTML.
- Disadvantage: the cost DR-0021 named is unchanged: a second runtime dependency in a process that holds Gmail and Sheets credentials. One missing rule does not justify it.
- Verdict: rejected for now.

## Decision

**When a `</table>` arrives while a `tbody` is the innermost open element, the scanner closes the `tbody` and then the table. Nothing else about the scanner changes.**

1. The tree produced for a document with the `tbody` end tag omitted is identical to the tree produced for the same document with `</tbody>` present, so the card reader needs no change.
2. The rule covers `tbody` closed by its own table's end tag. No other element and no other closing tag is closed implicitly.
3. A `</tbody>` with no open `tbody`, a `tbody` still open at the end of the document, and every other mismatch are refused as before.
4. DR-0021 rule 4 is answered: the first dogfood defect is handled by this rule, and the scanner stays in `src/core` with no new dependency.

## Exceptions

Revisit if:
- Another omitted end tag appears in a real digest. Weigh Option B, or Option C, against DR-0021 rule 4 again.
- A digest that reads cleanly under this rule shows a wrong card in the Sheet.
