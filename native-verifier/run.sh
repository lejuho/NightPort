#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
project=${1:-/mnt/c/Users/USER/source/NightPort-android}
report="$project/verification-input/independent-verification.json"
printf '%s\n' '{"status":"NOT_RUN","independentlyVerified":false,"reason":"native verifier has not completed"}' > "$report"
command -v cargo >/dev/null || { echo 'WSL에 Rust/Cargo가 없습니다. https://rustup.rs 에서 설치한 후 재실행하세요.' >&2; exit 2; }
export CARGO_TARGET_DIR="${CARGO_TARGET_DIR:-$HOME/.cache/nightport-native-verifier/target}"
cargo build --release
"$CARGO_TARGET_DIR/release/nightport-native-verifier" "$project/verification-input" "$project/nightport-fixture-016" "$report"
