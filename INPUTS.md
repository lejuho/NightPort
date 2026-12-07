# NightPort 정수 인자·정적 witness v3

## 지원 범위

기존 무인자 counter/paired-counter도 지원합니다. 새로 추가한 타입은 회로 인자의 Uint<64>와 인자 없는 witness가 반환하는 Uint<8>입니다. 정수는 정밀도 손실 방지를 위해 JSON 숫자가 아닌 10진 문자열로 받습니다.

```json
{
  "id": "normal",
  "circuit": "add",
  "args": [{ "kind": "uint64", "value": "5" }],
  "witnesses": { "localSecret": { "kind": "uint8", "value": "42" } },
  "expect": { "outcome": "prove" }
}
```

Android는 검증된 uint64 문자열만 BigInt 리터럴(5n)로 변환합니다. 임의 JS 식은 받지 않습니다. Kuira alpha05의 WitnessProvider.provide(Any?) 및 WitnessResult(privateState, data, kind)를 사용합니다. SDK의 BYTES 모드에서 단일 바이트가 BigInt로 변환되는 구현을 AAR에서 확인했습니다. null privateState는 기존 상태를 유지하며, 호출마다 새 byteArray를 생성합니다. SDK는 반환 후 배열을 지웁니다.

Bytes<N>/Vector/Boolean witness, Uint<64> witness, 인자가 있는 witness, private state 변경, 여러 회로/케이스, 생성자 인자는 아직 지원하지 않습니다. 자동 expected-reject 판정도 이번 확장에 포함하지 않습니다.

## 적용

Windows PowerShell에서 이 패치의 install.ps1을 실행합니다. 조사 당시 해시를 확인하고 기존 파일을 백업합니다. 이 작업 환경은 프로젝트 직접 쓰기를 허용하지 않으므로 사용자가 적용해야 합니다.

```powershell
cd C:\Users\USER\source\NightPort-android
$env:JAVA_HOME = 'C:\Program Files\Java\jdk-17'
.\gradlew.bat :app:assembleDebug --console=plain
# BUILD SUCCESSFUL 뒤
$adb = "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe"
& $adb install -r .\app\build\outputs\apk\debug\app-debug.apk
& $adb reverse tcp:8787 tcp:8787
```

WSL에서 각 명령 성공을 확인하고 진행합니다.

```bash
cd /mnt/c/Users/USER/source/NightPort-android/native-verifier || exit 1
export CARGO_TARGET_DIR="$HOME/.cache/nightport-native-verifier/target"
cargo build --release
cd ../report-server || exit 1
npm test
bash build-inputs.sh
node check-native-regression.mjs
```

build-inputs는 동일 guarded-counter/add 회로의 키를 공유하는 번들 3개를 만듭니다. 기존 counter/paired-counter 산출물은 덮어쓰지 않습니다. check-native-regression은 기존 counter 정상 검증과 paired-counter 키로의 교체 거절을 새 verifier에서 다시 확인합니다.

## 폰 시험

기존 QR 서버를 종료하고 각 서버를 하나씩 실행합니다. 매번 새 QR을 스캔한 뒤 Ctrl+C로 서버를 종료하세요. APK는 다시 설치하지 않습니다.

```bash
# 정상: 실행·증명·PC 독립 검증 모두 PASS 기대
node serve-verified.mjs ../nightport-fixture-inputs-normal/manifest.json 8787

# witness만 43으로 변경: FAIL 단계=execute와 NIGHTPORT_SECRET_MISMATCH 기대
node serve-verified.mjs ../nightport-fixture-inputs-bad-secret/manifest.json 8787

# 인자만 0으로 변경: FAIL 단계=execute와 NIGHTPORT_AMOUNT_RANGE 기대
node serve-verified.mjs ../nightport-fixture-inputs-bad-amount/manifest.json 8787

# 다시 정상: 앞선 실패 이후 새 초기 상태로 PASS 기대
node serve-verified.mjs ../nightport-fixture-inputs-normal/manifest.json 8787
```

두 실패 번들은 **의도적으로 실패하도록 만든 수동 음성 테스트**입니다. expect.outcome은 prove를 유지합니다. 임의 예외를 테스트 PASS로 바꾸지 않습니다. 올바른 실패 단계와 고유 assertion 메시지를 확인해야 합니다. 이 경우 증명 생성·PC 업로드 전에 중단되므로 PC result.json은 생성되지 않습니다. 다른 로딩/키 오류가 났다면 의도한 거절로 판단하지 마세요. 정상→실패→정상은 실행마다 새 초기 상태를 만드는 검사이며 동일 실행의 상태 롤백을 증명하는 검사는 아닙니다.

## 데이터와 검증 의미

42는 테스트용 상수입니다. PC가 작성한 manifest에 witness 테스트값이 들어가고 폰으로 전달됩니다. 이 예제는 실제 인증이나 비밀 보관 설계가 아닙니다. witness라고 해서 PC 작성자에게 값이 숨겨지는 것은 아닙니다. 실제 지갑 시드나 운영 비밀을 테스트 번들에 넣지 마세요.

회로는 witness가 42이고 amount가 1~10인 것을 검사하고 amount를 disclose하여 원장 카운터 변경에 사용합니다. 따라서 amount는 공개 동작에 반영됩니다. 별도 프라이버시 누출 검사는 구현하지 않았습니다.

PC 검증은 받은 트랜잭션과 선택된 VK 사이의 암호학적 성립 여부를 검사합니다. 해당 manifest의 요청 인자/witness로 실제 실행했는지에 대한 독립적인 golden 실행 대조는 아직 없습니다. 이 한계를 Rust report.notChecked에도 추가했습니다. 기기 보고나 native mock 테스트를 입력 동일성의 독립 증거로 해석하지 마세요.

## 확인 상태

설치된 Android/서버/Rust 소스를 읽고 수정했습니다. AAR에서 witness 메서드 시그니처, 한 바이트 → BigInt 변환, 반환 배열 zeroize 동작을 확인했습니다. 요청 처리/manifest/정수 범위/타입·문자열 차단 테스트 12개가 메모리 내 방식으로 통과했습니다. 기존 실제 counter 산출물 패키징도 회귀 확인했습니다.

이 환경에서 Rust/Compact/Android 빌드와 실기기 실행은 하지 못했습니다. 위 명령으로 컴파일 및 정상/오류 witness 실기기 결과를 확인해야 합니다.
