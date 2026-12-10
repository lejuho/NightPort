#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
run_dir=$(mktemp -d ../nightport-scenario-run-XXXXXX)
compact compile +0.31.0 ../mobile-contracts/merkle-insert.compact "$run_dir/managed"
node make-merkle-tests.mjs "$run_dir/managed" "$run_dir/merkle.tests.json"
node prepare-bundle.mjs "$run_dir/managed" "$run_dir/merkle.tests.json" "$run_dir/bundle"
node check-merkle-reference.mjs "$run_dir/bundle"
printf 'PC bundle: %s\n' "$run_dir/bundle"
printf '%s\n' 'PC checks complete. Mobile proving NOT RUN: Kuira alpha05 Merkle runtime bridge is incomplete.'
