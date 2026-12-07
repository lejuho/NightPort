#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
mkdir -p ../mobile-contracts/managed
compact compile +0.31.0 ../mobile-contracts/guarded-counter.compact ../mobile-contracts/managed/guarded-counter
node make-input-fixtures.mjs
