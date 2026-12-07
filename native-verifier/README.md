# NightPort 독립 증명 검증기 (현재 counter fixture 전용)

상태: 공식 ledger-8.1.3 소스 API에 맞춰 작성했습니다. 이 작업 환경에는 Rust/Cargo가 없고 WSL 실행도 차단되어 **컴파일 및 네이티브 검증은 아직 실행하지 못했습니다.** PASS를 확인하기 전까지 앱의 independentlyVerified는 false로 유지하세요.

## 왜 npm Ledger로 끝내지 않았나

추출한 3,307바이트 트랜잭션을 ledger-v8@8.1.3으로 파싱했습니다. 증명 본문 2,912바이트를 전부 0으로 바꾸어도 WASM wellFormed / apply가 성공했습니다. verifyContractProofs=true도 결과가 같았습니다. 따라서 해당 경로는 독립 암호 검증으로 사용하면 안 됩니다. 공식 Rust 소스는 proof-verifying feature가 없으면 proof_verify가 Ok(())를 반환합니다.

이 구현은 그 분기를 사용하지 않고 네이티브 transient_crypto::proofs::VerifierKey::verify를 직접 호출합니다. Cargo에서 ledger 기본 feature를 끈 것은 전체 원장 검증용 내장 키를 불필요하게 포함하지 않기 위해서이며, 직접 호출한 암호 검증 함수는 feature에 따른 no-op 분기를 거치지 않습니다.

## 실행 (WSL Ubuntu)

```bash
cd /mnt/c/Users/USER/source/NightPort-android/native-verifier
bash run.sh
```

Rust/Cargo가 없으면 https://rustup.rs 의 Linux 설치 안내를 따라 설치하고 새 셸에서 재실행합니다. Rust edition 2024를 지원하는 Rust 1.85 이상이 필요하며, 의존성이 더 높은 버전을 요구할 수 있으므로 최신 stable을 사용하세요. Linux C 링커가 없으면 Ubuntu의 build-essential도 필요합니다. 첫 빌드는 GitHub/Crates.io 다운로드와 네이티브 컴파일 때문에 오래 걸릴 수 있습니다. Cargo.lock이 생성되면 프로젝트에 보관하세요.

결과는 verification-input/independent-verification.json에 저장됩니다. 실행 전 NOT_RUN/false를 기록하므로 빌드 실패를 이전 PASS로 착각하지 않습니다. 원본 local-result.json은 덮어쓰지 않습니다.

## PASS 조건

1. 받은 색인의 contract/environment/cases/compatibility가 PC fixture manifest와 일치.
2. 색인 파일 크기와 SHA-256이 PC에 있는 실제 파일과 일치. VK도 PC 파일 사용.
3. 트랜잭션의 네트워크·주소·entry point를 확인. 현재는 intent/action/call 각각 하나인 increment만 허용.
4. 트랜잭션에서 공개 입력을 직접 계산하고 원본 증명을 실제 네이티브 verifier로 검증.
5. 동일 길이의 0 증명, 1비트 변조 증명, 주소를 바꾼 공개 입력을 모두 거절.

세 가지 음성 대조군까지 거절한 뒤에만 independentlyVerified=true를 기록합니다. native verifier가 오류나 panic으로 중단되면 PASS로 처리하지 않습니다.

## 검증 범위

해당 verifier key에 대해 컨트랙트 호출 증명이 성립하는지 확인합니다. tx-params.json의 state_handle은 폰 프로세스 내부 핸들이므로 PC 상태로 사용하지 않습니다. 해당 JSON이나 폰의 local-result.json의 PASS를 검증 근거로 쓰지 않습니다.

원장 상태 전이·수수료·서명·온체인 배포·소스 재현 빌드·PC/폰 golden 실행 비교는 검증하지 않습니다. 가상 주소 11…11에서 생성한 오프라인 테스트 증명이므로 체인 제출 성공을 의미하지 않습니다. 검증 키의 신뢰 기준은 개발자가 보관한 PC fixture입니다. 블록체인에서 키를 읽어 온 것은 아닙니다.

PC 보고서 자동 업로드와 Android PASS 표시 연동은 포함하지 않습니다. 먼저 이 검증기가 원본과 변조본을 실제로 구분하는지 확인해야 합니다.

## 근거 소스

- https://github.com/midnightntwrk/midnight-ledger/blob/ledger-8.1.3/ledger/src/structure.rs — ProofMarker proof_verify, proof-verifying 분기
- https://github.com/midnightntwrk/midnight-ledger/blob/ledger-8.1.3/ledger/src/verify.rs — ContractCall.public_inputs
- https://github.com/midnightntwrk/midnight-ledger/blob/ledger-8.1.3/transient-crypto/src/proofs.rs — VerifierKey.verify, PARAMS_VERIFIER

Midnight 의존성은 위 태그의 commit b5d3e965a18e4cac17fac4f38446fc55c524439a에 고정했습니다.
