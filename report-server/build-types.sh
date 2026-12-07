#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
mkdir -p ../mobile-contracts/managed
compact compile +0.31.0 ../mobile-contracts/typed-counter.compact ../mobile-contracts/managed/typed-counter
node make-type-fixtures.mjs
