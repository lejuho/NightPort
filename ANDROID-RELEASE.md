# Android release signing

Run in PowerShell from the source checkout:

```powershell
.\scripts\new-release-key.ps1
.\scripts\build-release.ps1
```

Use `-JavaHome` and `-SdkPath` if the local tools are elsewhere. First build defaults to versionName 0.6.1-rc.2 / versionCode 2. Increase versionCode for each distributed update. Signing keys are stored outside the repository. Back up the key and both passwords securely; losing the key prevents updates to installations signed with it.

Passwords are requested interactively, passed to the build through temporary process environment variables and restored/removed afterward. Configuration caching is disabled for release builds through this script; do not run release signing with configuration caching or diagnostic environment dumps.

Build output: app/build/outputs/apk/release/app-release.apk and release-verification.json (APK hash, certificate hash, version, source revision). The script checks the APK signature and compares its certificate with the chosen keystore. It does not install, uninstall or upload.

The application ID remains com.kuiralabs.starter.counter. An installed debug-signed app cannot be updated with a different release key. Use a separate test device/profile, or explicitly back up required local data and uninstall the debug app yourself. Uninstalling deletes that app's local data. PC reports are separate. Do not uninstall automatically.

R8 stays disabled to preserve the tested runtime/bridge behavior. A release build does not make unsupported circuits compatible or attest device observations. Validate this newly signed APK with BBoard (2 proofs, 1 expected rejection, 3 comparisons, 9 assertions), and include the APK/certificate hashes in release notes.

CLI rc.4 currently reuses the signed rc.2 APK and verifier; no Android release is needed for this CLI update. For a future full component release, stage intentionally versioned assets using scripts/stage-release.mjs (see [RELEASE.md](RELEASE.md)). Public publishing remains a separate step. Check licensing and dependency notices before distribution.

한국어: 키 생성은 한 번만 실행하고 서명키를 안전하게 백업하세요. 기존 디버그 앱과 서명이 달라 덮어쓰기 설치는 불가능합니다. 앱을 자동 삭제하지 않습니다. 새 서명 APK에서 실제 증명 검증을 다시 수행한 뒤 배포하세요.
