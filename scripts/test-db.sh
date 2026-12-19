#!/usr/bin/env bash
# Applies every migration to a scratch database on a plain PostgreSQL server,
# runs the policy tests and loads the seed data.
#
# Uses the standard libpq variables (PGHOST, PGPORT, PGUSER, PGPASSWORD); the
# role needs CREATEDB and CREATEROLE. The scratch database is dropped afterwards.
#
#   PGHOST=localhost PGUSER=postgres scripts/test-db.sh
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DB="debatewise_test_$$"
PSQL=(psql --no-psqlrc --quiet -v ON_ERROR_STOP=1)

cleanup() { "${PSQL[@]}" -d postgres -c "DROP DATABASE IF EXISTS ${DB}" >/dev/null 2>&1 || true; }
trap cleanup EXIT

run_file() {
  local db="$1" file="$2" log
  if ! log="$("${PSQL[@]}" -d "$db" --single-transaction -f "$file" 2>&1 >/dev/null)"; then
    echo "FAILED: ${file#"$ROOT"/}" >&2
    echo "$log" >&2
    exit 1
  fi
}

"${PSQL[@]}" -d postgres -c "CREATE DATABASE ${DB}" >/dev/null
run_file "$DB" "$ROOT/supabase/tests/supabase_stub.sql"
for migration in "$ROOT"/supabase/migrations/*.sql; do
  run_file "$DB" "$migration"
done
echo "Applied $(ls "$ROOT"/supabase/migrations/*.sql | wc -l) migrations"

"${PSQL[@]}" -d "$DB" -f "$ROOT/supabase/tests/security_hardening.test.sql" 2>&1 >/dev/null \
  | sed -n 's/^psql:[^ ]* //; s/^NOTICE:  //p'
status="${PIPESTATUS[0]}"
if [[ "$status" -ne 0 ]]; then
  echo "Policy tests failed" >&2
  exit "$status"
fi

"${PSQL[@]}" -d postgres -c "DROP DATABASE ${DB}" -c "CREATE DATABASE ${DB}" >/dev/null
run_file "$DB" "$ROOT/supabase/tests/supabase_stub.sql"
for migration in "$ROOT"/supabase/migrations/*.sql; do
  run_file "$DB" "$migration"
done
run_file "$DB" "$ROOT/supabase/seed.sql"
summary="$("${PSQL[@]}" -d "$DB" -tA -c "
  SELECT format('%s debates, %s arguments, %s ratings, reputation %s',
    (SELECT count(*) FROM public.debatten),
    (SELECT count(*) FROM public.argumente),
    (SELECT count(*) FROM public.argument_ratings),
    (SELECT sum(reputation_score) FROM public.profiles))")"
expected="5 debates, 9 arguments, 4 ratings, reputation 35"
if [[ "$summary" != "$expected" ]]; then
  echo "Seed check failed: got '$summary', expected '$expected'" >&2
  exit 1
fi
echo "Seed data loaded: $summary"
echo "Database tests passed"
