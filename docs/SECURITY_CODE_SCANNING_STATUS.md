# Security Code Scanning Status

Last updated: January 1, 2027

## Current open items from GitHub code scanning

1. `VulnerabilitiesID` (high)
   - Status: open until Scorecard re-runs on `main`
   - Why open: the latest Scorecard upload on `main` still reports known lockfile vulnerabilities. This branch remediates the packages osv-scanner currently flags (`semver@6.3.1`, `minimatch@11.0.12`, `@isaacs/nonrecursive-glob-match@1.1.0`).
   - What closes it: merge the lockfile remediation to `main`, then re-run Scorecard and confirm the alert is closed. Do not treat the alert as closed before that re-run.

2. `CodeReviewID` (high)
   - Status: open
   - Why open: Scorecard measures approved merge history. The latest result is `Found 0/8 approved changesets`.
   - What closes it: a second human reviewer must approve pull requests before merge, then Scorecard must re-run. See `docs/SOP_CODE_REVIEW_ALERT.md`.
   - SOP: `docs/SOP_CODE_REVIEW_ALERT.md`
   - Tracking issue: [#49](https://github.com/rockywuest/debate-wise-app/issues/49)

3. `CIIBestPracticesID` (low)
   - Status: open
   - Why open: no OpenSSF Best Practices badge project entry exists yet for this repository.
   - What closes it: register the project at [bestpractices.dev](https://www.bestpractices.dev/projects/new) and add the badge to `README.md`.
   - SOP: `docs/SOP_OPENSSF_BADGE_ALERT.md`
   - Tracking issue: [#48](https://github.com/rockywuest/debate-wise-app/issues/48)

## Recently closed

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
