# AGENTS.md

Instructions for AI coding agents and contributors. Details: `README.md`, `CONTRIBUTING.md`.

## Purpose

Open-source AI-assisted debate platform (EN/DE) for structured civic debate. React + Vite + TypeScript
frontend (`src/`), Supabase backend (`supabase/`), Playwright end-to-end tests (`e2e/`).

## Setup

```bash
npm run bootstrap        # scripts/bootstrap.sh
cp .env.example .env     # Supabase credentials
npm run dev
```

## Checks

```bash
npm run check            # lint, i18n, typecheck, test, build, bundle, smoke routes, audit
npm run test:e2e
```

CI (`.github/workflows/ci.yml`): job `quality` (lint, i18n, typecheck, test, build, smoke routes,
prod audit) and job `e2e`; additionally CodeQL.

## Rules

- English for issues, pull requests and docs; user-facing text bilingual (EN + DE).
- TypeScript types instead of `any`; reuse UI primitives in `src/components/ui`.
- Small, focused pull requests; major architecture/governance/security changes start with an RFC.

## Pull requests

- Work on a feature branch, open a pull request against `main`, fill in the PR template.
- CI must be green before merge.

## Never

- Commit `.env`, Supabase keys or personal data.
