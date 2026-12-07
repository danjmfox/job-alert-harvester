---
id: DR-0025
status: accepted
dateCreated: 2026-11-18
domain: job-alert-harvester
refines: DR-0022
relatedTo: [DR-0002, DR-0006, DR-0019]
changelog:
  - date: 2026-11-18
    version: 0.1.0
    note: Drafted after the first real Welcome to the Jungle fetch (dogfood, scratch folder) wedged on its oldest day. Not accepted.
  - date: 2026-12-07
    version: 1.0.0
    note: Accepted by the human, with rule 7 (how a subject term is written into the query) added from the acceptance tests.
---

# A source may narrow its Gmail query by subject

## Context

The fetch lists every message from a source's sender, one UTC day at a time, and a day is recorded as harvested only when every listed message is cached (DR-0022, coverage commit, rules 2 and 3). Each descriptor owns a screen that sets aside a message it cannot read.

Welcome to the Jungle mails more than job alerts. In the first real fetch, on 2025-06-10, the sender had three messages: one job-alert digest, which was read and cached, an onboarding email with the subject "Welcome to the Jungle!", and an application confirmation with the subject "Application Received: Product Operations Manager at Goodnotes". The last two hold no job card, so the screen set both aside. The day stayed uncovered and the fetch stopped with `fetch.message-quarantined`.

Application confirmations will recur for as long as applications are made through the platform. With the fetch as built, the first one after the scheduled `update` runs for every source (release R3) would make `update` exit 1 each morning until someone intervened. The two real digests checked (2025-06-10 and 2026-10-20) both have subjects starting `New match: `.

## Options Considered

### Option A: a descriptor may add a subject term to its Gmail list query (chosen)
- Welcome to the Jungle lists only messages whose subject contains `New match`. LinkedIn has no subject term and its query is unchanged.
- Advantage: non-alert mail is never listed or read, so it is never cached and cannot wedge a day. Application confirmations, which show what was applied for and when, never leave Gmail.
- Disadvantage: if the sender changes the subject, digests stop being listed and nothing says so. The mail stays in Gmail (DR-0022 rule 4), so nothing is lost, but the days read as quiet.

### Option B: the screen gets a third outcome, "not an alert"
- The message is listed and read, then counted as covered and not cached.
- Advantage: no change to what the fetch lists.
- Disadvantage: application confirmations are still listed and fully read on every fetch. It changes the screen's contract (`null` for keep, a reason string for set aside), which DR-0022 rule 3 and the tests built on it rely on. A template change that makes a real digest look like a non-alert is just as silent.
- Verdict: rejected.

### Option C: an operator skip list of message ids
- Advantage: everything stays loud.
- Disadvantage: every new non-alert message wedges its day until the operator acts, which an unattended job cannot tolerate.
- Verdict: rejected.

## Decision

**A descriptor may carry an optional `subject` term. When it does, the list query for that source gains a subject term after the sender term, and nothing else about the fetch changes.**

1. The query becomes `from:<sender> subject:"<term>" after:<epoch> before:<epoch>`. A descriptor with no `subject` gets exactly the query it gets today.
2. Welcome to the Jungle's term is `New match`. LinkedIn has none.
3. The sender probe stays `from:<sender>` with no subject term, so the refusal `gmail.sender-matches-nothing` still means the sender has sent nothing at all.
4. The descriptor's screen is unchanged. A message that matches the subject term but holds no readable card still sets its day aside, so a malformed or restructured digest stays loud.
5. A day is covered when every listed message is cached. Messages the subject term does not select are never listed, so they are neither claimed nor counted in `messageCount`.
6. Non-alert mail from a source is never listed, read or cached.
7. A subject term is written inside the double quotes unchanged. The query builder refuses a term that is blank or contains a double quote, a backslash or a control character, with an error naming `subject`. A blank term is refused rather than read as "no subject", because it would look narrowed and select every message.

## Exceptions

Revisit if:
- Welcome to the Jungle changes its subject so that digests no longer contain `New match`. A run of 0-message days while digests are still arriving is the signal. Check it by running the same fetch with the subject term removed for one recent week, in a scratch folder.
- Gmail's `subject:` term, which matches words anywhere in the subject and not a prefix, selects a message that is not an alert. The screen then sets it aside and the day wedges. In that case the term should be made more specific.
- Gmail gives a backslash in a quoted subject a meaning this record has not checked. Rule 7 refuses it as a precaution. Relax the rule only after testing against Gmail.
- A second source needs the same narrowing. The field is on the descriptor, so it needs no new decision.
