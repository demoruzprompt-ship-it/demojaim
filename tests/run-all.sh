#!/bin/bash
# Regresi penuh pada DB tempatan BAHARU: reset state, mula pelayan + mock, jalankan semua fasa dan pentest.
# Guna: bash tests/run-all.sh   (perlu .dev.vars dengan nilai mock; lihat docs/DEPLOY.md seksyen "Ujian tempatan")
set -u
cd "$(dirname "$0")/.."
LOG=${TMPDIR:-/tmp}/etakmir-test; mkdir -p "$LOG"
pkill -f "wrangler dev" 2>/dev/null; pkill -f mock-google 2>/dev/null; pkill -f mock-bayarcash 2>/dev/null; pkill -f mock-email 2>/dev/null; sleep 1
rm -rf .wrangler/state
for f in db/schema.sql db/seed.sql tests/fixtures/members-ujian.sql; do npx wrangler d1 execute etakmir --local --file "$f" >/dev/null 2>&1 || { echo "Gagal muat $f"; exit 1; }; done
node tests/mock-google.mjs > "$LOG/mock.log" 2>&1 & G=$!
node tests/mock-bayarcash.mjs > "$LOG/mockbc.log" 2>&1 & M=$!
node tests/mock-email.mjs > "$LOG/mockem.log" 2>&1 & E=$!
npx wrangler dev --local --port 8787 --ip 127.0.0.1 --test-scheduled > "$LOG/wrangler.log" 2>&1 & W=$!
trap 'kill $G $M $E $W 2>/dev/null; pkill -f "wrangler dev" 2>/dev/null' EXIT
for i in $(seq 1 60); do curl -s http://127.0.0.1:8787/api/health >/dev/null && break; sleep 1; done
FAIL=0
for t in google fasa0 fasa1 fasa2 fasa3 fasa4 fasa5 fasa6 fasa7 fasa8 fasa9 laman drive emel; do
  f=tests/$t.test.mjs
  out=$(node "$f" 2>&1); rc=$?
  if [ $rc -eq 0 ]; then echo "LULUS  $t: $(echo "$out" | grep -E '^LULUS' | tail -1)"; else echo "GAGAL  $t"; echo "$out" | head -25; FAIL=1; fi
done
# Suite Gmail: mulakan semula wrangler TANPA EMAIL_PROVIDER (Gmail ialah penyedia lalai bila tiada secret emel).
kill $W 2>/dev/null; pkill -f "wrangler dev" 2>/dev/null; sleep 2
npx wrangler dev --local --port 8787 --ip 127.0.0.1 --test-scheduled --var EMAIL_PROVIDER: > "$LOG/wrangler2.log" 2>&1 & W=$!
for i in $(seq 1 60); do curl -s http://127.0.0.1:8787/api/health >/dev/null && break; sleep 1; done
out=$(node tests/gmail.test.mjs 2>&1); rc=$?
if [ $rc -eq 0 ]; then echo "LULUS  gmail: $(echo "$out" | grep -E '^LULUS' | tail -1)"; else echo "GAGAL  gmail"; echo "$out" | head -25; FAIL=1; fi
out=$(node tests/pentest.mjs 2>&1) && echo "LULUS  pentest: $(echo "$out" | tail -1)" || { echo "GAGAL  pentest"; echo "$out" | tail -15; FAIL=1; }
out=$(node tests/demo.test.mjs biasa 2>&1) && echo "LULUS  demo-biasa: $(echo "$out" | grep -E '^LULUS' | tail -1)" || { echo "GAGAL  demo-biasa"; echo "$out" | head -15; FAIL=1; }
# Mod demo: Worker berasingan dengan DEMO_MODE=1 dan DB kosong sendiri (mula sendiri daripada snapshot).
kill $W 2>/dev/null; pkill -f "wrangler dev" 2>/dev/null; sleep 2
rm -rf "$LOG/demo-state"
npx wrangler dev --local --port 8797 --ip 127.0.0.1 --test-scheduled --persist-to "$LOG/demo-state" --var DEMO_MODE:1 > "$LOG/wrangler-demo.log" 2>&1 & W=$!
for i in $(seq 1 60); do curl -s http://127.0.0.1:8797/api/health >/dev/null && break; sleep 1; done
out=$(BASE=http://127.0.0.1:8797 node tests/demo.test.mjs 2>&1) && echo "LULUS  demo: $(echo "$out" | grep -E '^LULUS' | tail -1)" || { echo "GAGAL  demo"; echo "$out" | tail -20; FAIL=1; }
# Pengawal: Worker DEMO_MODE=1 pada DB SEBENAR (state biasa, ada data ujian) mesti enggan dan tidak memadam.
kill $W 2>/dev/null; pkill -f "wrangler dev" 2>/dev/null; sleep 2
npx wrangler dev --local --port 8798 --ip 127.0.0.1 --test-scheduled --var DEMO_MODE:1 > "$LOG/wrangler-guard.log" 2>&1 & W=$!
for i in $(seq 1 60); do curl -s http://127.0.0.1:8798/api/health >/dev/null && break; sleep 1; done
out=$(BASE=http://127.0.0.1:8798 node tests/demo.test.mjs guard 2>&1) && echo "LULUS  demo-pengawal: $(echo "$out" | grep -E '^LULUS' | tail -1)" || { echo "GAGAL  demo-pengawal"; echo "$out" | tail -20; FAIL=1; }
for f in public/js/*.js public/js/views/*.js src/*.js src/lib/*.js src/routes/*.js src/demo/*.js scripts/*.mjs; do node --check "$f" 2>/dev/null || { echo "SINTAKS $f"; FAIL=1; }; done
[ $FAIL -eq 0 ] && echo "SEMUA LULUS" || echo "ADA KEGAGALAN (log: $LOG)"
exit $FAIL
