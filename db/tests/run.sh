#!/bin/sh
# db/tests/run.sh: build the database twice from nothing, compare, then run every test.
# Usage, from the repo root, against a throwaway container (never the dev or live database):
#   docker run -d --name pragmati-data-test -e POSTGRES_USER=ats -e POSTGRES_PASSWORD=x -e POSTGRES_DB=ats pgvector/pgvector:pg15
#   sh db/tests/run.sh [container]        (default container: pragmati-data-test)
# Prints PASS or FAIL per check and a count. Exit 0 only when every check passes.
set -u
export MSYS_NO_PATHCONV=1
C="${1:-pragmati-data-test}"
PSQL="psql -q -X -U ats -d ats -v ON_ERROR_STOP=1"
docker exec "$C" rm -rf /db
docker cp db "$C":/db >/dev/null || exit 2

build() {
  docker exec "$C" sh -c "cd /db && $PSQL -f schema.sql -f keep.sql \$(ls seed/*.sql | sort | sed 's/^/-f /')" 2>&1
}
snapshot() {
  docker exec "$C" sh -c "pg_dump -U ats -d ats --schema-only --schema=public --schema=keep | grep -v -e '^--' -e 'restrict ' | md5sum | cut -c1-12; \
    $PSQL -tA -c \"SELECT string_agg(t || '=' || n, ' ' ORDER BY t) FROM (SELECT 'clients' t, count(*) n FROM clients UNION ALL SELECT 'units', count(*) FROM units UNION ALL SELECT 'pay_bands', count(*) FROM pay_bands UNION ALL SELECT 'users', count(*) FROM users UNION ALL SELECT 'user_units', count(*) FROM user_units UNION ALL SELECT 'reviewers', count(*) FROM reviewers UNION ALL SELECT 'settings', count(*) FROM settings UNION ALL SELECT 'sources', count(*) FROM sources UNION ALL SELECT 'tags', count(*) FROM tags UNION ALL SELECT 'skill_tags', count(*) FROM skill_tags UNION ALL SELECT 'jobs', count(*) FROM jobs UNION ALL SELECT 'job_texts', count(*) FROM job_texts UNION ALL SELECT 'criteria', count(*) FROM criteria UNION ALL SELECT 'module_data', count(*) FROM module_data UNION ALL SELECT 'event_keys', count(*) FROM event_keys) x\"; \
    $PSQL -tA -c \"SELECT md5(string_agg(j::text, '' ORDER BY j::text)) FROM (SELECT to_jsonb(x) - 'created_at' - 'key_salt' AS j FROM (SELECT * FROM jobs) x UNION ALL SELECT to_jsonb(c) - 'created_at' FROM criteria c UNION ALL SELECT to_jsonb(u) - 'created_at' FROM users u UNION ALL SELECT to_jsonb(s) - 'created_at' FROM settings s) y\""
}

if ! OUT=$(build) || [ -n "$OUT" ]; then echo "$OUT"; echo "FAIL: build 1"; exit 1; fi
S1=$(snapshot) || exit 1
if ! OUT=$(build) || [ -n "$OUT" ]; then echo "$OUT"; echo "FAIL: build 2"; exit 1; fi
S2=$(snapshot) || exit 1
if ! OUT=$(docker exec "$C" sh -c "cd /db && $PSQL \$(ls seed/*.sql | sort | sed 's/^/-f /')" 2>&1); then
  echo "$OUT"; echo "FAIL: seed run twice"; exit 1
fi
S3=$(snapshot) || exit 1
R=$(mktemp)
{
  [ -z "$OUT" ] && echo "PASS: seed runs a second time with no error" || echo "FAIL: seed run twice ($OUT)"
  [ "$S1" = "$S2" ] && echo "PASS: build twice from nothing gives the same schema, seed counts and seed rows" || echo "FAIL: build twice differs"
  [ "$S2" = "$S3" ] && echo "PASS: seed twice on the same schema gives the same rows" || echo "FAIL: seed twice differs"
  echo "INFO: $(echo "$S2" | sed -n 2p)"
  # Notices can carry a full, shortened or absent psql source prefix.
  { docker exec "$C" sh -c "cd /db && $PSQL -f tests/00_setup.sql \$(ls tests/[1-8]*.sql | sort | sed 's/^/-f /') -f tests/99_end.sql >/dev/null" 2>&1 ||
    echo "FAIL: SQL test command exited unsuccessfully"; } |
    awk '{sub(/^.*NOTICE:[[:space:]]*/, "")} /^(PASS|FAIL):|ERROR:|FATAL:|PANIC:|test error/ {print}'
} > "$R"
cat "$R"
P=$(grep -c '^PASS' "$R"); F=$(grep -cE '^FAIL|ERROR:|FATAL:|PANIC:|test error' "$R")
echo "== $P pass, $F fail"
rm -f "$R"
[ "$F" -eq 0 ]
