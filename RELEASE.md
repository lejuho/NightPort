# Release preparation / 배포 준비

Supported initial target: Linux x64 (Ubuntu 24.04 / WSL), Node 22+, existing Android arm64 runner.
Compact 0.31.0, compact-runtime 0.16.0, Kuira 0.1.0-alpha05. This is not general ABI compatibility certification.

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

Build the verifier on Ubuntu 24.04 x64 using the committed Cargo.lock (`cargo build --locked --release`). Build/sign the Android APK with a maintained release key, then verify its certificate with Android apksigner. Do not distribute a debug APK as a production release.

```sh
node scripts/pack-cli.mjs . ../nightport-release-cli-rc2
node scripts/stage-release.mjs 0.6.1-rc.2 \
  "$HOME/.cache/nightport-native-verifier/target/release/nightport-native-verifier" \
  /absolute/path/signed-release.apk \
  ../nightport-release-cli-rc2/package/nightport-verified-session-0.6.1-rc.2.tgz \
  https://github.com/lejuho/NightPort/releases/download/v0.6.1-rc.2 \
  ../nightport-release-assets-rc2
```

The staging tool only checks artifact formats and computes SHA256SUMS. It does not establish APK signing, ELF dynamic-library compatibility, version correspondence or proof validity. Inspect these before publishing.
Install the staged verifier locally and rerun BBoard: 2 verified proofs, 1 expected rejection, 3 execution matches and 9 assertions. Then test HTTPS download installation from the published draft/test location in a clean environment.
Record source revision, build host, APK certificate and session UUID in release notes. Current npm candidate stays private until package ownership, name, licensing and release validation are confirmed. No publish command is run by this tooling.

한국어: 신뢰한 릴리스 manifest의 체크섬으로 검증기를 설치합니다. APK 서명·Linux 라이브러리 호환성·실제 증명 검증은 별도 검증이 필요합니다. 기존 개발용 검증기를 덮어쓰지 않습니다. 공개 업로드와 npm publish는 수행하지 않습니다.
