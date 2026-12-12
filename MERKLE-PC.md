# MerkleTree PC preparation / 머클트리 PC 기준 테스트

This page is the PC-only fixture builder. Mobile insert/root support is included in
the rc.2 APK; see [MERKLE.md](MERKLE.md). PC 실행만으로 모바일 증명 성공을 판단하지 않습니다.

## 실행

WSL Ubuntu-24.04, 프로젝트 report-server에서:

    node --test merkle.test.mjs typed-inputs.test.mjs
    bash build-merkle-pc.sh

컴파일러 0.31.0으로 MerkleTree<8, Bytes<32>>를 컴파일합니다. 생성된 JS를 PC 런타임 0.16.0에서 실행해 초기 루트, leaf 0x11… 삽입 후 루트, leaf 0x22… 삽입 후 루트를 읽습니다. root()는 TypeScript API이며 Compact에서는 checkRoot()를 사용합니다.

한 시나리오의 다섯 호출: empty-root → insert-first → first-root → insert-second → second-root.
세 부정 대조군: 첫 삽입 후 빈 루트, 두 번째 삽입 후 이전 루트, 다른 leaf를 삽입한 뒤 기존 기준 루트를 확인. 모두 NIGHTPORT_ROOT_MISMATCH로 거절되어야 합니다.

테스트 입력에 Field를 추가했습니다. 0.16.0 MAX_FIELD 범위를 넘거나 음수·선행 0·숫자 JSON 입력이면 거절합니다. bigint는 10진 문자열로 전달하며 기존 Uint64 제한은 유지합니다.

## 모바일 연결

원본 SDK의 빈 트리 생성·leafHash 바인딩 제한은 NightPort의 merkle-bridge.js가
보완합니다. 실제 네이티브 연산을 사용하는 구현은 [MERKLE.md](MERKLE.md)를 참고하세요.
이 PC 빌더 자체는 QR 서버를 시작하지 않습니다.

## 검증 범위

PC 기준 루트는 같은 컴파일 산출물에서 생성하므로 독립적인 Merkle 알고리즘 구현과의 대조가 아닙니다. steps는 진행 카운터이며 트리 스냅샷이 아닙니다. 포함 경로 witness, 포화/초기화, 폰 증명, 독립 증명 검증, 온체인 제출은 이 PC 검사에 포함되지 않습니다.

Node 테스트 통과와 실제 컴파일·PC 실행·실기기 증명 통과는 각각 구분해 기록하세요.
