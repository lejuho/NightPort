# PC / Android execution comparison

> Current baseline: CLI rc.5 + APK/verifier rc.2. [Installation](FIRST-PASS.md) ·
> [Release status](RELEASE-STATUS.md). Build/check scripts below are source-checkout
> regression tools, not npm commands. rc.5 displays results in the running terminal;
> confirm the phone result, then Ctrl+C. Additional checkers are optional and may
> test fixture-specific properties beyond the summary. Rebuild binaries only when
> changing their source; the released components already contain this support.


이 기능은 PC의 공식 compact-runtime 0.16.0 실행 결과와 폰이 보고한 실행 데이터를 비교합니다.
증명의 암호학적 유효성 판정과 별도이며, 비교를 켠 케이스는 둘 중 하나라도 실패하면 테스트 FAIL입니다.

## 비교 대상

정상 케이스: proofData의 input, output, publicTranscript, privateTranscriptOutputs 네 필드.
거절 케이스: PC도 execute 단계에서 같은 NIGHTPORT_ assertion으로 거절했는지.
객체 키 순서는 정렬하지만 배열 순서·숫자/문자열 타입·Bytes 내용은 유지합니다.
상태 핸들, 증명 바이트, 실행 시간, gas는 비교하지 않습니다.

manifest의 executionComparison.mode를 proof-data-v1로 켜면 서버 시작 전에 스냅샷된 컨트랙트를 Node 자식 프로세스로 실행합니다.
각 케이스를 두 번 새로 실행해 재현되는지 확인하고 pc-reference.json에 저장합니다.
PC 기준 실행이 실패하면 QR을 발급하지 않습니다. 기준값 대신 폰 결과를 복사하거나 실패를 무시하지 않습니다.
폰은 tx-params.json의 proof_data를 보고서에 포함합니다. 이 데이터에는 witness 출력도 포함됩니다. 테스트용 데이터를 사용하세요.

## 초기 환경

기본은 초기 private state {}, 생성자 인자 없음이며 [초기화](INITIALIZATION.md)로 바꿀 수 있습니다. undeployed 네트워크로 실행합니다.
Node와 QuickJS의 시간은 manifest blockTimeSecs에 고정하고 Math.random은 거절합니다.
증명 생성은 기존대로 난수를 사용할 수 있으며 증명 바이트 자체를 같다고 요구하지 않습니다.
지원하지 않는 상태 직렬화(push의 불투명 인코딩 등)는 비교에서 제외하지 않고 오류로 중단합니다.

## 판정의 한계

MATCH는 폰이 보고한 네 필드가 PC 기준값과 같다는 뜻입니다. 폰의 보고 데이터와 제출된 증명 사이의 암호학적 연결은 확인하지 않습니다.
전체 초기/최종 원장 상태와 private state를 직접 대조하는 기능도 아닙니다. Counter의 상태 변경처럼 transcript만으로 모든 상태를 특정할 수 없는 경우를 구분해야 합니다.
기준 실행은 별도 프로세스와 시간 제한을 사용하지만 보안 샌드박스는 아닙니다. 개발자가 신뢰하는 컨트랙트 코드를 실행하는 테스트 도구입니다.

## 실행

rc.2 APK·검증기를 사용합니다. 프로젝트 CLI pack은 실행 비교를 활성화합니다.
아래는 이미 생성된 옛 typed-counter suite에 비교 설정을 붙이는 소스 회귀 절차입니다.
WSL report-server에서:

```bash
npm install --ignore-scripts
npm test
node enable-equivalence.mjs ../nightport-fixture-types-suite/manifest.json
node serve-verified.mjs ../nightport-fixture-types-suite/manifest.equivalence.json 8787
```

새 QR 한 번으로 6개 케이스를 실행합니다. `node summarize-suites.mjs`에서 정상 proofData MATCH 2개와 assertion MATCH 4개, 총 6/6 MATCH를 기대합니다.
Rust나 Compact 재빌드는 필요 없습니다.

## 검증 상태

실기기 BBoard 결과는 [배포 상태](RELEASE-STATUS.md)에 기록되어 있습니다.
새 프로젝트는 새 세션으로 확인해야 합니다. Node/Kuira 직렬화가 다르면 MISMATCH나
기준 실행 오류로 표시합니다. 모의 verifier 테스트 통과는 실제 증명 검증이 아닙니다.
