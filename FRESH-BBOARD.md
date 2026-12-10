# Fresh external BBoard reproduction / 새 외부 프로젝트 재현

This copies only five input files from the pinned BBoard example: Compact source, license, upstream provenance, test settings and a witness adapter. fresh-inputs.json records their hashes. No managed artifacts, bundle, keys or old reports are copied. The destination must not exist. An interrupted preparation is left for inspection; use a new destination to retry.

From Ubuntu-24.04 WSL in the NightPort checkout:

```bash
bash scripts/reproduce-bboard.sh "$HOME/nightport-bboard-fresh-01" ngrok
cd "$HOME/nightport-bboard-fresh-01"
nightport run --manifest ./bundle/manifest.json
```

The helper checks the current environment, copies inputs, compiles with Compact 0.31.0, and calls the EXISTING inspect/doctor/pack CLI. It stops before running a phone session. It adds no BBoard-specific behavior to the packer or APK. The copied witness adapter uses public test keys, not real wallet secrets.

For USB use usb as the helper's final argument, configure adb reverse tcp:8787 tcp:8787, and run nightport run --manifest ./bundle/manifest.json --usb. In PowerShell the usual SDK executable is $env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe. Choose a serial if multiple devices are connected. No ngrok account is needed for USB.

After scanning the NEW QR and completing post → other-take-down rejection → author-take-down, select the NEW session UUID from the server/history. Validate that exact summary using report-server/check-bboard-external.mjs and report-server/check-assertions.mjs; both accept a summary.json argument. Required: 3 PASS, 2 independently verified proofs, 3 execution matches, 9 assertions and rollback of the rejected attempt. A previous PASS is not evidence for this run.

새 작업 폴더는 기존 PC의 Node·Compact·검증기와 기존 APK를 사용합니다. 따라서 이 테스트는 프로젝트 경로 독립성을 검증하며, 완전히 새 WSL 설치 환경을 검증하는 것은 아닙니다. 컴파일 및 실기기 결과는 사용자 실행 후 확인해야 합니다. APK 재빌드는 필요 없습니다.
