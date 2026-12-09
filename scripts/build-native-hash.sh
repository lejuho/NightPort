#!/usr/bin/env bash
set -euo pipefail
root=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)
cd "$root"
for command in cargo rustup node python3; do command -v "$command" >/dev/null || { printf 'Missing tool: %s\n' "$command" >&2; exit 1; }; done
node report-server/make-hash-vectors.mjs app/src/main/assets/nightport/hash-vectors.json
# Share the existing verifier cache; Android artifacts live in a target-specific
# subdirectory, so they do not overwrite the host verifier executable.
export CARGO_TARGET_DIR="$HOME/.cache/nightport-native-verifier/target"
cargo test --manifest-path native-hash/Cargo.toml
cargo run --release --manifest-path native-hash/Cargo.toml -- app/src/main/assets/nightport/hash-vectors.json
ndk="${ANDROID_NDK_HOME:-}"
if [[ -z "$ndk" ]]; then ndk=$(python3 scripts/prepare-linux-ndk.py); fi
toolchain="$ndk/toolchains/llvm/prebuilt/linux-x86_64/bin"
[[ -x "$toolchain/aarch64-linux-android30-clang" ]] || { echo 'Set ANDROID_NDK_HOME to a Linux NDK (not the Windows NDK).' >&2; exit 1; }
rustup target add aarch64-linux-android
export CARGO_TARGET_AARCH64_LINUX_ANDROID_LINKER="$toolchain/aarch64-linux-android30-clang"
export CC_aarch64_linux_android="$toolchain/aarch64-linux-android30-clang"
export AR_aarch64_linux_android="$toolchain/llvm-ar"
cargo build --release --lib --target aarch64-linux-android --manifest-path native-hash/Cargo.toml
mkdir -p app/src/main/jniLibs/arm64-v8a
cp "$CARGO_TARGET_DIR/aarch64-linux-android/release/libnightport_hash.so" app/src/main/jniLibs/arm64-v8a/libnightport_hash.so
# The earlier typed-witness change also needs the PC verifier binary rebuilt.
CARGO_TARGET_DIR="$HOME/.cache/nightport-native-verifier/target" cargo build --release --manifest-path native-verifier/Cargo.toml
printf 'Native hash library ready (arm64-v8a); PC verifier rebuilt. Rebuild/install the APK next.\n'
