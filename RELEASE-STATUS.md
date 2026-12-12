# Release and documentation status / 배포 상태

Documentation baseline: 2026-12-12. CLI version **0.6.1-rc.5**; npm installation is described below. APK,
Linux x64 verifier and precompiled BBoard example remain **v0.6.1-rc.2**.
Use [First PASS](FIRST-PASS.md) / [한국어](FIRST-PASS.ko.md) for installation.

| Feature | rc.4 | rc.5 |
|---|---|---|
| setup/quickstart, live summary, report | Available | Available |
| TUI home/history/own contract | Available | Available |
| Typed/pasted paths | Available | Available |
| Automatic candidates and folder browser | Not included | Included |
| `nightport compile` (installed Compact 0.31.0) | Not included | Included |

rc.5에는 TUI 자동 찾기·후보 목록·폴더 탐색과 컴파일 래퍼가 포함됩니다.
컴파일러 설치, 테스트 TODO·witness 구현은 자동화하지 않습니다.

npm installation installs the CLI only. `setup`/`quickstart` explicitly download
and hash-check the pinned verifier and example; APK installation is opt-in.
Node 22+, Linux x64/WSL and USB platform-tools remain prerequisites.
`quickstart` defaults to USB; `run` defaults to ngrok unless `--usb` or `--origin` is given.

## Which document to use

- [ONE-COMMAND.md](ONE-COMMAND.md): integrated installation, execution and results.
- [PROJECT-CLI.md](PROJECT-CLI.md): own compiled contracts, tests and witness edits.
- [ONBOARDING.md](ONBOARDING.md): TUI file selection.
- [DEV-SCRIPTS.md](DEV-SCRIPTS.md): source-only fixture compilation and APK builds.
- [RELEASE.md](RELEASE.md), [ANDROID-RELEASE.md](ANDROID-RELEASE.md): maintainer packaging/signing.
- Feature pages describe supported inputs and source regression fixtures. `build-*.sh`,
  `check-*.mjs` and `summarize-*.mjs` require a checkout; they are not npm commands.
  Live results already appear in rc.5. Detailed checkers remain optional regression tools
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
This does not certify every contract, phone, connection mode or future UI change.

The rc.2 sample archive is immutable and contains an older manual guide; use First PASS
for the current workflow. Repository documentation updates do not change the README
embedded in an already-published npm tarball or the existing release assets.

## rc.5 validation

The release candidate passed 251 Node tests. The packed npm archive was installed
into a separate prefix in NightPort-Clean WSL. A real Compact 0.31.0 Counter was
compiled into a path containing spaces using `nightport compile`, then inspected,
initialized, checked and packed using only `nightport` commands. The installed TUI
was exercised in a real terminal: compiled candidates → folder browser → existing
test selection → static checks. Existing rc.4 reports still read as 2 proofs,
3 matches and 9/9 assertions. This is not a new rc.5 phone proof session; Android,
prover and verifier components are unchanged.
