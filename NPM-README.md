# NightPort CLI

Run compiled Midnight Compact circuit test bundles on Android, generate proofs on the phone, and independently verify the submitted proofs on a PC.

This CLI release candidate is **0.6.1-rc.5**. It uses the **v0.6.1-rc.2 Android APK, Linux verifier and example** from [GitHub Releases](https://github.com/lejuho/NightPort/releases/tag/v0.6.1-rc.2). No APK rebuild is required.

For your first session, follow the [precompiled BBoard walkthrough](https://github.com/lejuho/NightPort/blob/feature/nightport-organized/FIRST-PASS.md).
It covers installation through 2 independently verified proofs, 3 execution
matches and 9/9 value assertions without Rust, Compact or a source checkout.
`quickstart` downloads and hash-checks the sample automatically.

Version differences are tracked in the
[release status](https://github.com/lejuho/NightPort/blob/feature/nightport-organized/RELEASE-STATUS.md).
rc.5 includes automatic path candidates, folder browsing and typed/pasted paths.
`nightport compile` wraps the separately installed Compact 0.31.0 compiler. Updating this repository file does not replace the README
inside an already-published package.

## Requirements

- Node.js 22 or newer.
- Linux x64; tested on Ubuntu 24.04 in WSL. Native Windows session execution is not supported; open the intended WSL distribution.
- Android 11+ phone. Release proof validation was performed on Samsung SM-F731N; universal device compatibility is not claimed.
- USB debugging and Android platform-tools for USB sessions, or an authenticated ngrok installation for wireless sessions.
- A precompiled example or your own compiled artifacts: Compact 0.31.0, compact-runtime 0.16.0, Kuira 0.1.0-alpha05. The compiler is only needed to build your own artifacts.

## Install

```sh
npm install --global nightport-verified-session@0.6.1-rc.5
nightport --version
```

With Node 22+, Linux x64/WSL, Android platform-tools and an authorized USB phone:

```sh
# First use: install/update the signed APK, install the verifier, download the
# BBoard example, check the environment and launch its QR session.
nightport quickstart --usb --install-apk
# If the release APK is already installed:
nightport quickstart --usb
```

Scan the QR and run the test on the phone. The current terminal automatically
shows case results, independent proof count, execution matches and value assertion
totals. Check the phone's final result before pressing Ctrl+C. No second terminal
or contract-specific report scripts are needed. `nightport setup --usb` performs
preparation only; `nightport report --session UUID` reads an older result.

Setup uses pinned release hashes. APK installation is opt-in and never uninstalls
an existing app. A debug/release signature conflict stops installation for a manual
decision. Node/WSL/platform-tools installation and ngrok login remain prerequisites.
The same flow is available under **Install and run example** in `nightport ui`.

For npm installations without global write permissions, use the prefix-based
installation in the linked first-PASS guide. Existing rc.3 users can install rc.5
at the same prefix; reports remain in the shared NightPort data directory.

## Optional manual installation

`quickstart`/`setup` already install the verifier. Use the following commands only
when managing components separately. The signed APK is also available from the
linked release. A debug-signed installation cannot be updated with the release key;
uninstalling it removes its local app data.

Install the verifier in WSL/Linux:

```sh
curl --fail --location --proto '=https' --proto-redir '=https' \
  https://github.com/lejuho/NightPort/releases/download/v0.6.1-rc.2/verifier-release.json \
  --output verifier-release.json
nightport verifier install --manifest ./verifier-release.json
nightport verifier status
nightport doctor --environment --transport usb
```

The installer checks binary size and SHA256 against the local manifest. Obtain that manifest from a trusted source; its checksum does not authenticate the publisher by itself. npm installation has no postinstall hooks and does not install the verifier automatically. Installing the verifier does not prove ABI compatibility; validate with an actual proof session.

## Run your bundle

```sh
nightport ui --lang en
# Or, with an existing bundle:
nightport run --manifest /absolute/path/to/bundle/manifest.json --usb
```

USB setup discovers ADB, selects an authorized device, and configures and confirms port 8787 reverse forwarding before starting the session. For several phones, add `--serial DEVICE_SERIAL`. Set `NIGHTPORT_ADB` to a full executable path if discovery cannot locate your installation.

Scan the QR code with the Android app. Keep the CLI running until verification finishes. With no `--usb` or `--origin`, the runner starts ngrok; configure ngrok authentication first.

## Prepare external compiled contracts

Use your project paths. Install Compact 0.31.0 before compile; skip that command
if you already have compiled artifacts. Compiler and bundle output directories must be new:

```sh
nightport compile --source ./contracts/my-contract.compact --managed ./managed/my-contract
nightport inspect --managed ./managed/my-contract
nightport init --managed ./managed/my-contract --tests ./mobile-tests.json --name my-contract
# Edit TODO inputs and witness definitions before continuing.
nightport doctor --managed ./managed/my-contract --tests ./mobile-tests.json
nightport pack --managed ./managed/my-contract --tests ./mobile-tests.json --out ./mobile-bundle
nightport run --manifest ./mobile-bundle/manifest.json --usb
```

Use `nightport help`, `nightport help run`, or `nightport help verifier`. English and Korean are available through `--lang en` / `--lang ko`. Built-in fixture compilation and APK builds require the source checkout; they are not included in this npm launcher.

## Reports and trust boundaries

```sh
nightport history
nightport report --session YOUR_SESSION_UUID
nightport history --json
nightport diagnose --session YOUR_SESSION_UUID --out ./diagnostics.json
nightport compare --baseline BASELINE_UUID --candidate CANDIDATE_UUID
```

Reports are stored in `~/.local/state/nightport/reports/verified`, separately from source-checkout reports. Set `NIGHTPORT_DATA_DIR` to relocate package data. Use `--reports` with report commands to select another report directory.

Successful proofs are independently verified by the PC native verifier. Expected execution rejections, rollback observations, metadata and value comparisons are based on device reports, not device attestation or cryptographic binding of all reported values. These sessions do not submit transactions on-chain. Performance comparisons are descriptive measurements, not automatic statistical regression verdicts.

## 한국어 안내

Windows에서는 WSL Ubuntu 24.04에서 CLI를 실행하세요. `nightport quickstart --usb --install-apk --lang ko`로 검증기·예제·APK 준비부터 실행까지 이어집니다. 이미 릴리스 APK가 있으면 `--install-apk`를 생략하세요. 같은 터미널에 결과가 자동 표시됩니다. 메뉴는 `nightport ui --lang ko`의 **설치하고 예제 실행**을 선택합니다. 보고서는 `~/.local/state/nightport/reports/verified`에 저장됩니다.

## License

Apache-2.0. See LICENSE and UPSTREAM-LICENSE. Dependencies and separately downloaded components retain their respective licenses.
