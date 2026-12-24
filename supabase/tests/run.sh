#!/usr/bin/env bash
# 임시 DB 에 모든 마이그레이션을 순서대로 적용하고 권한 테스트를 돌린다. 운영 DB 에는 접속하지 않는다.
set -euo pipefail
cd "$(dirname "$0")/.."

container=$(docker run -d --rm -e POSTGRES_PASSWORD=test pgvector/pgvector:pg17)
trap 'docker stop -t 1 "$container" >/dev/null' EXIT
run_sql() { docker exec -i "$container" psql -q -U postgres -v ON_ERROR_STOP=1 >/dev/null; }

ready=false
for _ in $(seq 60); do
  # 초기화용 임시 서버는 TCP 를 열지 않으므로 127.0.0.1 로 확인한다.
  if docker exec "$container" pg_isready -q -h 127.0.0.1 -U postgres; then ready=true; break; fi
  sleep 0.5
done
if [ "$ready" != true ]; then echo "임시 DB 가 시작되지 않았습니다." >&2; exit 1; fi

run_sql < tests/auth_stub.sql
for migration in migrations/*.sql; do
  echo "적용: $migration"
  run_sql < "$migration"
done
for sql_test in tests/balance_rls.sql tests/legacy_writes.sql; do
  echo "테스트: $sql_test"
  run_sql < "$sql_test"
done
echo "DB 권한 테스트 통과"
