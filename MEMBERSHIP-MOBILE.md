# Mobile Merkle membership bridge

## 구성

Compact 0.31.0 / runtime 0.16.0 / Kuira alpha05를 유지합니다. SDK의 기존 `.so`를 교체하지 않습니다.

`QuickJS hash-bridge.js → SDK callback → NightPortCrypto.kt → libnightport_hash.so → Midnight transient-crypto`

암호 함수는 PC 검증기와 같은 ledger revision `b5d3e965a18e4cac17fac4f38446fc55c524439a`의 `transient_hash`, `degrade_to_transient`를 호출합니다. 새 암호 알고리즘이나 PC 결과 캐시는 없습니다. 콜백은 내부 전송 통로이며 Compact witness를 추가하거나 private state를 변경하지 않습니다.

`transientHash`는 현재 Field 원자 1~64개를 지원합니다. 멤버십 회로의 두 Field 해시에 해당합니다. Bytes/옵션 등 다른 alignment의 transientHash는 명시적으로 거부합니다. `degradeToTransient`는 Bytes<32> 전체 범위를 받습니다.

## 최초 빌드

WSL Ubuntu-24.04의 프로젝트 루트:

```bash
bash scripts/build-native-hash.sh
```

PC WASM에서 만든 80개 벡터를 호스트 Rust 해시와 비교합니다. Linux NDK가 없으면 Google 저장소에서 NDK r27d를 내려받아 체크섬 확인 후 사용자 캐시에 설치합니다. 이미 있다면 `ANDROID_NDK_HOME`에 Linux NDK 경로를 지정하세요. Windows NDK 경로는 사용할 수 없습니다. 최초 다운로드는 수백 MB이고 Rust 최초 빌드는 시간이 걸릴 수 있습니다.

arm64-v8a용 라이브러리를 빌드해 앱 jniLibs에 넣고 PC 검증기도 재빌드합니다. 현재 배포 스크립트의 지원 기기는 arm64 Android입니다. 라이브러리 바이너리는 Git에 넣지 않습니다. 생성된 Cargo.lock은 의존성 재현을 위해 커밋하세요.

PowerShell:

```powershell
.\scripts\dev.ps1 -Distro Ubuntu-24.04 -Fixture membership -RebuildApk
```

USB 통신에는 `-Usb`를 추가합니다. 앱 최초 실행에서도 같은 80개 벡터로 ARM 네이티브 해시를 검사합니다. 실패하면 회로 실행을 중단합니다.

WSL report-server:

```bash
node summarize-suites.mjs
node check-membership.mjs
```

완료 기준: 정상 3개는 PC 독립 증명 검증, 잘못된 leaf/경로/오래된 루트 3개는 예상한 execute 오류, PC 실행 비교 6개 MATCH. 실패 케이스는 기기 관찰이며 암호학적으로 검증한 거절 증명이 아닙니다. 온체인 제출은 하지 않습니다.

각 케이스는 새로운 상태에서 고정 테스트 leaf 두 개를 삽입합니다. 폰에서 경로를 생성하는 지갑 기능이나 실패 후 같은 상태의 롤백 검증은 아닙니다.

## 검증 상태

전달 환경에서는 WSL/Rust/NDK 및 실기기 실행을 완료할 수 없습니다. Node 회귀 검사, 실제 컴파일 산출물과 SDK JS를 이용한 PC 통합 검사, Kotlin 컴파일을 수행하며, 호스트 Rust와 ARM 비교/폰 증명은 위 명령으로 확인해야 합니다. 빌드 성공 전에 기존 APK로 테스트하지 마세요.
