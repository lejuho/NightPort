#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
# A fresh location preserves previous fixtures and reports.
run_dir=$(mktemp -d ../nightport-hello-run-XXXXXX)
compact compile +0.31.0 ../mobile-contracts/hello-world.compact "$run_dir/managed"
node prepare-bundle.mjs "$run_dir/managed" examples/hello-world.tests.json "$run_dir/bundle"
printf '\nHello World bundle: %s/bundle/manifest.json\n' "$run_dir"
node serve-verified.mjs "$run_dir/bundle/manifest.json" 8787
