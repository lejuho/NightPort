# Expected rejection reporting

> Current baseline: CLI rc.5 + APK/verifier rc.2. [Installation](FIRST-PASS.md) ·
> [Release status](RELEASE-STATUS.md). Build/check scripts below are source-checkout
> regression tools, not npm commands. rc.5 displays results in the running terminal;
> confirm the phone result, then Ctrl+C. Additional checkers are optional and may
> test fixture-specific properties beyond the summary. Rebuild binaries only when
> changing their source; the released components already contain this support.


정상 케이스는 기존처럼 폰에서 증명하고 PC의 native verifier로 독립 검증합니다.
거절 케이스는 폰이 보고한 실행 단계·예외 타입·assertion 코드를 서버의 manifest 기대값과 비교합니다.

```json
{"outcome":"reject","stage":"execute","code":"NIGHTPORT_SECRET_MISMATCH"}
```

`CircuitExecutionException`, `execute`, 정확한 assertion 코드가 모두 맞아야 TEST PASS입니다.
다른 오류 또는 예상 밖 실행 성공은 FAIL입니다. 네트워크 실패는 예상 거절로 취급하지 않습니다.
성공한 거절 테스트도 `independentlyVerified:false`, `trust:"device-reported"`입니다.
폰이 실제로 실패했다는 암호학적 증거가 아니며, 변조된 기기 보고서를 탐지하는 기능은 없습니다.

PC는 POST /reports의 `kind:"execution-observation"`을 받아 result.json에 저장합니다.
원본 오류 메시지·스택·witness는 이 보고서에 보내지 않습니다. 상세 오류는 폰 runner-error.txt에 남습니다.
동일 결과 재전송은 같은 runId를 반환하고 다른 결과는 409로 거절합니다.

## 실행

WSL의 report-server에서 `npm test`, `node make-input-fixtures.mjs`를 실행합니다.
기존에 컴파일한 guarded-counter 산출물을 사용하며 Rust 재빌드는 필요 없습니다.
rc.2 APK·검증기에 거절 보고 기능이 포함돼 있어 재빌드할 필요가 없습니다.
normal → bad-secret → bad-amount → normal을 매번 새로운 서버 세션과 QR로 실행합니다.
`node summarize-tests.mjs`로 최근 결과를 확인합니다.

정상 PASS 2개만 independentlyVerified=true이고, 예상 거절 PASS 2개는 false여야 합니다.
마지막 정상 재실행은 새 테스트 세션의 회복 여부를 확인합니다. 같은 컨트랙트 상태를 이어 실행하는 롤백 검사는 아닙니다.

## 검증 범위

PC 정책·세션·보고서 테스트는 메모리 내 HTTP handler 호출로 확인했습니다.
새 fixture의 실기기 결과는 해당 세션에서 확인합니다. BBoard 배포 검증은 [배포 상태](RELEASE-STATUS.md)를 참고하세요.
독립 증명 검증 범위는 단일 호출입니다. PC 기준 실행 비교는 별도이며, 온체인 상태 전이·수수료·서명·소스 재현은 검증하지 않습니다. 자유 형식 Compact assertion은 [BBoard의 정확한 오류 매핑](BBOARD-EXTERNAL.md)을 참고하세요.
