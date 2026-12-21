#### Activity 4: Unit-test proposal for date helpers (rejected)

| Field | Details |
|---|---|
| Provider / model / agent | OpenRouter, Auto (free), Code-Zero |
| Prompt | Propose Vitest tests for `timeLeft`, `isUrgent` and `effectiveStatus`, including boundary cases; propose only |
| AI assistance | Proposed three test groups |
| What I verified | Read the proposal against `format.js` |
| Outcome | **Not used.** It passed durations to `timeLeft`, which expects an expiry timestamp, so most assertions would be wrong; imports were missing; and its boundary tests depend on a clock captured once. No tests were added. The frontend remains untested, as listed in Known Limitations. |
| Evidence | `docs/code0/activity-4-test-proposal.md` |

![Code0 test proposal screenshot](activity-4-test-proposal.png)

## Full Code0 reply

$p = 'docs\code0\activity-4-test-proposal.md'
Add-Content $p ("`n`n![Code0 test proposal screenshot](activity-4-test-proposal.png)`n`n## Full Code0 reply`n`n" + (Get-Clipboard -Raw))
