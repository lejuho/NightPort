#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
test -f ../app/src/main/jniLibs/arm64-v8a/libnightport_hash.so || { echo 'Run bash scripts/build-native-hash.sh from the project root first.' >&2; exit 1; }
run_dir=$(mktemp -d ../nightport-scenario-run-XXXXXX)
compact compile +0.31.0 ../mobile-contracts/merkle-membership.compact "$run_dir/managed"
node make-membership-tests.mjs "$run_dir/membership.tests.json"
node prepare-bundle.mjs "$run_dir/managed" "$run_dir/membership.tests.json" "$run_dir/bundle"
node check-membership-reference.mjs "$run_dir/bundle"
node serve-verified.mjs "$run_dir/bundle/manifest.json" 8787
