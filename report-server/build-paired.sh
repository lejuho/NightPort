#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
command -v compact >/dev/null || { echo 'WSL에서 Compact compiler를 찾을 수 없습니다.' >&2; exit 2; }
mkdir -p ../mobile-contracts/managed
compact compile +0.31.0 ../mobile-contracts/paired-counter.compact ../mobile-contracts/managed/paired-counter
node pack-compiled.mjs ../mobile-contracts/managed/paired-counter ../nightport-fixture-paired paired-counter advance ../nightport-fixture-016
