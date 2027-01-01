# Security Code Scanning Status

Last updated: January 1, 2027

## Current open items from GitHub code scanning

1. `CodeReviewID` (high)
   - Status: **in progress** — branch protection now requires 1 approving review + last-push approval. Waiting for merged PRs with review pattern to satisfy Scorecard.
   - Why open: Scorecard reports not enough merged changesets with review approvals in repository history (`Found 0/8 approved changesets`).
   - What closes it: merge upcoming changes via pull requests with explicit approvals from another reviewer account.
   - SOP: `docs/SOP_CODE_REVIEW_ALERT.md`
   - Tracking issue: [#49](https://github.com/rockywuest/debate-wise-app/issues/49)

2. `CIIBestPracticesID` (low)
   - Status: open
   - Why open: no OpenSSF Best Practices badge project entry exists yet for this repository.
   - What closes it: register the project at [bestpractices.dev](https://www.bestpractices.dev/projects/new) and add the badge to `README.md`.
   - SOP: `docs/SOP_OPENSSF_BADGE_ALERT.md`
   - Tracking issue: [#48](https://github.com/rockywuest/debate-wise-app/issues/48)

## Recently closed / remediating

- `VulnerabilitiesID` (high): reopened after Scorecard detected [GHSA-rfgr-cjwv-66j6](https://github.com/advisories/GHSA-rfgr-cjwv-66j6) / CVE-2026-137201 in nested `semver@6.3.1` (`eslint-plugin-react-hooks` → `@babel/core`). Remediation: npm override pins the v6 line to patched `semver@6.3.2`. Alert closes after this lands on `main` and Scorecard re-runs.
- `FuzzingID` (medium): closed after adding property-based fuzz tests in `src/utils/inputValidation.fuzz.test.ts`.
- Removed unused `calendar.tsx` component and `react-day-picker`/`date-fns` dependencies (April 10, 2026).

## Maintainer checklist to close the remaining structural open items

1. Add at least one trusted second reviewer account (or collaborator).
2. Enforce review-first merges for all feature/security pull requests.
3. Register this repository on OpenSSF Best Practices and add badge link in the README.
4. Re-run Scorecard workflow and confirm all related alerts are closed.

## Direct operating references

- `docs/SOP_CODE_REVIEW_ALERT.md`
- `docs/SOP_OPENSSF_BADGE_ALERT.md`
- `https://github.com/rockywuest/debate-wise-app/issues/49`
- `https://github.com/rockywuest/debate-wise-app/issues/48`
