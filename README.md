> **READ THIS LICENSE BEFORE USING THIS REPOSITORY.** Owner-controlled new releases are subject to the [proprietary All Rights Reserved LICENSE](LICENSE): copying, modification, and redistribution require written authorization except where law or GitHub's Terms allow. Previously granted MIT rights remain valid for versions covered by that license; see the [historical license](docs/license-history/LICENSE-BEFORE-2026-10-13.txt). Third-party rights remain unaffected.

# Carrier OS

**Carrier OS helps job seekers decide where to spend their time, check what they can substantiate and learn from the outcomes they record.** The candidate submits each application on the employer’s site.

| Decision | What to check | What remains uncertain |
| --- | --- | --- |
| Should I apply? | Compare the posting’s requirements with the master resume. Read restrictive wording before relying on a high fit score. | Posting text may be stale or incomplete. Confirm eligibility and availability with the employer. |
| Can I support the application? | Check edits against the source, resolve evidence warnings and review the PDF before applying. | The internal checks cannot verify employment or predict how an employer screens resumes. |
| What did I learn? | Compare saved roles, applications, interviews and offers. Review where progress stopped. | User-entered statuses can be incomplete. Counts cannot explain a rejection. |

[Product decisions and evidence](docs/PRODUCT.md) · [Run locally](#run-locally) · [Security policy](SECURITY.md)

This single-user prototype combines browser storage with server-side processing. Try the sample data first. Sponsorship and alignment labels are uncalibrated rules. No adoption, hiring benefit or production capacity has been established.

![Is this role worth preparing for?](docs/journey.svg)

## Product rules

1. Human review before send.
2. Evidence over keyword stuffing.
3. No invented experience.
4. Evaluate before spending time tailoring.
5. Restrictive work-authorization language is surfaced early.
6. Posting-legitimacy signals are observations, not accusations.
7. The sample catalog works without employer-board access. Live results depend on third-party sources.

## Run locally

Requirements: Node.js 22 or newer.

1. Clone the repository.
2. Run `npm ci`.
3. Run `npm run typecheck && npm test && npm run build` to check the code and deterministic evaluation guards.
4. Run `npm run dev`, then open http://localhost:3000.

Verification:

- `npm run typecheck`
- `npm test` (sponsorship blockers, uncertain policies, factual-integrity checks)
- `npm run build`

## Architecture

- Next.js App Router
- React 19
- TypeScript
- CSS without a component framework
- route handler for job evaluation
- browser localStorage for prototype user state
- no database required for the first build
- no paid AI or job-provider dependency required

The resume-tailoring engine is profession-agnostic: it derives role language from each job description instead of relying on a hard-coded occupation vocabulary. The code intentionally keeps the first version small enough to audit. Public employer-board adapters and a server-side PDF route are implemented in the prototype. Authentication, encrypted storage, and model-backed drafting remain future work. Their presence in the roadmap is not evidence of a tested production integration.

## Safety and privacy

This prototype stores editable user state in browser localStorage. That makes the current build easy to run and inspect, but it is not the same as an encrypted production data layer. Do not treat the prototype as a production vault for highly sensitive information.

Evaluation, tailoring, document checks and PDF generation can send resume content to the application server. Board requests use external services. Browser storage and exports are unencrypted. Clearing browser data does not remove earlier exports.

The batch API rejects requests over 16 MiB or 10,000 jobs. Both limits apply. Neither measures throughput. The tracker distinguishes an opened link from a user-confirmed application. Its PDF-ready flag is workspace state and cannot establish which document a user sent.

<details>
<summary>Feature reference</summary>

- a public landing page;
- local-first master resume editing;
- a Resume Tweaker with job-specific rewriting, ATS alignment, impact/concise modes, protected-fact checks, exact before/after edits, and unresolved-gap warnings;
- deterministic readiness scoring across completeness, impact, clarity, and keyword breadth;
- job-description evaluation with evidence overlap;
- explicit-requirement extraction and weighting;
- work-authorization and sponsorship-language review;
- posting excerpts and sponsorship categories for recruiter follow-up,
- role alignment categories and matched terms for human review,
- conservative posting-legitimacy observations;
- live public employer-board ingestion for Greenhouse, Lever, Ashby, SmartRecruiters, and supported public Workday career sites, with server-side host allowlisting, source timestamps, official apply links, resume fit, role alignment, and sponsorship signals;
- a demo job discovery catalog as an offline/fallback path;
- application-kit planning for resume, cover letter, recruiter note, and follow-up;
- human review before the candidate applies externally;
- a local application pipeline with Saved, Applied, Interview, Offer, and Rejected states;
- a review gate: live roles must be explicitly reviewed before they can be marked Applied/Interview/Offer;
- a visible lifecycle rail: Resume → Understood → Matched → Tailored → ATS Recheck → PDF Ready → User Applies → Tracked → Updates;
- user-selected role targeting: one role or comma-separated target roles drive live discovery and matching;
- an ATS Robot recheck gate that blocks PDF generation when a blocking check or score threshold fails;
- server-side PDF generation that independently re-runs the ATS gate before releasing the file;
- a two-pass bulk-scan API with a 10,000-job input count ceiling for dedupe, role filtering, fit scoring, sponsorship-language analysis, and prioritization; the ceiling is not a verified production-throughput guarantee;
- an application audit trail that distinguishes saved, reviewed, official-application opened, user-confirmed status changes, and removed events;
- a STAR plus Reflection interview story bank;
- pipeline analytics and funnel interpretation;
- local profile preferences;
- responsive desktop and mobile UI.

</details>

## Attribution

The historical repository name is `pooja_carrier-website`. This independent implementation draws workflow ideas from [Career Ops](https://github.com/career-ops-hq/career-ops) and the public Aspirely pages. It includes no Aspirely proprietary code, assets, logos or customer data.

Aspirely public product pages:
https://aspirely.me/

See THIRD_PARTY_NOTICES.md for details. For supported reporting and security limits, see [SECURITY.md](SECURITY.md).

## Next production steps

The recommended next layer is:

- real authentication and encrypted profile storage;
- validate the existing Greenhouse, Lever, Ashby, SmartRecruiters, and Workday adapters against current official employer sources before expanding feed coverage;
- role freshness and canonical employer-link verification;
- recruiter and hiring-manager research;
- document upload and parsing;
- model-backed drafting with evidence-grounding checks;
- rendering and accessibility checks for generated PDFs;
- scheduled job scans;
- email/calendar follow-up integrations;
- broaden evaluation-engine tests to cover adversarial job descriptions, API integration, and input-boundary cases;
- end-to-end browser tests;
- deployment hardening and observability.


## Verification status - October 9, 2026

See [evidence and limitations](docs/VERIFICATION_STATUS_2026-10-09.md). Passing CI at a dated commit or a preview deployment does not certify all source, security controls or operational claims.


Maintenance checks and their limits are recorded in [the October 9 fix verification](docs/FIX_VERIFICATION_2026-10-09.md).

## CI and scoring evidence boundary (October 9, 2026)

GitHub Actions was reported disabled in the repository's October 9 verification record. The committed `.github/workflows/ci.yml` contains Node.js 22 installation, type-checking and build steps, but successful local Node.js 24 results do **not** prove a hosted Node.js 22 run for the current commit. The workflow can be manually dispatched after GitHub Actions is enabled by the repository administrator. The candidate workflow includes `npm test` along with type-checking and build. That workflow configuration is not evidence of a completed hosted CI run. **These tests have not been confirmed by a completed hosted run**, so activation, branch rules, API/browser acceptance checks, and a passing run at the final commit must still be checked before claiming CI is green.

## API boundaries

Evaluation, tailoring, ATS recheck and PDF requests accept JSON objects up to 1 MiB. Each résumé or job description is limited to 100,000 UTF-16 code units, and the suggested filename to 255. Batch imports have separate limits.

Board requests use approved HTTPS hosts, reject redirects and cap each response at 5 MiB and eight seconds. Custom employer domains are excluded from live results. The request budget is shared within one server process and resets on restart. A shared deployment needs separate abuse controls. Browser storage and JSON exports contain unencrypted personal data. Deletion clears this app’s saved entries in the current browser. It cannot erase earlier exports.
