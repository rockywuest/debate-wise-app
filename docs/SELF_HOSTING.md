# Self-Hosting Guide

This guide explains how to run Debate Wise in your own environment.

## 1. Prerequisites

- Node.js 18+
- npm 9+
- A Supabase project you control
- Supabase CLI (recommended)

## 2. Clone and Bootstrap

```bash
git clone https://github.com/rockywuest/debate-wise-app.git
cd debate-wise-app
npm run bootstrap
```

## 3. Configure Environment

```bash
cp .env.example .env
```

Set:

```bash
VITE_SUPABASE_URL="https://your-project-ref.supabase.co"
VITE_SUPABASE_PUBLISHABLE_KEY="your-supabase-anon-key"
```

## 4. Apply Database Migrations

Use your preferred workflow:

- Supabase CLI (`supabase db push`)
- SQL editor in Supabase dashboard (apply migration files in order)

Migration files are in `supabase/migrations`. The frontend relies on the
RPCs and triggers they create (`rate_argument`, `get_my_role`,
`consume_ai_quota`), so deploy migrations before or together with a new
frontend build.

For local development, `supabase db reset` also loads `supabase/seed.sql`
(demo accounts that cannot sign in, debates, arguments and ratings). Never run
the seed file against production.

To test the migrations and row-level security policies without the Supabase
stack, point the standard `PG*` variables at any PostgreSQL 16 server whose
role may create databases and roles:

```bash
PGHOST=localhost PGUSER=postgres PGPASSWORD=postgres npm run test:db
```

## 5. Deploy Edge Functions (Optional, required for AI features)

Deploy functions from `supabase/functions` (shared code lives in
`supabase/functions/_shared`) and set these secrets:

| Secret | Required | Purpose |
| --- | --- | --- |
| `OPENAI_API_KEY` | yes | Key for the chat-completions API |
| `ALLOWED_ORIGINS` | recommended | Comma-separated origins allowed to call the functions from a browser, e.g. `https://debate.example.org`. Unset allows any origin. |
| `OPENAI_MODEL` | no | Model name, default `gpt-4o-mini` |
| `OPENAI_BASE_URL` | no | Any OpenAI-compatible endpoint, default `https://api.openai.com/v1` |

Every function requires a signed-in user and counts calls against a per-user
hourly quota (`public.consume_ai_quota`: 60 analyses, 20 steel-man checks,
10 summaries). Errors are returned as `{ "error": "<code>" }` with codes such
as `unauthorized` (401), `invalid_request` (400), `rate_limited` (429) and
`upstream_invalid_response` (502).

Without edge functions, core discussion features still run, but AI analysis/validation features will be limited.

## 6. Run Local Quality Gate

```bash
npm run check
```

## 7. Start the App

```bash
npm run dev
```

## 8. Production Build

```bash
npm run build
npm run preview
```

## Operational Notes

- Keep database backups enabled in your Supabase project.
- Keep RLS policies enabled for protected tables.
- Review `SECURITY.md` before public deployment.
