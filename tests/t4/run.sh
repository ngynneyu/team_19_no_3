#!/usr/bin/env bash
# Invoked only by tests/ci/run.sh after seeding an empty CI schema.
set -euo pipefail
api=${T4_API_DIR:?}
work=$(dirname "$api")
export TZ=Asia/Ho_Chi_Minh APP_URL=http://127.0.0.1:8000
unset T4_LIST
export T4_CLOCK="$work/clock"
echo '2030-01-02 12:00:00' > "$T4_CLOCK"
clocklib=$(dpkg -L libfaketime | grep '/libfaketime.so.1$')
test -f "$clocklib"
# Freeze PHP and MySQL NOW() together on the clock server only.
sed -i '/^    return \$connection;$/i\    if (getenv("T4_FREEZE")) $connection->exec("SET timestamp=" . time());' "$api/app/common/db.php"
mkdir -p "$api/web/avatar"
cat > "$api/t4-ready.php" <<'PHP'
<?php
require __DIR__.'/app/common/db.php';
$row = db()->query("SELECT marker, NOW() AS t FROM test_db_marker WHERE id=1")->fetch();
echo json_encode([hash('sha256', $row['marker']), date('Y-m-d H:i:s'), $row['t']]);
PHP
pids=()
stop_servers() {
  for pid in "${pids[@]}"; do
    kill "$pid" 2>/dev/null || true
    wait "$pid" 2>/dev/null || true
  done
}
trap stop_servers EXIT
server() {
  local port=$1
  shift
  env -u CRM_TEST_DB_MARKER -u CRM_RUN_DB_TESTS "$@" php -d date.timezone=Asia/Ho_Chi_Minh \
    -d upload_max_filesize=4M -d post_max_size=8M -S "127.0.0.1:$port" -t "$api" \
    > >(sed -E 's/\?[^[:space:]]*/?[redacted]/g' >"$work/php-$port.log") 2>&1 &
  pids+=("$!")
}
server 8000
server 8001
server 8002 SMTP_PORT=1
server 8003 LD_PRELOAD="$clocklib" FAKETIME_TIMESTAMP_FILE="$T4_CLOCK" FAKETIME_NO_CACHE=1 FAKETIME_DONT_FAKE_MONOTONIC=1 T4_FREEZE=1
for port in 8000 8001 8002 8003; do
  curl --retry 5 --retry-connrefused --retry-delay 1 -fsS --max-time 5 -o /dev/null "http://127.0.0.1:$port/t4-ready.php"
done
for pid in "${pids[@]}"; do kill -0 "$pid"; done
export VITE_API_BASE_URL=http://127.0.0.1:8000/app/controller/
cd tests
node t4/check.mjs
npm run test:t4
