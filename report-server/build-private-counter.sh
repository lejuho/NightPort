#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
run_dir=$(mktemp -d ../nightport-private-run-XXXXXX)
compact compile +0.31.0 ../mobile-contracts/private-counter.compact "$run_dir/managed"
node prepare-bundle.mjs "$run_dir/managed" examples/private-counter.tests.json "$run_dir/bundle"
node check-private-counter-reference.mjs "$run_dir/bundle"
node serve-verified.mjs "$run_dir/bundle/manifest.json" 8787
