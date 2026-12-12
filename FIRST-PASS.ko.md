# NightPort 첫 PASS: 설치부터 결과까지 한 터미널에서

> [Published rc.5 vs development features / 배포본과 개발 기능](RELEASE-STATUS.md)

[English](FIRST-PASS.md) | 한국어

CLI **0.6.1-rc.5**와 기존 **rc.2 APK·검증기·BBoard 예제**를 함께 사용합니다.
`quickstart`가 설치 준비·환경 점검·QR 실행을 이어서 수행하고, 결과는 같은 터미널에
자동 표시합니다. 예제 실행에는 저장소·Rust·Compact 컴파일러·지갑이 필요 없습니다.

## 1. 준비

- Linux x64 / WSL Ubuntu 24.04, Node.js 22 이상, npm, tar
- Android 11 이상 폰. 실기기 검증 모델은 Samsung SM-F731N입니다.
- USB 연결에는 Android platform-tools와 USB 디버깅 인증이 필요합니다.

Windows PowerShell에서 배포판을 선택합니다.

```powershell
wsl --list --verbose
wsl -d Ubuntu-24.04
```

실제 배포판 이름이 다르면 바꾸세요. 이후 명령은 같은 WSL에서 실행합니다.
`node --version`, `npm --version`을 먼저 확인하세요.
Node·WSL·platform-tools 설치와 ngrok 인증은 사전 준비 항목입니다.

## 2. CLI 설치 또는 업데이트

```bash
npm install --prefix "$HOME/nightport-cli-npm" --ignore-scripts nightport-verified-session@0.6.1-rc.5
cli="$HOME/nightport-cli-npm/node_modules/.bin/nightport"
"$cli" --version
```

`0.6.1-rc.5`가 나와야 합니다. 기존 rc.3과 같은 prefix에 업데이트해도 보고서는 유지됩니다.
전역 설치를 사용한다면 `npm install --global nightport-verified-session@0.6.1-rc.5` 후
`nightport`로 실행할 수 있습니다.

CLI는 npm에서, APK·검증기·예제는
[GitHub Releases](https://github.com/lejuho/NightPort/releases/tag/v0.6.1-rc.2)에서 받습니다.
npm 설치만으로 나머지가 설치되지는 않으며, 다음 명령이 다운로드와 설치를 담당합니다.

## 3. 한 명령으로 준비하고 실행

이전 QR 서버가 실행 중이면 먼저 Ctrl+C로 종료하세요.
폰에 릴리스 APK가 이미 설치돼 있다면:

```bash
"$cli" quickstart --usb --lang ko
```

최초 APK 설치 또는 명시적인 릴리스 업데이트가 필요하면 대신:

```bash
"$cli" quickstart --usb --install-apk --lang ko
```

검증기 설치, 예제 다운로드·고정 해시 확인·새 폴더에 압축 해제, 선택적 APK 설치,
환경 검사, ADB reverse 확인, QR 실행이 이어집니다.
APK는 `adb install -r`로 설치하며 기존 앱을 자동 삭제하지 않습니다.
디버그·릴리스 서명 충돌이 발생하면 앱 데이터를 어떻게 처리할지 사용자가 결정하도록 중단합니다.

여러 기기가 연결되어 있으면 `--serial 기기시리얼`을 추가하세요.
ADB 검색이 실패하면 `NIGHTPORT_ADB`에 실제 실행 파일의 WSL 경로를 설정합니다.
예: `/mnt/c/Users/윈도우사용자/AppData/Local/Android/Sdk/platform-tools/adb.exe`.
`unauthorized` 상태이면 폰 잠금을 풀고 USB 디버깅 인증을 허용하세요.

메뉴로 실행하려면 `"$cli" ui --lang ko` → **설치하고 예제 실행**을 선택합니다.
준비만 하려면 `"$cli" setup --usb --lang ko`를 사용합니다.

무선은 같은 WSL에 ngrok 설치·인증 후 `"$cli" quickstart --ngrok --lang ko`로 실행합니다.
이미 실행 중인 8787 포트 HTTPS 터널은 `--origin https://실제호스트`로 지정합니다.
`quickstart`의 기본 연결은 USB입니다. 일반 `run`은 `--usb`/`--origin`이 없으면 ngrok를 시작합니다.

## 4. 폰에서 실행하고 PASS 확인

앱에서 **새 QR**을 스캔해 시나리오를 실행하세요. 폰과 PC 터미널을 유지합니다.
같은 터미널에 다음 결과가 자동 표시됩니다.

```text
PASS — 세션 결과 <UUID>
PASS post: PROOF VERIFIED / MATCH
PASS other-take-down: EXPECTED REJECTION (device observation) / MATCH
PASS author-take-down: PROOF VERIFIED / MATCH
독립 증명 2개 · 실행 비교 3/3 MATCH · 값 assertion 9/9
```

**별도 터미널이나 보고서 스크립트는 필요 없습니다.** 폰이 최종 결과를 받아갈 수 있도록
서버는 유지됩니다. 폰에서도 완료를 확인한 뒤 Ctrl+C로 종료하세요.
실패·미완료는 FAIL/INCOMPLETE로 표시하며 PASS로 처리하지 않습니다.

과거 결과를 다시 볼 때만:

```bash
"$cli" history
"$cli" report --session 세션_UUID --lang ko
```

보고서는 `~/.local/state/nightport/reports/verified`에 저장됩니다.
`NIGHTPORT_DATA_DIR`를 바꿨다면 실행과 조회에 동일하게 설정하세요.
report 명령은 기존 PC 결과를 읽으며 증명을 다시 검증하는 명령은 아닙니다.

## 막혔을 때

실패 단계, 명령·오류, CLI·Node 버전, WSL 배포판, 폰 모델·Android 버전,
연결 방식과 세션 UUID를 기록하세요. 세션이 생겼다면 새 파일로 진단을 내보냅니다.

```bash
"$cli" diagnose --session 세션_UUID --out ./diagnostics.json
```

검토 후 공유하세요. 세션 QR·접속 토큰·실제 비밀값은 공유하지 마세요.
세션 생성 전에 실패했다면 명령과 오류만 전달하면 됩니다.

독립 검증은 성공한 두 호출의 증명에 적용합니다. 거절·롤백·값 비교·기기 정보는
관찰값이며 모든 값이 증명에 암호학적으로 묶였거나 기기 attestation이라는 뜻은 아닙니다.
온체인 제출은 없고, 모든 기기·Compact 코드의 호환성을 보장하지 않습니다.
예제 witness 키는 공개 더미 값 0x42·0x99입니다.

rc.4 로컬 후보의 실기기 세션 `c3a7bc73-bd59-4b57-8f40-4ed4d3cad284`에서
증명 2개·실행 비교 3개·assertion 9/9를 확인했습니다. 외부 개발자의 독립적인
첫 사용 피드백은 아직 수집해야 합니다.

자기 컨트랙트는 [PROJECT-CLI.md](PROJECT-CLI.md)를 참고하세요.
rc.2 예제 압축 파일 안에는 이전 수동 설치 가이드가 보존돼 있습니다.
최신 통합 흐름은 이 문서를 기준으로 진행하세요.
