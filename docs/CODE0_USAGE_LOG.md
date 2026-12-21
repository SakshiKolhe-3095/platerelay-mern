# CodeZero AI Development Usage Log — PlateRelay

This document records AI-assisted development activities,
independent verification and implementation decisions.

## Setup Check

- Status: Setup check, not a development activity.
- Provider: OpenRouter.
- Model: Auto (free).
- Purpose: Verify CodeZero capabilities.
- Prompt: Asked CodeZero to explain its capabilities for
  architecture planning, backend development, frontend
  development, debugging, testing and documentation.
- Result: CodeZero successfully responded with an overview
  of its development assistance capabilities.
- Independent verification: Successful response received.
- Evidence: Screenshot to be added.

## Activity 1: Architecture planning

| Field | Entry |
|---|---|
| Activity | Generated an initial architecture plan for PlateRelay before backend implementation. |
| AI Provider | OpenRouter (Free) |
| Model | Auto (free) |
| Agent | Code-Zero |
| Interaction mode | Asks first |
| AI assistance | Generated proposed server and client folder structures, Mongoose schemas, database indexes, REST API endpoint design, and authentication-related structure. |
| Independent review | Reviewed the proposed architecture against PlateRelay's requirements and considered the design trade-offs before implementation. |
| Design decisions reviewed | Evaluated unrestricted audit metadata, an optional TTL index that could remove historical records, and a minimum quantity of 1 that would prevent fractional quantities. |
| Final outcome | Used the architecture proposal as a planning reference. The application was implemented separately and the backend test suite passed 126 tests. |
| Evidence | `docs/code0/02-architecture-prompt.png`, `docs/code0/03-repo-inspection.png`, and the remaining architecture screenshots in `docs/code0/`. |

#### Activity 2: Security review of the claim logic (read-only)

| Field | Details |
|---|---|
| Provider / model / agent | OpenRouter, Auto (free), Code-Zero, "asks first" mode |
| Prompt | Review `claim.service.js` and `pickupCode.js` for race conditions, authorization gaps and security flaws; no edits, no commands |
| AI assistance | Read the files and their dependencies and reported three findings (a claim race without transactions, an authorization gap on claim, a hardcoded pickup secret) |
| What I verified | Checked each finding against the code and my concurrency tests |
| Outcome | **All three findings rejected as incorrect.** A single-document `findOneAndUpdate` is atomic with or without a transaction (my six-way concurrent claim test confirms it). Any receiver may claim by design, and the route requires the receiver role. The pickup secret is read from an environment variable, not hardcoded. The one valid point, that the audit event is not transactional when the database lacks transactions, was already a documented fallback. No code was changed. |
| Evidence | `docs/code0/activity-2-security-review.md`, screenshot |

#### Activity 3: Tracing the claim flow (read-only)

| Field | Details |
|---|---|
| Provider / model / agent | OpenRouter, Auto (free), Code-Zero |
| Prompt | Trace a receiver clicking "Claim this listing" from the React component to the database and audit event; no edits |
| AI assistance | Listed the full path: `ListingDetail.jsx`, API client and interceptor, route, `authenticate`, `requireRole`, controller, `withTransaction`, `claimListing`, `Listing.activeFilter`, `recordEvent` |
| What I verified | Opened every file it named and followed the call order |
| Outcome | The trace was accurate and matched my implementation. I used it to rehearse explaining the request flow end to end. No code changed. |
| Evidence | `docs/code0/activity-3-claim-trace.md`, screenshot |

#### Activity 4: Unit-test proposal for date helpers (rejected)

| Field | Details |
|---|---|
| Provider / model / agent | OpenRouter, Auto (free), Code-Zero |
| Prompt | Propose Vitest tests for `timeLeft`, `isUrgent` and `effectiveStatus`, including boundary cases; propose only |
| AI assistance | Proposed three test groups |
| What I verified | Read the proposal against `format.js` |
| Outcome | **Not used.** It passed durations to `timeLeft`, which expects an expiry timestamp, so most assertions would be wrong; imports were missing; and its boundary tests depend on a clock captured once. No tests were added. The frontend remains untested, as listed in Known Limitations. |
| Evidence | `docs/code0/activity-4-test-proposal.md` |