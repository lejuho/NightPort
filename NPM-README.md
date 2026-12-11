# NightPort CLI

Run compiled Midnight Compact circuit test bundles on Android, generate proofs on the phone, and independently verify the submitted proofs on a PC.

This CLI release candidate is **0.6.1-rc.3**. Use the **v0.6.1-rc.2 Android APK and Linux verifier** from [GitHub Releases](https://github.com/lejuho/NightPort/releases/tag/v0.6.1-rc.2). The CLI packaging update does not require rebuilding the APK.

For your first session, follow the [precompiled BBoard walkthrough](https://github.com/lejuho/NightPort/blob/feature/nightport-organized/FIRST-PASS.md).
It covers installation through 2 independently verified proofs, 3 execution
matches and 9/9 value assertions without Rust, Compact or a source checkout.
Download the sample archive and its checksum from the [v0.6.1-rc.2 release assets](https://github.com/lejuho/NightPort/releases/tag/v0.6.1-rc.2).

## Requirements

- Node.js 22 or newer.
- Linux x64; tested on Ubuntu 24.04 in WSL. Native Windows session execution is not supported; open the intended WSL distribution.
- Android 11+ phone. Release proof validation was performed on Samsung SM-F731N; universal device compatibility is not claimed.
- USB debugging and Android platform-tools for USB sessions, or an authenticated ngrok installation for wireless sessions.
- A precompiled example or your own compiled artifacts: Compact 0.31.0, compact-runtime 0.16.0, Kuira 0.1.0-alpha05. The compiler is only needed to build your own artifacts.

## Install

```sh
npm install --global nightport-verified-session@0.6.1-rc.3
nightport --version
```

Download and install the signed APK from the linked release. A debug-signed installation cannot be updated with the release key; uninstalling it removes its local app data.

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

Replace these example paths with your own existing artifacts:

```sh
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
nightport history --json
nightport diagnose --session YOUR_SESSION_UUID --out ./diagnostics.json
nightport compare --baseline BASELINE_UUID --candidate CANDIDATE_UUID
```

Reports are stored in `~/.local/state/nightport/reports/verified`, separately from source-checkout reports. Set `NIGHTPORT_DATA_DIR` to relocate package data. Use `--reports` with report commands to select another report directory.

Successful proofs are independently verified by the PC native verifier. Expected execution rejections, rollback observations, metadata and value comparisons are based on device reports, not device attestation or cryptographic binding of all reported values. These sessions do not submit transactions on-chain. Performance comparisons are descriptive measurements, not automatic statistical regression verdicts.

## 한국어 안내

Windows에서는 WSL Ubuntu 24.04에서 CLI를 실행하세요. APK 설치 후 `nightport ui --lang ko`로 시작할 수 있습니다. USB 연결은 ADB reverse를 자동 설정합니다. 이 npm 패키지에는 APK·검증기 바이너리·내장 샘플 빌드 도구가 포함되지 않습니다. 검증기는 위 명령으로 별도 설치합니다. 보고서는 `~/.local/state/nightport/reports/verified`에 저장됩니다.

## License

Apache-2.0. See LICENSE and UPSTREAM-LICENSE. Dependencies and separately downloaded components retain their respective licenses.
