# MerkleTree mobile insert/root checks

> Current baseline: CLI rc.5 + APK/verifier rc.2. [Installation](FIRST-PASS.md) ·
> [Release status](RELEASE-STATUS.md). Build/check scripts below are source-checkout
> regression tools, not npm commands. rc.5 displays results in the running terminal;
> confirm the phone result, then Ctrl+C. Additional checkers are optional and may
> test fixture-specific properties beyond the summary. Rebuild binaries only when
> changing their source; the released components already contain this support.


Compact 0.31.0 / runtime 0.16.0 / Kuira 0.1.0-alpha05 only.

## 구현

NightPort의 APK asset merkle-bridge.js가 생성된 Compact 코드를 실행하기 전에 로드됩니다. 빈 트리는 공식 boundedMerkleTree 직렬화로 초기화하고, 삽입 및 루트 검사는 기존 Kuira contractQuery 네이티브 VM이 처리합니다. leafHash는 공식 mdn:lh 도메인과 정렬 정보를 기존 native persistentHashAligned로 전달해 폰에서 계산합니다. PC 해시나 루트를 대입해 실행 결과를 만드는 방식이 아닙니다.

Field 입력은 PC·Android·Rust 검증기에 동일한 0.16.0 범위로 추가됩니다. 공유 입력 벡터가 Node/Rust 경계값을 검사합니다. rc.2 APK·검증기는 이 기능을 포함합니다. 아래 Cargo/APK 빌드는 소스 변경을 시험할 때만 필요합니다.

## 실행

WSL: export CARGO_TARGET_DIR="$HOME/.cache/nightport-native-verifier/target"; cd native-verifier; cargo test && cargo build --release

PowerShell: .\scripts\dev.ps1 -Distro Ubuntu-24.04 -Fixture merkle

USB 모드는 -Usb를 추가합니다. ngrok은 기본 모드입니다.

종료 후 WSL report-server: node summarize-suites.mjs; node check-merkle.mjs

완료 기준: empty-root, insert-first, first-root, insert-second, second-root 다섯 케이스가 모두 PASS, independentlyVerified=true, executionComparison=MATCH.

## 검증과 한계

기기 native probe에서 해시 4개와 원장 명령 14개의 PC 일치를 확인했습니다. 이는 네이티브 연산 경로 검사이며 APK에서 회로 실행/증명까지 통과했다는 뜻은 아닙니다. 본 패치의 최종 실기기 판정은 위 다섯 증명의 검증 결과로 합니다.

JS 트리 객체는 빈 트리 생성만 제공합니다. TypeScript ledger.tree.root/pathForLeaf/rehash/update 등 전체 자료구조 API를 구현한 것이 아닙니다. 실제 트리 갱신은 Compact 회로의 원장 명령으로 실행해야 합니다. 깊이 8, Bytes<32> leaf의 다섯 단계가 검증 대상입니다. Merkle 경로 witness·포화·reset·대형 트리 성능·온체인 제출은 별도 검증이 필요합니다. steps는 진행 카운터이며 트리 스냅샷이 아닙니다.

PC 실행 비교는 기기가 보고한 실행 데이터와의 비교이고, 호출 증명의 암호학적 검증과 구분됩니다. 실제 비밀 대신 테스트 데이터만 사용하세요.
