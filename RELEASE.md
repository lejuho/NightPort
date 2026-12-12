# Release preparation / 배포 준비

Supported initial target: Linux x64 (Ubuntu 24.04 / WSL), Node 22+, existing Android arm64 runner.
Compact 0.31.0, compact-runtime 0.16.0, Kuira 0.1.0-alpha05. This is not general ABI compatibility certification.

## Current published combination

CLI **0.6.1-rc.4** is public on npm. APK, verifier and example remain **v0.6.1-rc.2**.
Use [First PASS](FIRST-PASS.md) for installation and [release status](RELEASE-STATUS.md)
for development-only features. A documentation commit does not republish npm or replace assets.

## Verifier installation

Obtain verifier-release.json from a trusted release. Its SHA256 pins the binary, but does not authenticate the publisher by itself.

```sh
nightport verifier install --manifest ./verifier-release.json
nightport verifier status
nightport doctor --environment --transport usb
```

For a local release rehearsal, add `--asset /absolute/path/nightport-native-verifier` to install without downloading.
Installed binaries live in ~/.local/share/nightport/verifiers/<sha256>. The selected binary's hash is checked before session startup.
NIGHTPORT_NATIVE_VERIFIER explicitly overrides selection. With no release installation, the legacy development build remains the fallback.
No postinstall hooks or automatic network downloads run during npm installation. Failed downloads/hash checks leave the previous selection in place.

## Assemble immutable release assets

Build the verifier on Ubuntu 24.04 x64 using the committed Cargo.lock (`cargo build --manifest-path native-verifier/Cargo.toml --locked --release` from the checkout root). Build/sign the Android APK with a maintained release key, then verify its certificate with Android apksigner. Do not distribute a debug APK as a production release.

```sh
# Packaging rehearsal only; use a new output directory.
node scripts/pack-cli.mjs . ../nightport-cli-rehearsal
# Version is read from report-server/version.mjs (currently 0.6.1-rc.4).
# Output: ../nightport-cli-rehearsal/package/nightport-verified-session-0.6.1-rc.4.tgz
```

For a future full component release, `scripts/stage-release.mjs` takes six arguments:
`<version> <linux-x64-verifier> <signed-apk> <cli.tgz> <HTTPS-release-base> <new-output-directory>`.
It applies one version label to all staged components; do not use it to relabel the
existing rc.2 APK/verifier as rc.4. Keep current pinned assets immutable.
Before a new npm publish, choose a new version, verify a clean intended source revision,
review the packed file list, and validate installation plus a real phone session.
Packaging a dirty checkout can include unshipped code even if its version still says rc.4.

The staging tool only checks artifact formats and computes SHA256SUMS. It does not establish APK signing, ELF dynamic-library compatibility, version correspondence or proof validity. Inspect these before publishing.
Install the staged verifier locally and rerun BBoard: 2 verified proofs, 1 expected rejection, 3 execution matches and 9 assertions. Then test HTTPS download installation from the published draft/test location in a clean environment.
Record source revision, build host, APK certificate and session UUID in release notes. rc.4 has already been published. Future candidates require their own validation and publication; this tooling does not run a publish command.

한국어: 신뢰한 릴리스 manifest의 체크섬으로 검증기를 설치합니다. APK 서명·Linux 라이브러리 호환성·실제 증명 검증은 별도 검증이 필요합니다. 기존 개발용 검증기를 덮어쓰지 않습니다. 공개 업로드와 npm publish는 수행하지 않습니다.
