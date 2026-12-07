# NightPort 다중 번들 실행기 v2

## 바뀐 동작

- Android: contract 이름 제한 제거. manifest에서 회로명을 읽어 실행하고, 해당 이름으로 세션 전용 디렉터리에 키를 설치합니다. 새 CircuitExecutor와 초기 상태를 실행마다 사용합니다. 키 폴더는 다운로드 세션마다 분리합니다.
- PC 서버: counter/increment 제한을 제거하고 지원 범위를 manifest-validation.mjs로 명시합니다. 보고서의 contractName/circuitId/adapterVersion을 검사합니다.
- Rust: 실제 트랜잭션 entry point가 manifest 회로와 같은지 검사합니다. 해당 번들에 포함된 검증 키로 증명을 확인합니다. 결과에 adapterVersion=2와 contractName/circuitId를 기록합니다.
- paired-counter/advance: 두 ledger Counter를 각각 2, 3만큼 증가시킵니다. 기존 counter/increment와 다른 소스·원장 구조·회로·검증 키를 사용합니다. 새 키가 기존 키와 같으면 패키징을 중단합니다.

이 업데이트를 처음 적용할 때만 APK 재설치가 필요합니다. 그 후 counter → paired-counter → counter 순서는 QR 교체만으로 실행합니다. 두 번째 컨트랙트는 APK assets에 넣지 않습니다.

## 현재 지원 범위

compactc 0.31.0, compact-runtime 0.16.0, Kuira alpha05를 유지합니다. 번들 하나에 증명 회로 하나·정상 케이스 하나, 인자/witness/생성자 인자 없음, 초기 private state {}, undeployed 오프라인 실행입니다. 임의의 모든 Compact dApp을 실행하는 범용 런너는 아닙니다. private state·인자 직렬화·다중 회로·실패 케이스는 별도 확장 대상입니다.

## 적용·빌드

Windows PowerShell에서 install.ps1 실행 후 Android를 한 번 빌드하고 설치합니다. 기존 파일의 해시를 검사하며, 변경된 파일이 있으면 덮어쓰지 않고 중단합니다.

```powershell
cd C:\Users\USER\source\NightPort-android
$env:JAVA_HOME = 'C:\Program Files\Java\jdk-17'
.\gradlew.bat :app:assembleDebug --console=plain
# BUILD SUCCESSFUL 뒤 실행
$adb = "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe"
& $adb install -r .\app\build\outputs\apk\debug\app-debug.apk
& $adb reverse tcp:8787 tcp:8787
```

WSL에서 Rust 검증기를 다시 빌드하고 두 번째 컨트랙트를 컴파일합니다. cargo build는 기존 캐시를 재사용합니다. build-paired.sh는 compact compile +0.31.0을 호출합니다.

```bash
cd /mnt/c/Users/USER/source/NightPort-android/native-verifier || exit 1
export CARGO_TARGET_DIR="$HOME/.cache/nightport-native-verifier/target"
cargo build --release

cd ../report-server || exit 1
npm test
bash build-paired.sh
node check-native-regression.mjs
```

각 명령이 성공한 뒤 다음 명령으로 진행하세요. check-native-regression은 기존 verification-input의 실제 증명을 새 검증기로 재검증하고, 새 회로의 VK를 대신 넣으면 **암호학적 검증 단계**에서 거절되는지 검사합니다. 원본 파일을 수정하지 않습니다.

## 동일 APK 실기기 시험

이전 서버를 Ctrl+C로 종료하고 아래 A/B/A 순서대로 새 QR을 스캔합니다. 앱을 다시 설치하거나 데이터를 초기화하지 마세요. 각 서버는 한 트랜잭션만 받습니다.

```bash
# A: 기존 counter
node serve-verified.mjs ../nightport-fixture-016/manifest.json 8787
# 폰 PASS 확인 → Ctrl+C

# B: 다른 컨트랙트
node serve-verified.mjs ../nightport-fixture-paired/manifest.json 8787
# 폰에서 BUNDLE paired-counter / advance 및 PC PASS 확인 → Ctrl+C

# A: 기존 컨트랙트로 복귀
node serve-verified.mjs ../nightport-fixture-016/manifest.json 8787
# 폰 PASS 확인 → Ctrl+C

node summarize-bundles.mjs
```

이 순서는 번들을 바꾼 뒤 JS 코드나 키가 이전 실행에 남아 실패하는 문제를 실기기에서 확인하기 위한 것입니다. 각 증명 검증 성공은 원장 상태가 기대한 값으로 변경되었다는 별도 상태 검사를 대신하지 않습니다. 이 실험은 독립적인 호출 증명 생성·검증까지 다룹니다.

## 여기서 확인한 것과 남은 것

현재 설치된 Android/서버/Rust 소스를 읽고 수정했습니다. 전송·판정·manifest·모듈 변환 테스트 10개가 메모리 내 요청 처리 방식으로 통과했습니다. 실제 기존 counter 컴파일 산출물의 script 변환/패키징도 확인했습니다.

작업 환경에서 WSL 실행과 로컬 TCP 연결이 차단되고 Rust/Compact 컴파일러가 없어 새 Rust 빌드, paired-counter 컴파일, APK 빌드, A/B/A 실기기 테스트는 아직 실행하지 못했습니다. 위 명령에서 성공을 확인하기 전에는 두 번째 컨트랙트도 동작한다고 주장하지 않습니다.

서버 테스트의 native 대역 PASS는 암호학적 검증 결과가 아닙니다. 실기기 결과와 check-native-regression은 실제 네이티브 verifier를 사용합니다. 기존 report-server/README.md는 최초 counter 전용 버전의 기록이며, 최신 범위는 이 문서가 설명합니다.
