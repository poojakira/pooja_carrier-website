# Product Brief: Carrier OS

*Reviewed December 25, 2026 against `main` (`5ad5de6`). Personal prototype, not commercially released. No users other than the author.*

## Vision

Help a job seeker spend limited time on roles where their real experience is a good match, and prepare honest, tailored applications, while the person stays in control of every submission.

## Problem

Job seekers apply to many roles with a generic resume, cannot tell quickly which postings rule them out (citizenship, clearance, no sponsorship), and lose track of what they sent where. Tools that "optimize" resumes can invent achievements, which is harmful to the candidate.

## Personas

| Persona | Need |
| --- | --- |
| Early-career candidate needing future visa sponsorship | Know which postings explicitly exclude them before investing time |
| Experienced candidate changing focus | See which requirements their evidence covers and which it does not |
| Any candidate | Tailor a resume without adding claims they cannot support |

## User journey

1. Paste a master resume (stored locally in the browser).
2. Paste a job description, or load postings from a public job board (Greenhouse, Lever, Ashby, SmartRecruiters read-only APIs).
3. See evidence fit, explicit requirements matched and missed, a posting-legitimacy check and the sponsorship language found in the posting.
4. Generate a tailored resume. The ATS check **blocks new numerical claims** that were not in the original.
5. Open the official posting to apply. Carrier OS never submits anything.
6. Track the application locally.

## Product decisions

### PD-1 (December 2026) · Show sponsorship and role heuristics as categories, not percentages

- **Problem:** the UI showed "88%" for sponsorship and "N%" for role chance. Both come from fixed rules.
  - Sponsorship is a regex match on posting text that returns 2, 32, 42, 62 or 88.
  - Role chance is a capped formula on keyword overlap.
- **Risk:** a percentage reads as a measured probability. A candidate who needs a visa could rely on "88%" as a statement about the employer, when it only means the posting contains words like "we will sponsor".
- **Options considered:**
  - Keep percentages with more disclaimers.
  - Show categories with their basis.
  - Remove the signals entirely.
- **Decision:** show the category, for example "Explicitly sponsors" or "Hard blocker" for sponsorship, and "Competitive" or "Strong" for role fit. Add the confidence level and the note "from posting text only" or "not a hiring probability". Keep the numeric fields in the API and engine for sorting, so existing behavior and tests are unchanged.
- **Trade-off:**
  - Lost: coarser display, and two roles in the same band look the same.
  - Gained: the display no longer claims a precision the rules don't have.
- **Validation:** new tests confirm that sponsorship is always posting-based and maps to five categories, and that the role heuristic stays between 1 and 45 and always carries a disclaimer.

### PD-2 (historical, October 2026) · Block invented numbers in tailored resumes
The ATS check compares numbers in the tailored resume with the original and blocks new ones (`tests/engine.test.mjs`, "ATS evidence gate blocks newly fabricated numerical achievements").

### PD-3 (historical) · Never submit on the user's behalf
All job-board calls are read-only GETs; "View official job" links to the employer's posting.

## Competitive alternatives

| Alternative | Where Carrier OS differs | Where it is weaker |
| --- | --- | --- |
| Commercial resume tailors and job trackers | Blocks invented achievements; shows sponsorship blockers from posting text | No account sync, no recruiter data, single user |
| Open-source career-ops workflows | Browser UI with local storage | Fewer integrations |
| Spreadsheet tracking | Requirement extraction and evidence fit | Less flexible |

## Assumptions (not validated)

- Explicit sponsorship language in postings is usually accurate. *Not tested; employers may sponsor without saying so, or the reverse.*
- Keyword and requirement overlap is a useful first filter. *Not tested against interview outcomes.*

## Proposed measures (none measured)

| Measure | Why |
| --- | --- |
| Share of "Hard blocker" postings a user would otherwise have applied to | Time saved on roles that exclude them |
| Tailored resumes blocked by the evidence gate, then corrected | Integrity check is working |
| Applications that reach interview, per fit band | Whether fit bands carry signal (needs many users) |

## Known limitations

- **CI is not running:** Actions is disabled in this repository's settings, and two `workflow_dispatch` runs are queued (October 3 and December 24). Results here are local: typecheck, 8 tests and the build pass on Node 22.
- **Live-job accuracy is not verified:** live job-board data depends on third-party APIs that can change or rate-limit.
- **Heuristic, not data-driven:** no hiring outcome or sponsorship history data is used.
- **Single-user, local storage:** no privacy review has been done for any hosted deployment.
