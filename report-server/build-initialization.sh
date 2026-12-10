#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
run_dir=$(mktemp -d ../nightport-scenario-run-XXXXXX)
compact compile +0.31.0 ../mobile-contracts/initialized-counter.compact "$run_dir/managed"
for mode in sequential isolated; do
  node project-cli.mjs pack --managed "$run_dir/managed" \
    --tests "examples/initialization/$mode.tests.json" --out "$run_dir/$mode"
done
node reference-worker.mjs "$run_dir/sequential" "$run_dir/sequential-reference.json"
mkdir -p reports
realpath "$run_dir/sequential/manifest.json" > reports/last-initialization-sequential.txt
realpath "$run_dir/isolated/manifest.json" > reports/last-initialization-isolated.txt
echo 'Packed sequential and isolated suites. PC sequential reference completed; mobile proving not run.'
echo 'nightport run --manifest "$(cat reports/last-initialization-sequential.txt)"'
echo 'Then stop the server and run:'
echo 'nightport run --manifest "$(cat reports/last-initialization-isolated.txt)"'
