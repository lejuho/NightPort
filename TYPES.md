# NightPort typed arguments

이번 확장은 회로 호출 인자(args)의 데이터 표현을 확장합니다. 고정 uint8 witness, 빈 생성자, 초기 private state {}, 번들당 한 회로/한 케이스, 버전 고정은 그대로입니다.

| kind | manifest 예 | 실행 표현 |
|---|---|---|
| uint64 | `{"kind":"uint64","value":"5"}` | `5n` |
| boolean | `{"kind":"boolean","value":true}` | `true` |
| bytes | `{"kind":"bytes","hex":"0001feff"}` | `Uint8Array([0,1,254,255])` |
| array | `{"kind":"array","items":[{"kind":"uint64","value":"5"}]}` | `[5n]` |
| struct | `{"kind":"struct","fields":{"enabled":{"kind":"boolean","value":true}}}` | `{enabled:true}` |

배열과 구조체 안에 다른 타입을 중첩할 수 있습니다. 사용자가 JavaScript 표현식을 직접 보내는 방식은 허용하지 않습니다.
Bytes 길이, 배열의 길이/요소 타입, 구조체 필드가 컴파일된 회로 선언과 맞아야 합니다. 데이터 표현 검사는 PC/Android/Rust에서, 실제 회로 타입 검사는 생성된 컨트랙트 JS에서 합니다. 현재 pack 단계에서 contract-info의 타입 전체를 대조하지는 않습니다.

제한: 인자 16개, 전체 인자 합계 256노드, 루트부터 8단계 중첩, 배열 64요소, 구조체 32필드, Bytes 4096바이트. 구조체 필드명은 영문/숫자/밑줄만 사용하며 숫자로 시작할 수 없습니다. __proto__, constructor, prototype은 금지됩니다. Field/enum/Opaque와 복합 witness 반환은 미지원입니다.

## 적용 및 실행

1. Windows PowerShell에서 install.ps1 실행. 이전 파일 체크섬을 먼저 확인하고 백업 후 적용합니다.
2. WSL report-server에서 `npm test`와 `bash build-types.sh` 실행.
3. WSL native-verifier에서 아래 실행:

```bash
export CARGO_TARGET_DIR="$HOME/.cache/nightport-native-verifier/target"
cargo test && cargo build --release
```

4. Windows에서 JDK17로 APK 빌드/설치, adb reverse tcp:8787 tcp:8787 실행.
5. report-server에서 `node serve-verified.mjs ../nightport-fixture-types-normal/manifest.json 8787` 실행 후 새 QR 스캔.
6. 서버 종료 후 normal 대신 bad-boolean / bad-bytes / bad-array / bad-struct를 각각 실행. 마지막 normal 재실행.

정상은 PC 독립 증명 검증 PASS. 나머지는 execute 단계의 NIGHTPORT_BOOLEAN / NIGHTPORT_BYTES / NIGHTPORT_ARRAY / NIGHTPORT_STRUCT 거절이 관찰되면 TEST PASS입니다. 기대 거절은 암호학적 증거가 아닌 기기 보고입니다.
독립 검증이 manifest 인자와 실제 사용한 인자의 동등성까지 검증하는 것은 아닙니다. 기존 검증 범위를 유지합니다.

## 수정 파일

- typed-inputs.mjs: PC 재귀 데이터 검증과 JS 표현식 생성
- NightPortArguments.kt: Android 재귀 변환. NightPortInputs가 위임
- native-verifier/src/typed_arguments.rs: Rust 인자 형식 검증. 기존 증명 검증 로직은 유지
- typed-counter.compact, build-types.sh, make-type-fixtures.mjs: 정상 및 4가지 assertion 거절 번들 생성
- type-vectors.json: JS/Rust가 함께 읽는 정상·비정상 입력 테스트 벡터

## 확인 상태

PC 테스트 43개 통과(소켓 대신 메모리 내 요청 처리), Kotlin 입력 변환기와 기존 witness 연결부 컴파일 통과.
이 환경에서는 Compact 컴파일, Rust 빌드/테스트, 전체 APK 빌드, 새 번들의 실기기 증명을 실행하지 못했습니다. 위 명령으로 확인해야 합니다.

Compact 타입 표현 참고: https://docs.midnight.network/compact/reference/compact-reference
현재 문서와 프로젝트의 고정 컴파일러 버전은 다르므로 최종 지원 여부는 고정 버전 컴파일·실행 결과로 확인합니다.
