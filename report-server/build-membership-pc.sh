#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
run_dir=$(mktemp -d ../nightport-scenario-run-XXXXXX)
compact compile +0.31.0 ../mobile-contracts/merkle-membership.compact "$run_dir/managed"
node make-membership-tests.mjs "$run_dir/membership.tests.json"
node prepare-bundle.mjs "$run_dir/managed" "$run_dir/membership.tests.json" "$run_dir/bundle"
node check-membership-reference.mjs "$run_dir/bundle"
printf 'PC membership bundle: %s/bundle\n' "$run_dir"
printf 'Mobile NOT READY: alpha05 transientHash/degradeToTransient bridge still required.\n'
