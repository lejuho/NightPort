# MerkleTree PC preparation / 머클트리 PC 기준 테스트

This is PC preparation, NOT completed mobile MerkleTree support.
현재 패치는 모바일 지원 완료본이 아닙니다. 기존 Map/다른 테스트와 APK는 변경하지 않습니다.

## 실행

WSL Ubuntu-24.04, 프로젝트 report-server에서:

    node --test merkle.test.mjs typed-inputs.test.mjs
    bash build-merkle-pc.sh

컴파일러 0.31.0으로 MerkleTree<8, Bytes<32>>를 컴파일합니다. 생성된 JS를 PC 런타임 0.16.0에서 실행해 초기 루트, leaf 0x11… 삽입 후 루트, leaf 0x22… 삽입 후 루트를 읽습니다. root()는 TypeScript API이며 Compact에서는 checkRoot()를 사용합니다.

한 시나리오의 다섯 호출: empty-root → insert-first → first-root → insert-second → second-root.
세 부정 대조군: 첫 삽입 후 빈 루트, 두 번째 삽입 후 이전 루트, 다른 leaf를 삽입한 뒤 기존 기준 루트를 확인. 모두 NIGHTPORT_ROOT_MISMATCH로 거절되어야 합니다.

테스트 입력에 Field를 추가했습니다. 0.16.0 MAX_FIELD 범위를 넘거나 음수·선행 0·숫자 JSON 입력이면 거절합니다. bigint는 10진 문자열로 전달하며 기존 Uint64 제한은 유지합니다.

## 확인된 모바일 차단 지점

사용자의 Gradle 캐시 compact-engine-0.1.0-alpha05.aar에서 직접 assets/runtime/compact-runtime-iife.js를 추출하고 VM으로 확인했습니다.

- StateBoundedMerkleTree.prototype에는 constructor만 있습니다.
- StateValue.newBoundedMerkleTree가 undefined입니다.
- leafHash()는 new Uint8Array(32)를 반환합니다.

다음 작업은 컴파일된 생성자가 요구하는 트리 초기화·직렬화와 실제 네이티브 트리/해시 연산을 연결하는 것입니다. 임의의 빈 루트나 0 해시로 대체하지 않습니다. Kotlin 소스는 Maven에 배포되지만 SDK 저장소의 네이티브 소스는 공개 저장소에서 제공되지 않는다고 README가 안내합니다.
https://github.com/kuiralabs/kuira-sdk-android#source-code

이 패치는 QR 서버를 실행하지 않고 PC 검사 후 종료합니다. APK/Rust verifier의 Field 확장과 모바일 네이티브 연동은 아직 설치하지 않습니다. 생성된 번들을 기존 APK에서 실행하지 마세요.

## 검증 범위

PC 기준 루트는 같은 컴파일 산출물에서 생성하므로 독립적인 Merkle 알고리즘 구현과의 대조가 아닙니다. steps는 진행 카운터이며 트리 스냅샷이 아닙니다. 포함 경로 witness, 포화/초기화, 폰 증명, 독립 증명 검증, 온체인 제출은 이 PC 검사에 포함되지 않습니다.

이 환경에서는 WSL 실행이 E_ACCESSDENIED로 차단되어 실제 Compact 컴파일·PC 시나리오 실행은 사용자의 WSL에서 확인해야 합니다. Node 테스트 통과와 컴파일/실기기 통과는 별개입니다.
