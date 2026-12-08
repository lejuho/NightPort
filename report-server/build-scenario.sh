#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
run_dir=$(mktemp -d ../nightport-scenario-run-XXXXXX)
compact compile +0.31.0 ../mobile-contracts/multi-counter.compact "$run_dir/managed"
node prepare-bundle.mjs "$run_dir/managed" examples/scenario-counter.tests.json "$run_dir/bundle"
node serve-verified.mjs "$run_dir/bundle/manifest.json" 8787
