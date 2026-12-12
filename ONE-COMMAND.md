# 설치·실행·결과를 한 터미널에서

이 문서는 **CLI 0.6.1-rc.4** 기준입니다. APK·검증기·예제는 기존 rc.2를 사용합니다.

## 처음 한 번

Linux x64 / WSL Ubuntu 24.04, Node.js 22+, Android platform-tools와 USB 디버깅 인증이 필요합니다.
기존 rc.3 사용자도 같은 설치 경로에서 아래 npm 명령으로 업데이트할 수 있습니다.

```bash
npm install --prefix "$HOME/nightport-cli-npm" --ignore-scripts nightport-verified-session@0.6.1-rc.4
cli="$HOME/nightport-cli-npm/node_modules/.bin/nightport"
"$cli" --version
"$cli" quickstart --usb --install-apk --lang ko
```

이 명령은 검증기 다운로드·해시 확인·설치, 예제 다운로드·고정 해시 확인·새 폴더에
압축 해제, APK USB 설치, 환경 점검, USB 포트 전달, QR 실행을 이어서 수행합니다.
APK는 `adb install -r`로 설치하며 기존 앱을 삭제하지 않습니다. 서명이 다른 경우
기존 앱 데이터를 어떻게 처리할지 사용자가 결정해야 하므로 중단하고 이유를 표시합니다.

이미 릴리스 APK가 설치된 폰은 `--install-apk`를 생략하세요.

```bash
"$cli" quickstart --usb --lang ko
```

같은 흐름을 메뉴로 실행하려면 `"$cli" ui --lang ko` → **설치하고 예제 실행**을 선택합니다.
여러 폰이 연결돼 있으면 CLI에서 `--serial 기기시리얼`을 지정합니다.
무선은 같은 WSL에 ngrok를 설치·인증한 뒤 `--ngrok`, 기존 HTTPS 터널은
`--origin https://실제호스트`를 사용합니다. 준비만 하려면 `quickstart` 대신 `setup`을 씁니다.

## 실행이 끝나면

폰에서 QR을 읽고 실행하면 같은 터미널에 자동으로 요약이 나옵니다.

```text
PASS — 세션 결과 <UUID>
PASS post: PROOF VERIFIED / MATCH
PASS other-take-down: EXPECTED REJECTION (device observation) / MATCH
PASS author-take-down: PROOF VERIFIED / MATCH
독립 증명 2개 · 실행 비교 3/3 MATCH · 값 assertion 9/9
```

폰이 최종 결과를 가져갈 수 있도록 서버는 유지됩니다. 폰에서도 완료를 확인한 뒤 Ctrl+C로
종료하세요. 실패나 중단은 FAIL/INCOMPLETE와 함께 표시하며 미실행 케이스를 PASS로 세지 않습니다.
검증 요약은 저장된 PC 결과를 읽습니다. 거절·롤백·값 비교는 관찰 기반이며 온체인 제출은 없습니다.
23ms 같은 기존 예제의 시간은 PC 검증 시간이며 폰 증명 생성 시간이 아닙니다.

별도 터미널에서 `summarize-suites.mjs`·`check-map.mjs`를 실행할 필요가 없습니다.
과거 결과를 다시 보려는 경우에만 다음 한 명령을 사용하세요.

```bash
"$cli" report --session 세션_UUID --lang ko
```

## 내 프로젝트

`"$cli" ui --lang ko` → **Run a test / 테스트 실행** → **내 컨트랙트**에서
컴파일 산출물 폴더와 테스트 설정 파일의 경로를 입력하면 inspect → init 또는 기존 테스트 사용 →
doctor → pack → run 순서로 안내합니다. TODO 입력·witness 구현은 개발자가 작성합니다.
**미배포 개발 기능:** 현재 개발 소스에는 프로젝트 아래의 컴파일 산출물·테스트 파일·번들을
찾는 후보 목록과 폴더 탐색이 추가돼 있습니다. npm rc.4에는 없으며 직접 입력을 사용합니다.
[배포 상태](RELEASE-STATUS.md)를 참고하세요.

이미 준비한 번들은 다음 한 줄로 실행하고 자동 요약을 볼 수 있습니다.

```bash
"$cli" run --manifest ./mobile-bundle/manifest.json --usb --lang ko
```

npm 설치본 보고서는 `~/.local/state/nightport/reports/verified`에 저장됩니다.
`NIGHTPORT_DATA_DIR`를 변경했다면 실행과 과거 보고서 조회에 동일하게 설정하세요.
실패 시 자동 요약이 `nightport diagnose` 명령을 표시합니다. 진단 파일은 검토한 뒤 공유하세요.
