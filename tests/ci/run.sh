#!/usr/bin/env bash
# Run from the repository root against a fresh, disposable CI service only.
set -euo pipefail
shopt -s globstar nullglob
suite=${1:-}
case "$suite" in
  database|integration|e2e|t4) ;;
  *) echo 'Usage: bash tests/ci/run.sh database|integration|e2e|t4' >&2; exit 2 ;;
esac

db() {
  MYSQL_PWD=local_ci_only mysql --no-defaults --protocol=TCP -h 127.0.0.1 -P 13306 \
    -u crm_ci --default-character-set=utf8mb4 --batch --skip-column-names crm_ci "$@"
}

# Never reset an existing schema. Each job starts its own MySQL service.
ready=$(db -e "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE()")
if [[ "$ready" != 0 ]]; then
  echo 'Expected an empty crm_ci on port 13306.' >&2
  exit 1
fi
db -e "ALTER DATABASE crm_ci CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"

sql_test() {
  local file=$1 expected=${2:-} result
  echo "Running $file"
  result=$(db < "$file")
  printf '%s\n' "$result"
  if [[ -n "$expected" ]] && ! grep -Fxq "$expected" <<< "$result"; then
    echo "Missing expected result in $file" >&2
    exit 1
  fi
}

db < database/01_admins_users.sql
db < database/02_customers.sql
if [[ "$suite" == database ]]; then
  # The customer checks must run before the child tables exist.
  sql_test database/tests/02_customers.test.sql $'3\t2\t1\t3\t0'
fi
db < database/03_orders_activities.sql

if [[ "$suite" == database ]]; then
  sql_test database/tests/03_orders_activities.test.sql $'PASS\t6\t1\t5\t1\t15'
  sql_test database/tests/04_integration.test.sql $'PASS\t12\t5\t14\t8'
  for file in database/tests/**/*.test.sql; do
    case "$file" in
      database/tests/02_customers.test.sql|database/tests/03_orders_activities.test.sql|database/tests/04_integration.test.sql) continue ;;
    esac
    sql_test "$file"
  done
  exit 0
fi

# Configure only a temporary copy. The lecturer's db.php stays untouched.
work=$(mktemp -d)
api="$work/final-api"
cp -R final-api "$api"
sed -i -e "s/'port' => 3306/'port' => 13306/" \
       -e "s/'name' => 'final_course'/'name' => 'crm_ci'/" \
       -e "s/'username' => 'root'/'username' => 'crm_ci'/" \
       -e "s/'password' => ''/'password' => 'local_ci_only'/" "$api/app/common/db.php"
for value in "'port' => 13306" "'name' => 'crm_ci'" "'username' => 'crm_ci'" "'password' => 'local_ci_only'"; do
  grep -Fq "$value" "$api/app/common/db.php" || { echo 'Unexpected db.php configuration' >&2; exit 1; }
done

marker=$(php -r 'echo bin2hex(random_bytes(24));')
db -e "CREATE TABLE test_db_marker (id INT PRIMARY KEY, marker CHAR(48) NOT NULL);
       INSERT INTO test_db_marker VALUES (1, '$marker')"
export SMTP_HOST=127.0.0.1 SMTP_PORT=1025 MAILPIT_URL=http://127.0.0.1:8025
unset CRM_TEST_BASE_URL CRM_TEST_DB_MARKER CRM_RUN_DB_TESTS
if [[ "$suite" == t4 ]]; then
  export T4_API_DIR="$api" CRM_TEST_DB_MARKER="$marker" CRM_RUN_DB_TESTS=1
  exec bash tests/t4/run.sh
fi
php -S 127.0.0.1:8000 -t "$api" >"$work/server.log" 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true; wait "$pid" 2>/dev/null || true' EXIT
status=$(curl -sS --retry 8 --retry-connrefused --retry-delay 1 --max-time 5 \
  -o /dev/null -w '%{http_code}' http://127.0.0.1:8000/app/controller/session.php)
kill -0 "$pid"
[[ "$status" == 401 ]] || { echo "Expected guest HTTP 401, got $status" >&2; exit 1; }

if [[ "$suite" == integration ]]; then
  python3 tests/ci/mailpit.py
  test -s "$api/tests/auth_session_test.php"
  test -s "$api/tests/logout_home_test.php"
  for file in "$api"/tests/**/*_test.php; do
    echo "Running ${file#"$api"/}"
    test -s "$file"
    CRM_RUN_DB_TESTS=1 CRM_TEST_DB_MARKER="$marker" php "$file" | tee "$work/integration.txt"
    case "$file" in
      "$api/tests/auth_session_test.php") minimum=11 ;;
      "$api/tests/logout_home_test.php") minimum=6 ;;
      *) continue ;;
    esac
    for ((i=1; i<=minimum; i++)); do
      grep -Fq "[PASS] $i. " "$work/integration.txt" || {
        echo "Missing integration check $i in $(basename "$file")" >&2
        exit 1
      }
    done
  done
else
  cd tests
  test -s t2/t2.spec.js
  VITE_API_BASE_URL=http://127.0.0.1:8000/app/controller/ npm run test:t2
fi
