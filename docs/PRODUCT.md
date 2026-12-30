# Product Brief: Carrier OS

**Decide whether to apply before drafting.** A strong text match can coexist with a restriction that rules out a role. Carrier OS shows both signals and leaves submission to the candidate.

Personal prototype. No commercial deployment or customer outcome is claimed. The following describes the review branch, including changes beyond the December 25 review of `5ad5de6`.

## Human review checkpoints

[Applicant checklist](journey.svg) · [Review branch workflow](https://github.com/poojakira/pooja_carrier-website/blob/855ac000223a69b48e104de8b5c2ce0fae38f958/docs/PRODUCT.md)

A passing document check belongs to the resume and posting that produced it. In the [workspace](../components/CareerOS.tsx), change either input after generating a draft. The draft, check result and PDF-ready state must clear. Repeat while the PDF request is in flight. Its late response must neither start a download nor unlock the tracker. Existing downloads remain on disk.

Prioritize per-role document binding over additional job boards. Matching a PDF to the wrong posting costs the applicant a manual correction and may expose information to the wrong employer. This requires an explicit role selection, reset rules and browser tests. Current review is workspace-wide. Before shared use, require authentication, protected storage, deletion tests and a privacy review of server processing.

In a proposed task study, have applicants evaluate synthetic postings with and without the checklist. A product reviewer should compare median time to a reasoned decision per study round and record missed restrictions divided by all labeled restrictions. Baseline **Not measured**. Set a target after the first round. Investigate every missed restriction before expanding coverage. A faster decision cannot predict interview success.

## Problem

Our working hypothesis is that some job seekers apply to many roles with a generic resume, cannot tell quickly which postings rule them out (citizenship, clearance, no sponsorship), and lose track of what they sent where. Tools that "optimize" resumes can invent achievements, which is harmful to the candidate.

## Personas

| Persona | Need |
| --- | --- |
| Early-career candidate needing future visa sponsorship | Know which postings explicitly exclude them before investing time |
| Experienced candidate changing focus | See which requirements their evidence covers and which it does not |
| Any candidate | Tailor a resume without adding claims they cannot support |

## User journey

1. Paste a master resume (stored locally in the browser).
2. Paste a job description, or load postings from a public job board (Greenhouse, Lever, Ashby, SmartRecruiters and supported Workday sites).
3. See evidence fit, explicit requirements matched and missed, a posting-legitimacy check and the sponsorship language found in the posting.
4. Generate a tailored resume. Review the draft against the original and resolve any blocked facts.
5. Open the official posting to apply. Carrier OS never submits anything.
6. Record what happened locally. Compare stage counts and revisit gaps before choosing the next role. A missing reply alone does not explain why an application stalled.

## Product decisions

### Separate qualification overlap from work authorization

The earlier interface showed percentage-style sponsorship and role estimates. A candidate could interpret a keyword match as a hiring forecast. Hiding the signals would also hide useful restrictions. The review branch shows categories, evidence excerpts where available and uncertainty. These are uncalibrated heuristics.

[The evaluator](../lib/engine.ts) checks restrictive wording before conditional or supportive wording. Ambiguous mentions remain unclear. High confidence describes a rule match, never an employer commitment. Urgency and unusual payment requests prompt further review without authenticating a posting.

For role alignment the evaluator adds 38 base points, up to 32 for overlap with up to 24 posting terms and up to 24 for weighted requirement matches. It considers up to ten requirement sentences. Required items carry weight three and preferred items two. With no extracted requirements it reuses term overlap. Substring matches can overstate skill. With fewer than three terms the alignment label reports insufficient evidence.

A restrictive posting caps the ranking score at 54 and yields “Do not apply” when sponsorship is needed. Changing this preference leaves the role alignment label unchanged. [Regression tests](../tests/engine.test.mjs) cover that separation and conflicting or vague posting language. A recruiter still needs to confirm the actual terms.

### Check source facts before export

[The internal document check](../lib/ats-robot.ts) compares extracted facts, non-bullet headings and month-year dates. Tests introduce a new number, a changed employer and a changed month. Each must trigger an evidence block. Reordering bullets can preserve every token while changing the meaning. Review each statement manually. The [PDF endpoint](../app/api/resume-pdf/route.ts) repeats the checks server-side and returns HTTP 422 on failure. Both versions come from the caller, so the server cannot authenticate the source resume or guarantee external ATS acceptance.

### Keep submission and outcome records separate

The [workspace](../components/CareerOS.tsx) requires review and a PDF-ready flag before moving a tracked role to Applied, Interview or Offer. The flag is shared across the workspace. It does not bind the document to a specific application. The user applies separately and records the outcome. Editing the resume or posting clears the draft, check and PDF status. A future check should bind the reviewed document to a specific role.

### Limit what a posting can establish

[Live adapters](../lib/live-jobs.ts) retrieve public listings, including Workday searches via POST. [Board safeguards](../lib/board-safety.ts) restrict hosts, redirects, time and response size. A fetch time establishes when the response arrived. It cannot establish when the employer last reviewed the job. [Batch imports](../app/api/batch-scan/route.ts) accept user-provided data and restrict links to HTTPS without independently authenticating the employer. Requests must fit both 16 MiB and 10,000 jobs. Load capacity is unmeasured.

Browser state and JSON exports are unencrypted. Resume processing can transmit text to the application server. Use synthetic inputs for shared demonstrations. Before any multi-user rollout, test authentication, tenant separation, retention, deletion and abuse controls.

## Competitive alternatives

| Alternative | Where Carrier OS differs | Where it is weaker |
| --- | --- | --- |
| Commercial resume tailors and job trackers | Checks selected changes to source facts; shows sponsorship blockers from posting text | No account sync, no recruiter data, single user |
| Open-source career-ops workflows | Browser UI with local storage | Fewer integrations |
| Spreadsheet tracking | Requirement extraction and evidence fit | Less flexible |

## Assumptions (not validated)

- Explicit sponsorship language in postings is usually accurate. *Not tested; employers may sponsor without saying so, or the reverse.*
- Keyword and requirement overlap is a useful first filter. *Not tested against interview outcomes.*

## Proposed measures (none measured)

| Measure | Why |
| --- | --- |
| Share of restrictive postings a user would otherwise have applied to | Time saved on roles that exclude them |
| Tailored resumes blocked by the evidence gate, then corrected | Integrity check is working |
| Applications that reach interview, per fit band | Whether fit bands carry signal (needs many users) |

## Known limitations

- **Release evidence** requires a completed workflow at the proposed commit. The December 25 review reported Actions disabled and eight local tests. Later changes expanded the suite. Run `npm ci`, `npm audit --audit-level=moderate`, `npm run typecheck`, `npm test` and `npm run build` on the exact checkout.
- **Live-job accuracy is not verified:** live job-board data depends on third-party APIs that can change or rate-limit.
- **Heuristic, not data-driven:** no hiring outcome or sponsorship history data is used.
- **Single-user, local storage:** no privacy review has been done for any hosted deployment.

Changing the resume, board URL, role filter or sponsorship constraint clears board results. A response that arrives for an earlier selection is discarded. Recheck the role after changing sponsorship preferences. Saved roles are historical snapshots and may need fresh review.
