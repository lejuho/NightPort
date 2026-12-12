# NightPort

[English](README.md) · 한국어

Compact 컨트랙트 테스트 번들을 QR로 Android 폰에 전달하고, 폰에서 실행·증명한 뒤
PC에서 호출 증명을 독립 검증하는 개발 도구입니다. 지원되는 컨트랙트는 APK 재설치
없이 번들을 바꿔 시험합니다. 테스트에는 온체인 제출·지갑 충전·DUST가 필요 없습니다.

## 설치부터 첫 PASS까지

CLI **0.6.1-rc.5** + APK·검증기·예제 **v0.6.1-rc.2**를 사용합니다.
PC는 Node.js 22+, Linux x64(검증 환경: WSL Ubuntu 24.04), 폰은 Android 11 이상입니다.
USB에는 Android platform-tools와 폰의 USB 디버깅 승인이 필요합니다.
[첫 PASS 가이드](FIRST-PASS.ko.md)에서 환경 준비와 문제 해결을 확인하세요.

WSL/Linux 터미널에서:

```bash
npm install --global nightport-verified-session@0.6.1-rc.5
nightport --version
nightport quickstart --usb --install-apk --lang ko
```

이미 릴리스 APK가 설치되어 있다면 `--install-apk`를 생략하세요. 검증기·예제의
다운로드와 해시 검사, 환경 점검, USB 설정, QR 실행을 자동으로 이어갑니다.
예제에는 저장소·Rust·Compact 컴파일러가 필요 없습니다. 서명이 다른 기존 앱을
자동 삭제하지 않으며, 충돌 시 안내하고 중단합니다.

폰으로 새 QR을 스캔해 실행하세요. **같은 터미널**에 결과가 표시됩니다.
BBoard 완료 기준은 독립 증명 **2개**, 실행 비교 **3/3**, assertion **9/9**입니다.
다른 작성자의 삭제 거절·롤백은 기기 관찰이며 세 번째 독립 증명이 아닙니다.
폰에서도 완료를 확인한 뒤 Ctrl+C로 종료하세요.

## 메뉴에서 폴더와 파일 고르기

```bash
nightport ui --lang ko
```

rc.5는 실행한 폴더 아래의 컴파일 결과·테스트 JSON·번들을 찾아 후보 목록으로
보여 줍니다. 폴더 탐색과 경로 직접 입력도 가능합니다. 홈에서 **테스트 실행 →
내 컨트랙트**를 선택하면 inspect → 테스트 초안/기존 파일 → doctor → pack → run으로
이어집니다. 초안의 TODO·witness 구현·기대값은 편집기에서 직접 작성하세요.
rc.4에는 후보 목록과 폴더 탐색이 없습니다. [버전별 차이](RELEASE-STATUS.md).

## 내 프로젝트: nightport 명령으로 실행

자기 프로젝트 폴더에서 실제 경로로 바꾸세요. 소스 컴파일에는 Compact와 0.31.0
컴파일러를 미리 설치해야 합니다. `nightport compile`은 해당 버전을 호출하며
컴파일러 자체를 설치하지 않습니다. 이미 컴파일했다면 첫 명령을 생략합니다.

```bash
nightport compile --source contracts/counter.compact --managed build/counter
nightport inspect --managed ./build/counter
nightport init --managed ./build/counter --tests ./test/mobile.json
# TODO 입력·witness·초기 상태·기대값을 편집
nightport doctor --managed ./build/counter --tests ./test/mobile.json
nightport pack --managed ./build/counter --tests ./test/mobile.json --out ./mobile-bundle
nightport run --manifest ./mobile-bundle/manifest.json --usb
```

컴파일·번들 출력은 새 폴더를 지정합니다. 설정이나 witness를 수정하면 새 번들로
pack하고 새 QR로 실행하세요. 전체 스키마는 [프로젝트 CLI](PROJECT-CLI.md)를 참고하세요.

## 준비·연결·결과 조회

```bash
nightport setup --usb
nightport doctor --environment --transport usb
nightport history
nightport report --session 세션_UUID --lang ko
nightport diagnose --session 세션_UUID --out ./diagnostics.json
```

보고서는 `~/.local/state/nightport/reports/verified`에 저장됩니다. 조회는 저장된
결과를 읽으며 증명을 새로 검증하지 않습니다. 진단 파일은 내용을 확인한 뒤 공유하세요.

무선은 같은 WSL에 ngrok 설치·인증 후 `nightport quickstart --ngrok`로 실행합니다.
이미 실행 중인 HTTPS 터널은 `--origin https://실제호스트`로 지정합니다.
`quickstart` 기본은 USB, `run` 기본은 ngrok입니다. 여러 USB 폰은 `--serial`로 선택합니다.

## 지원 범위와 검증 한계

Compact 0.31.0 / compact-runtime 0.16.0 / Kuira 0.1.0-alpha05 조합을 사용합니다.
타입 입력, typed·동기 모듈 witness, 생성자 초기화, 다중 회로·케이스와 순차 상태를
지원합니다. 새 컨트랙트·기기·런타임은 별도 실기기 검증이 필요합니다.

독립 검증은 개별 호출 증명입니다. 전체 원장 전이·수수료·서명·온체인 배포는 검사하지
않습니다. 실행 비교·거절·롤백·값 assertion은 관찰 기반이며 보고된 값 전체가 증명에
암호학적으로 연결됐다는 뜻은 아닙니다. witness 출력이 PC로 전송될 수 있으므로
테스트 데이터만 사용하세요. 세션 QR에는 접근 토큰이 들어 있으며 ngrok는 TLS를 종료합니다.

## 소스 개발자 문서

일반 사용 흐름은 위 `nightport` 명령으로 끝납니다. 앱·검증기 빌드, 내장 fixture
컴파일, 상세 회귀 검사는 [DEV-SCRIPTS.md](DEV-SCRIPTS.md),
[서버 개발](report-server/README.md), [검증기](native-verifier/README.md),
[소스 빌드 재현](QUICKSTART-CLEAN.ko.md)을 참고하세요.

[입력](INPUTS.md) · [witness](WITNESS-MODULES.md) · [초기화](INITIALIZATION.md) ·
[기대값](ASSERTIONS.md) · [실행 비교](EXECUTION-COMPARISON.md)

Kuira Starter에서 출발한 프로젝트입니다. 원본 안내는 [README.UPSTREAM.md](README.UPSTREAM.md),
저작권·라이선스는 [UPSTREAM-LICENSE](UPSTREAM-LICENSE)를 보존합니다.
