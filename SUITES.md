# NightPort multi-case suite

QR 한 번으로 같은 컨트랙트·회로의 2~16개 케이스를 순차 실행합니다. 단일 케이스 번들도 기존 방식으로 실행됩니다.

## 동작

- PC가 공통 파일과 전체 cases를 스냅샷합니다. QR 해시는 전체 번들 및 하위 케이스 해시·경로를 묶습니다.
- 폰은 공통 산출물을 한 번 다운로드합니다. 하위 번들의 해시와 원래 케이스·환경·파일 목록이 일치하는지 확인합니다.
- 케이스마다 새 폴더, 새 실행 컨텍스트, 새 witness provider와 키 저장소를 사용합니다. 공통 산출물은 읽기만 공유하고 매번 해시를 검사합니다.
- 정상 케이스는 기존 PC native verifier로 검증합니다. 예상 거절은 기기 관찰과 기대값 비교입니다.
- 실패해도 다음 케이스를 실행합니다. 결과를 보내지 못한 케이스가 하나라도 있으면 전체 결과는 INCOMPLETE입니다.
- 동일 QR로 새 실행을 시작하면 409로 거절합니다. 재시도하려면 서버를 종료하고 새 세션을 생성하세요. 앱 종료 후 이어 실행은 미지원입니다.

## 적용·실행

Windows PowerShell에서 install.ps1을 실행한 뒤 APK를 빌드하고 설치합니다. 기존 파일은 백업하고, 로컬 변경이 발견되면 설치를 중단합니다.

WSL report-server:

```bash
npm test
node make-type-suite.mjs
node serve-verified.mjs ../nightport-fixture-types-suite/manifest.json 8787
```

이미 성공한 typed-counter의 다섯 번들을 사용합니다. Compact 및 Rust 재빌드는 필요 없습니다.
정상 → bad-boolean → bad-bytes → bad-array → bad-struct → normal-after 순서로 자동 실행합니다.
모든 케이스는 첫 normal fixture의 blockTimeSecs를 공통으로 사용합니다.

## 보고서

PC reports/verified/<suite-id>/summary.json: 전체 상태, 케이스별 결과와 상세 파일 위치.
PC reports/verified/<suite-id>/cases/<case-session-id>/result.json: 기존 형식의 케이스별 결과.
폰: 다운로드 폴더/suite-summary.json 및 case-0, case-1, ... 하위 보고서.

`node summarize-suites.mjs`로 가장 최근 suite를 확인합니다. 기존 summarize-tests.mjs는 단일 케이스 세션 조회용으로 유지합니다.
기대 결과: PASS 6/6, FAIL 0, INCOMPLETE 0, 독립 검증 증명 2개. 예상 거절 4개는 independentlyVerified=false입니다.

## 범위

한 suite 안에서 컨트랙트와 회로는 하나입니다. 상태를 이어가는 시나리오나 실패 후 동일 상태의 롤백 검사가 아닙니다.
기존 버전·인자·witness 제한과 호출 증명만 독립 검증하는 범위는 유지됩니다.
서버의 케이스 격리·판정·저장·재전송 테스트는 메모리 내 요청과 모의 native verifier로 수행했습니다.
Kotlin 변경 코드의 컴파일 및 실제 fixture 사본으로 6케이스 번들 생성도 확인했습니다. 전체 APK 빌드와 새 흐름의 실기기 실행은 사용자의 환경에서 확인해야 합니다.
