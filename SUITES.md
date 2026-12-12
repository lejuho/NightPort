# NightPort multi-case suites

한 QR로 컨트랙트 하나의 케이스 1~16개를 실행합니다. 각 케이스는 증명 회로를
선택할 수 있습니다. [다중 회로](MULTICIRCUIT.md) · [배포 상태](RELEASE-STATUS.md)

기본은 매 케이스 초기 상태입니다. 공통 산출물은 한 번 다운로드하며 해시를 확인하고,
케이스별 컨텍스트·키 저장소·보고서를 분리합니다. 순차 상태 전달은
[SCENARIO.md](SCENARIO.md), 예상 거절 후 복원은 [ROLLBACK.md](ROLLBACK.md)를 따릅니다.
독립 케이스와 달리 sequential 시나리오의 예상하지 않은 실패는 후속 실행을 중단합니다.

정상 호출은 native verifier로 검증합니다. 예상 거절은 기기 관찰과 PC 실행 비교이며
독립 증명이 아닙니다. 미실행·미전송 케이스는 완료 PASS로 세지 않습니다.
같은 QR로 새 실행을 시작할 수 없으므로 재시도는 새 서버 세션을 만드세요.
프로세스 종료 후 이어 실행은 지원하지 않습니다.

## 실행과 보고서

```bash
nightport run --manifest ./mobile-bundle/manifest.json --usb
```

rc.4는 같은 터미널에 결과를 표시합니다. 폰에서도 완료를 확인한 뒤 Ctrl+C로 종료하세요.
과거 결과는 `nightport report --session UUID`로 확인합니다. npm 기본 저장 위치는
`~/.local/state/nightport/reports/verified`, 소스 런처는 `report-server/reports/verified`입니다.

suite의 `summary.json`에 전체 상태와 상세 경로가 있으며 각 케이스의 `result.json`에는
검증·비교 결과가 있습니다. source-only `summarize-suites.mjs`와 개별 check 스크립트는
선택적인 회귀 검사입니다. 일반 사용자에게 별도 터미널은 필요하지 않습니다.

기존 typed-counter 회귀 suite는 정상 → Boolean/Bytes/array/struct 거절 → 정상 순서이며,
기대 결과는 6/6 PASS, 독립 증명 2개입니다. 이 수치는 해당 fixture 기준이며 다른
suite의 증명 수와 assertion 수는 설정에 따라 다릅니다.
