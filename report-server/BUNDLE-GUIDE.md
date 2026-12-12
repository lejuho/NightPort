# NightPort: 내 컨트랙트 테스트하기

현재 기준은 CLI rc.5 + APK·검증기 rc.2입니다. 설치는 [첫 PASS](../FIRST-PASS.ko.md),
전체 설정은 [프로젝트 CLI](../PROJECT-CLI.md)를 참고하세요.
자동 후보 목록·폴더 탐색은 [rc.5 기능](../RELEASE-STATUS.md)입니다.

## 컴파일·설정·실행

자기 프로젝트 폴더의 WSL/Linux에서 실제 경로로 바꾸어 실행합니다.

```bash
nightport compile --source path/to/contract.compact --managed build/my-contract
nightport inspect --managed ./build/my-contract
nightport init --managed ./build/my-contract --tests ./test/mobile.json
# TODO 입력, 초기화, witness, 기대 결과를 편집
nightport doctor --managed ./build/my-contract --tests ./test/mobile.json
nightport pack --managed ./build/my-contract --tests ./test/mobile.json --out ./mobile-bundle
nightport run --manifest ./mobile-bundle/manifest.json --usb
```

`--out`은 새 폴더여야 합니다. 설정이나 witness 코드를 고치면 새 번들에 pack하고
새 QR로 실행합니다. USB reverse는 런처가 설정합니다. `run`에서 `--usb`를 생략하면
ngrok를 시작하므로 미리 설치·인증해야 합니다.

## 설정 범위

- 컨트랙트 하나, impure proof circuit 1~16개, 케이스 1~16개. pure helper는 JS에 유지합니다.
- [입력 타입](../TYPES.md): uint64, field, boolean, bytes, string, array, struct.
- [witness](../CLI-TYPES.md): typed 상수와 제한된 정책 또는
  [동기 JS 모듈](../WITNESS-MODULES.md). 인자 있는 witness도 모듈로 구현합니다.
- [초기화](../INITIALIZATION.md): typed 생성자 인자와 초기 private state.
- 기본은 케이스마다 초기 상태. [시나리오](../SCENARIO.md)와
  [롤백](../ROLLBACK.md)은 상태를 이어갑니다.
- [기대값](../ASSERTIONS.md)과 [예상 거절](../REJECTIONS.md)을 명시하세요.

정적 검사 성공은 실행·증명 성공을 보장하지 않습니다. 외부 API·지갑·온체인 상태
가져오기·교차 컨트랙트 호출은 지원하지 않습니다. 임의 코드의 보안 격리 도구가 아닙니다.

## 결과

rc.5는 같은 터미널에 결과를 표시합니다. 폰에서도 완료를 확인한 뒤 Ctrl+C로 종료하세요.
과거 결과는 `nightport report --session UUID`로 봅니다. npm 보고서는
`~/.local/state/nightport/reports/verified`에 저장됩니다.

정상 증명은 독립 검증과 실행 비교·선언한 assertion을 확인합니다. 예상 거절은
독립 증명이 아니며, 거절·롤백·관찰값 비교가 보고된 데이터 전체의 암호학적 인증을
뜻하지 않습니다. witness 출력이 PC에 포함될 수 있으므로 테스트 데이터만 사용하세요.
