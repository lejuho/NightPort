#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
run_dir=$(mktemp -d ../nightport-scenario-run-XXXXXX)
compact compile +0.31.0 ../mobile-contracts/witness-module-counter.compact "$run_dir/managed"
node project-cli.mjs pack --managed "$run_dir/managed" \
  --tests examples/witness-module/mobile.tests.json --out "$run_dir/bundle"
node reference-worker.mjs "$run_dir/bundle" "$run_dir/pc-reference.json"
mkdir -p reports
realpath "$run_dir/bundle/manifest.json" > reports/last-module-manifest.txt
echo 'PC reference completed. Mobile execution and proof generation not run yet.'
echo 'nightport run --manifest "$(cat reports/last-module-manifest.txt)"'
