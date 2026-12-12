# NightPort 독립 호출 증명 검증기

현재 검증기는 counter 전용이 아닙니다. manifest에서 선택한 회로와 PC 검증 키를
사용합니다. 배포 조합은 CLI rc.4 + Linux x64 검증기 rc.2이며,
[첫 PASS](../FIRST-PASS.ko.md)의 `quickstart`는 빌드 없이 검증기를 설치합니다.
[배포 상태와 실기기 검증](../RELEASE-STATUS.md)을 참고하세요.

## 설치와 소스 빌드

일반 사용자는 `nightport setup --usb` 또는 신뢰한 릴리스 manifest로 설치합니다.

```bash
nightport verifier install --manifest ./verifier-release.json
nightport verifier status
```

소스 개발자는 프로젝트 루트 WSL에서 Rust/Cargo와 C 빌드 도구를 준비한 뒤:

```bash
export CARGO_TARGET_DIR="$HOME/.cache/nightport-native-verifier/target"
cargo build --manifest-path native-verifier/Cargo.toml --release --locked
```

런처는 `NIGHTPORT_NATIVE_VERIFIER`, 설치된 릴리스, 위 개발 빌드 순서로 검증기를
선택합니다. 개발 빌드를 시험할 때는 환경변수로 실행 파일을 명시하세요. 설치된
릴리스가 있으면 Cargo 빌드만으로 자동 전환되지 않습니다.

직접 호출 형식은 `nightport-native-verifier <verification-input-dir> <fixture-dir> <output.json>`입니다.
기존 `run.sh <project-root>`는 옛 counter verification-input 회귀용입니다.
일반 폰 세션은 `nightport run`으로 실행하세요.

## PASS 조건과 범위

PC fixture의 파일 크기·SHA-256·메타데이터를 검사하고, 트랜잭션의 네트워크·주소·
entry point가 선택된 회로와 일치하는지 확인합니다. 단일 intent/action/call을
지원하며 DUST 증명과 자산 전송은 제외합니다. 공개 입력을 트랜잭션에서 계산하고
공식 Rust `VerifierKey::verify`로 호출 증명을 검사합니다.

동일 길이의 0 증명, 1비트 변조 증명, 변경된 주소의 공개 입력을 모두 거절해야
독립 검증 PASS입니다. 오류나 panic은 PASS로 처리하지 않습니다.
현재 native report의 adapterVersion은 5이고 범위는 `single-contract-call-proof-only`입니다.
이는 CLI rc 버전과 다른 식별자입니다.

전체 원장 상태 전이·수수료·서명·온체인 제출·소스 재현 빌드는 검증하지 않습니다.
키의 신뢰 기준은 PC fixture입니다. 실행 비교와 assertion은 서버의 별도 검사이며,
기기가 보고한 데이터 전체를 증명에 암호학적으로 결합하지 않습니다.

## 구현 근거

ledger-v8 WASM의 파싱/wellFormed/apply 성공을 독립 증명 검증으로 사용하지 않습니다.
네이티브 검증기는 proof-verifying feature의 no-op 경로 대신 암호 검증을 직접 호출합니다.
Midnight 의존성은 ledger-8.1.3의
`b5d3e965a18e4cac17fac4f38446fc55c524439a`에 고정되어 있습니다.
구현은 `src/main.rs`, 의존성은 `Cargo.toml`과 `Cargo.lock`을 참고하세요.
