#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
run_dir=$(mktemp -d ../nightport-multi-run-XXXXXX)
compact compile +0.31.0 ../mobile-contracts/multi-counter.compact "$run_dir/managed"
node prepare-bundle.mjs "$run_dir/managed" examples/multi-counter.tests.json "$run_dir/bundle"
printf '\nMulti-circuit bundle: %s/bundle/manifest.json\n' "$run_dir"
node serve-verified.mjs "$run_dir/bundle/manifest.json" 8787
