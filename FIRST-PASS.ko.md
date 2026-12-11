# BBoard 예제로 첫 PASS 확인

[English](FIRST-PASS.md) | 한국어

저장소·Rust·Compact 컴파일러 없이 배포된 CLI, APK, 검증기와 미리 컴파일된
BBoard 번들로 실행합니다. 지갑이나 온체인 제출은 필요 없습니다.

예제 압축 파일과 체크섬은 같은 GitHub prerelease에서 다운로드합니다.
압축 파일 안에서는 영문 안내가 `README.md`, 이 안내가 `README.ko.md`입니다.

## 준비와 설치

Windows PowerShell에서 `wsl --list --verbose`로 배포판을 확인한 뒤
`wsl -d Ubuntu-24.04`로 들어갑니다. 실제 배포판 이름이 다르면 바꾸세요.
이후 모든 명령은 같은 WSL 배포판에서 실행합니다.
Linux x64, Node.js 22 이상, npm, curl, tar, sha256sum이 필요합니다.
Android 11 이상이 대상이며 실기기 검증 모델은 Samsung SM-F731N입니다.

[릴리스 페이지](https://github.com/lejuho/NightPort/releases/tag/v0.6.1-rc.2)의
`nightport-0.6.1-rc.2.apk`를 설치하세요. 기존 릴리스 APK는 재설치할 필요 없습니다.
디버그 서명 앱은 덮어쓸 수 없으며, 삭제하면 앱 데이터도 지워집니다.
USB 디버깅을 켜고 Windows Android platform-tools를 설치한 뒤 폰의 PC 인증을 허용하세요.

CLI **rc.3**과 APK·검증기 **rc.2** 조합이 맞습니다. rc.3은 npm 패키징 변경입니다.

```bash
npm install --prefix "$HOME/nightport-cli-npm" --ignore-scripts nightport-verified-session@0.6.1-rc.3
cli="$HOME/nightport-cli-npm/node_modules/.bin/nightport"
"$cli" --version
mkdir -p "$HOME/nightport-downloads"
cd "$HOME/nightport-downloads" || exit 1
curl --fail --location --proto '=https' --proto-redir '=https' \
  https://github.com/lejuho/NightPort/releases/download/v0.6.1-rc.2/verifier-release.json \
  --output verifier-release.json
"$cli" verifier install --manifest ./verifier-release.json
"$cli" verifier status
```

검증기는 신뢰하는 출처의 manifest와 파일 크기·SHA256을 대조해 설치합니다.

## 번들 확인과 실행

아래 명령으로 예제와 체크섬을 다운로드하고 확인합니다. GitHub의 소스 코드
압축 파일 대신 `nightport-bboard-example-0.6.1-rc.2.tar.gz`를 사용하세요.

```bash
cd "$HOME/nightport-downloads" || exit 1
curl --fail --location --proto '=https' --proto-redir '=https' \
  https://github.com/lejuho/NightPort/releases/download/v0.6.1-rc.2/nightport-bboard-example-0.6.1-rc.2.tar.gz \
  --output nightport-bboard-example-0.6.1-rc.2.tar.gz
curl --fail --location --proto '=https' --proto-redir '=https' \
  https://github.com/lejuho/NightPort/releases/download/v0.6.1-rc.2/nightport-bboard-example-0.6.1-rc.2.tar.gz.sha256 \
  --output nightport-bboard-example-0.6.1-rc.2.tar.gz.sha256
sha256sum --check nightport-bboard-example-0.6.1-rc.2.tar.gz.sha256 || exit 1
mkdir "$HOME/nightport-first-pass" || exit 1
tar -xzf nightport-bboard-example-0.6.1-rc.2.tar.gz -C "$HOME/nightport-first-pass"
cd "$HOME/nightport-first-pass/nightport-bboard-example" || exit 1
sha256sum --check SHA256SUMS || exit 1
cli="$HOME/nightport-cli-npm/node_modules/.bin/nightport"
unset NIGHTPORT_PUBLIC_ORIGIN
"$cli" doctor --environment --transport usb
"$cli" run --manifest ./bundle/manifest.json --usb
```

이전 QR 서버가 있다면 먼저 Ctrl+C로 종료하세요. ADB reverse는 자동 설정·확인합니다.
ADB를 찾지 못하면 `NIGHTPORT_ADB`를 실제 Windows ADB 실행 파일의 WSL 경로로 지정합니다.
여러 기기가 연결되어 있으면 `--serial 기기시리얼`을 추가하세요.
앱에서 새 QR을 스캔하고 시나리오를 실행한 뒤 세 케이스가 끝날 때까지 서버와 앱을 유지합니다.

무선은 같은 WSL에 ngrok 설치·인증 후 `--usb`를 빼면 됩니다.
이미 실행 중인 8787 포트 HTTPS 터널은 `--origin https://실제호스트`로 지정합니다.
QR에는 세션 접근 토큰이 있으므로 공개 공유하지 마세요.

## 이번 결과 확인

같은 WSL 배포판의 새 터미널에서:

```bash
cli="$HOME/nightport-cli-npm/node_modules/.bin/nightport"
"$cli" history
cd "$HOME/nightport-first-pass/nightport-bboard-example" || exit 1
read -r -p '방금 실행한 세션 UUID: ' session
node ./check-report.mjs "$session"
```

완료 기준은 **독립 증명 2개, 실행 비교 3개, 값 assertion 9/9 통과**입니다.
게시와 원 작성자 삭제는 `PROOF VERIFIED`, 다른 작성자 삭제는
`EXPECTED REJECTION + ROLLBACK`이어야 합니다. 이전 PASS를 선택하지 마세요.
검사기는 저장된 PC 결과를 읽으며 증명을 다시 검증하는 프로그램은 아닙니다.
누락·미완료·실패 보고서는 종료 코드 1을 반환합니다.

보고서 기본 위치는 `~/.local/state/nightport/reports/verified`입니다.
`NIGHTPORT_DATA_DIR`를 바꿨다면 두 터미널에 동일하게 설정하세요.
검사기에 `summary.json` 전체 경로를 직접 지정할 수도 있습니다.

```bash
"$cli" diagnose --session "$session" --out "./diagnostics-$session.json"
```

실패 단계, CLI 버전, WSL 배포판, 폰 모델·Android 버전, 연결 방식을 기록하고
진단 파일을 검토한 뒤 공유하세요. 보고서 생성 전 실패라면 CLI 오류를 기록합니다.
연결 문제는 USB 인증·reverse, WSL localhost 전달, HTTPS 주소를 확인하세요.

번들은 공개 더미 witness 키 `0x42`·`0x99`를 사용합니다.
거절·롤백·값 비교·기기 정보는 기기 관찰값이며 모든 값이 증명에 암호학적으로
묶였거나 기기 attestation이라는 의미가 아닙니다. 온체인 제출은 하지 않습니다.
