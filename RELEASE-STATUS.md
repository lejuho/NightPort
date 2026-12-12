# Release and documentation status / 배포 상태

Documentation baseline: 2026-12-12. CLI **0.6.1-rc.4** is published on npm; APK,
Linux x64 verifier and precompiled BBoard example remain **v0.6.1-rc.2**.
Use [First PASS](FIRST-PASS.md) / [한국어](FIRST-PASS.ko.md) for installation.

| Feature | Published rc.4 | Development checkout |
|---|---|---|
| `setup`, `quickstart`, optional `--install-apk` | Available | Available |
| Same-terminal results; `report --session UUID` | Available | Available |
| TUI home, environment check, history, own compiled contract | Available | Available |
| Enter/paste managed, tests and manifest paths | Available | Available |
| Automatic path candidates and folder browser | **Not included** | Local implementation; not released |

**아직 배포되지 않은 기능:** TUI 자동 찾기·후보 목록·폴더 탐색은 현재 개발 소스에만
있습니다. rc.4에서는 경로를 직접 입력하거나 붙여넣습니다. 개발 소스의 버전 문자열이
rc.4여도 npm 배포 파일과 동일하다는 뜻은 아닙니다. 다음 배포 버전은 정하지 않았습니다.

npm installation installs the CLI only. `setup`/`quickstart` explicitly download
and hash-check the pinned verifier and example; APK installation is opt-in.
Node 22+, Linux x64/WSL and USB platform-tools remain prerequisites.
`quickstart` defaults to USB; `run` defaults to ngrok unless `--usb` or `--origin` is given.

## Which document to use

- [ONE-COMMAND.md](ONE-COMMAND.md): integrated installation, execution and results.
- [PROJECT-CLI.md](PROJECT-CLI.md): own compiled contracts, tests and witness edits.
- [ONBOARDING.md](ONBOARDING.md): published TUI versus development path picker.
- [DEV-SCRIPTS.md](DEV-SCRIPTS.md): source-only fixture compilation and APK builds.
- [RELEASE.md](RELEASE.md), [ANDROID-RELEASE.md](ANDROID-RELEASE.md): maintainer packaging/signing.
- Feature pages describe supported inputs and source regression fixtures. `build-*.sh`,
  `check-*.mjs` and `summarize-*.mjs` require a checkout; they are not npm commands.
  Live results already appear in rc.4. Detailed checkers remain optional regression tools
  and can verify fixture-specific properties beyond the generic report.
- [README.UPSTREAM.md](README.UPSTREAM.md): preserved original wallet/starter documentation,
  not the current NightPort installation guide. Design documents describe decisions and plans;
  approval of a design is not evidence of publication.

## Reports and validation

npm default: `~/.local/state/nightport/reports/verified` (`NIGHTPORT_DATA_DIR` relocates data).
The source launcher runs in `report-server` and writes `report-server/reports/verified`.
Direct `serve-verified.mjs` writes relative to its working directory; launch it from
`report-server`. Use `report/history/diagnose/compare --reports <directory>` to read
another report store. A saved report is not a fresh proof verification.

rc.4 candidate session `c3a7bc73-bd59-4b57-8f40-4ed4d3cad284` passed with two independent
proofs, three execution matches and 9/9 assertions. Non-owner rejection and rollback
are device observations, not a third independently verified proof. No on-chain submission.
This does not certify every contract, phone, connection mode or unshipped UI change.

The rc.2 sample archive is immutable and contains an older manual guide; use First PASS
for the current workflow. Repository documentation updates do not change the README
embedded in the already-published npm rc.4 tarball or the existing release assets.
