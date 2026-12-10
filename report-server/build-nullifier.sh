#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
test -f ../app/src/main/jniLibs/arm64-v8a/libnightport_hash.so || { echo 'Run bash scripts/build-native-hash.sh from the project root first.' >&2; exit 1; }
run_dir=$(mktemp -d ../nightport-scenario-run-XXXXXX)
compact compile +0.31.0 ../mobile-contracts/nullifier-once.compact "$run_dir/managed"
node make-nullifier-tests.mjs "$run_dir/nullifier.tests.json"
# Exercise the public project CLI. No fixture-specific packaging path.
node project-cli.mjs inspect --managed "$run_dir/managed" > "$run_dir/inspection.json"
node project-cli.mjs init --managed "$run_dir/managed" --tests "$run_dir/tests.draft.json" --name nullifier-once
node project-cli.mjs pack --managed "$run_dir/managed" --tests "$run_dir/nullifier.tests.json" --out "$run_dir/bundle"
node check-nullifier-reference.mjs "$run_dir/bundle"
node serve-verified.mjs "$run_dir/bundle/manifest.json" 8787
