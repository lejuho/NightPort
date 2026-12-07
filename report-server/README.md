# NightPort QR → 폰 증명 → PC 검증

현재 counter / increment / compactc 0.31.0 / runtime 0.16.0 / Kuira alpha05 전용입니다.

## 설치

Windows PowerShell에서 패치 폴더의 install.ps1을 실행합니다. MainActivity.kt와 NightPortRunner.kt가 조사 당시 파일과 같은지 해시를 검사한 후 백업하고 수정본을 복사합니다. NightPortUpload.kt를 추가하고 PC 서버를 프로젝트의 report-server에 복사합니다. 사용자 프로젝트를 직접 수정할 수 없는 작업 환경이므로 적용 명령을 별도로 제공합니다.

기존 WSL ~/NightPort의 cli.mjs/core.mjs는 변경하지 않습니다. 새 서버는 현재 Android 클라이언트가 사용하는 midnight-mobile-test/2 프로토콜과 실제 schema 2 fixture를 기준으로 구현했습니다. 기존 WSL 서버 소스를 이번 작업 환경에서 직접 읽은 것은 아닙니다.

## Windows 빌드·설치

```powershell
cd C:\Users\USER\source\NightPort-android
$env:JAVA_HOME = 'C:\Program Files\Java\jdk-17'
.\gradlew.bat :app:assembleDebug --console=plain
# BUILD SUCCESSFUL 확인 후
$adb = "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe"
& $adb devices -l
& $adb install -r .\app\build\outputs\apk\debug\app-debug.apk
& $adb reverse tcp:8787 tcp:8787
```

## WSL 서버

기존 8787 QR 서버를 Ctrl+C로 중단한 후 실행합니다. 이미 빌드한 Rust 실행 파일을 재사용합니다.

```bash
cd /mnt/c/Users/USER/source/NightPort-android/report-server || exit 1
npm install --ignore-scripts
npm test
node serve-verified.mjs ../nightport-fixture-016/manifest.json 8787
```

검증기 기본 경로는 ~/.cache/nightport-native-verifier/target/release/nightport-native-verifier입니다. 다르면 세 번째 인자로 지정합니다. 아직 빌드하지 않았다면 ../native-verifier에서 bash run.sh를 먼저 실행합니다.

새 APK에서 **새 서버 QR**을 스캔하세요. 옛 서버는 업로드 API가 없어 404가 납니다. USB reverse 방식만 지원하며 세션은 30분입니다. 종료 후 다시 시작하면 토큰과 번들 해시가 바뀔 수 있습니다.

## API와 데이터

- GET /s/<token>/bundle — 세션 시작 시 고정한 번들 색인
- GET /s/<token>/files/<path> — 같은 시점의 산출물
- POST /s/<token>/reports — bundleHash, caseId, transactionHex, device 측정값. 202 + runId 반환
- GET /s/<token>/runs/<runId> — VERIFYING / PASS / FAIL

PC가 세션 시작 시 manifest와 산출물을 보고서 디렉터리에 복사하고 해시를 계산합니다. 휴대폰에서 검증 키나 PASS 판정을 받아 사용하지 않습니다. 원본 증명·0 증명·1비트 변조·주소 변조 검증은 기존 네이티브 실행 파일이 수행합니다. 반환 코드, 검증 범위, 세 해시와 음성 대조군 결과까지 일치해야 PASS입니다.

한 세션은 트랜잭션 하나만 받습니다. 동일 트랜잭션 재전송은 동일 runId, 다른 트랜잭션은 409입니다. 재실행은 새 서버 세션으로 시작하세요. 업로드는 최대 2 MiB, 네이티브 검증 제한은 120초입니다. 폰은 150초까지 결과를 조회합니다.

reports/verified/<session UUID>/에 input, fixture, device-report.json, result.json이 남습니다. device 측정값은 독립 검증된 성능 자료가 아니라 기기 보고값입니다. 공개 증명 트랜잭션과 실행 시간만 업로드하며 tx-params/private witness/시드는 보내지 않습니다. 폰은 별도 pc-verification.json에 PC 보고서를 보관합니다. 기존 local-result.json은 폰 prover 결과로 유지합니다.

## 검증 상태

server.test.mjs는 테스트 대역을 사용한 HTTP·세션·판정 테스트입니다. 작업 환경의 로컬 TCP 연결이 EACCES로 차단되어, NIGHTPORT_TEST_IN_MEMORY=1로 요청 처리 함수를 직접 호출하는 방식에서 6개 테스트가 통과했습니다. npm test의 기본 모드는 실제 로컬 HTTP입니다. 이 테스트 통과가 암호학적 검증 성공을 의미하지 않습니다. 실제 증명 검증기는 앞선 실기기 파일에서 성공했던 Rust 바이너리를 사용합니다. 이 변경의 Android APK 빌드와 실기기 자동 업로드는 사용자 환경에서 최종 확인해야 합니다.

PC PASS의 범위는 single-contract-call-proof-only입니다. 온체인 상태 전이, 서명/수수료, 소스 재현 빌드, PC/폰 golden 실행 동일성은 검사하지 않습니다.
