# NightPort

> [Published rc.4 vs development features / 배포본과 개발 기능](RELEASE-STATUS.md)

[English](README.md) · 한국어

Compact 컨트랙트 테스트 번들을 QR로 Android 폰에 전달하고, 실제 기기에서
회로를 실행·증명한 뒤 PC에서 증명을 독립 검증하는 개발 도구입니다.
Kuira Android SDK 기반이며, 지원되는 번들은 APK 재설치 없이 교체합니다.

## 처음 시작하기: 소스 빌드 없이 첫 PASS

[배포본 설치부터 BBoard 첫 PASS까지](FIRST-PASS.ko.md)를 따라 진행하세요.
CLI **0.6.1-rc.4**, APK·Linux x64 검증기 **0.6.1-rc.2**를 함께 사용합니다.
Node.js 22 이상과 WSL Ubuntu 24.04에서 실행하며, 예제 실행에는 저장소·Rust·Compact
컴파일러가 필요 없습니다.
검증기·예제 다운로드와 해시 확인, 환경 점검, QR 실행을 `quickstart`로 이어갑니다.

```bash
npm install --prefix "$HOME/nightport-cli-npm" --ignore-scripts nightport-verified-session@0.6.1-rc.4
cli="$HOME/nightport-cli-npm/node_modules/.bin/nightport"
"$cli" quickstart --usb --install-apk --lang ko
```

이미 릴리스 APK가 설치된 폰은 `--install-apk`를 생략하세요.
폰에서 실행하면 같은 터미널에 결과가 자동 표시됩니다. 폰에서도 완료를 확인한 뒤
Ctrl+C로 종료하면 됩니다. 별도 보고서 터미널은 필요 없습니다.

완료 기준은 독립 증명 2개, 실행 비교 3개, 값 assertion 9/9 통과입니다.
다른 작성자의 삭제 거절·롤백은 기기 관찰이며 세 번째 독립 증명이 아닙니다.
아래 빌드 절차는 소스 개발자용입니다.

## 실행 흐름

1. PC에서 컴파일 산출물과 테스트 입력을 번들로 준비합니다.
2. PC 서버가 만료되는 세션과 번들 해시를 포함한 QR을 표시합니다.
3. 폰이 번들을 다운로드하고 파일별 SHA-256을 확인합니다.
4. 폰의 QuickJS와 네이티브 prover가 회로를 실행하고 증명을 생성합니다.
5. PC의 Rust 검증기가 호출 증명을 검증하고, PC 기준 실행과 폰의 실행 결과를 비교합니다.
6. 폰에 결과를 표시하고 PC에 보고서를 저장합니다. npm 배포본은
   `~/.local/state/nightport/reports/verified/`, 소스 실행은 `report-server/reports/verified/`를 사용합니다.

테스트 실행에는 온체인 제출·지갑 충전·DUST가 필요하지 않습니다.
이 저장소는 Kuira Starter에서 출발했습니다. 원본 설명은
[README.UPSTREAM.md](README.UPSTREAM.md)에 보존합니다.

## 지원 범위

- 정수·Boolean·Bytes·배열·구조체·문자열 입력
- typed 상수 witness, 비공개 카운터 정책, 인자를 받는 제한된 동기 JS witness 모듈
- typed 생성자 인자와 초기 비공개 상태
- 여러 회로를 포함하는 번들, 여러 케이스 일괄 실행
- 케이스별 초기화 또는 호출 사이 공개·비공개 상태를 이어받는 시나리오
- 성공한 호출의 PC 독립 증명 검증 및 PC/폰 실행 비교
- 예상한 단계·오류 코드에서 거절되었는지 확인
- Counter, 문자열, 비공개 카운터, 원장 Map 삽입·조회 테스트 예제

Map 삽입·조회·갱신·삭제 9단계, Merkle membership, 롤백, nullifier와
외부 BBoard의 작성자 검증 시나리오도 실기기에서 확인했습니다.
이 결과가 모든 MerkleTree 사용 방식이나 중첩 자료구조의 호환성을 보장하지는 않습니다.

## 소스 개발용 버전과 준비물

| 항목 | 기준 |
|---|---|
| Compact compiler | 0.31.0 |
| compact-runtime | 0.16.0 |
| Kuira | 0.1.0-alpha05 |
| Android | API 30 이상, 빌드 compileSdk 36 |
| Java | JDK 17 |
| PC 도구 | Node.js/npm, Rust/Cargo, Compact CLI |

현재 개발 절차는 **Windows에서 APK 빌드·설치**, **WSL에서 Compact·Rust·서버 실행**입니다.
Windows Git으로 만든 worktree에서는 Git 명령도 PowerShell에서 실행하세요.
컴파일러가 만드는 산출물과 모바일 런타임 버전이 맞아야 합니다. 최신 컴파일러로
생성한 번들이 자동으로 호환되는 것은 아닙니다.

## 최초 빌드

깨끗한 체크아웃에서 APK를 빌드한다면 먼저 WSL에서 `report-server`의 `npm ci`를
실행하고, 프로젝트 루트에서 `bash scripts/build-native-hash.sh`로 arm64 해시 브리지를
준비합니다. Rust·Linux NDK 준비와 빌드 범위는 [MEMBERSHIP-MOBILE.md](MEMBERSHIP-MOBILE.md)를
참고하세요. 일반 사용자는 이 절차 대신 rc.2 릴리스 APK를 설치합니다.
디버그 APK와 릴리스 APK의 서명이 다르면 덮어쓰기 설치가 실패합니다.

PowerShell, 프로젝트 루트:

```powershell
$env:JAVA_HOME = "C:\Program Files\Java\jdk-17"
# local.properties의 sdk.dir에 실제 Android SDK 경로를 설정하세요.
.\gradlew.bat :app:assembleDebug --console=plain
if ($LASTEXITCODE -ne 0) { throw "APK 빌드 실패" }
$adb = "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe"
& $adb install -r ".\app\build\outputs\apk\debug\app-debug.apk"
```

WSL, 프로젝트 루트:

```bash
cd native-verifier
export CARGO_TARGET_DIR="$HOME/.cache/nightport-native-verifier/target"
cargo build --release --locked
# 빌드 성공 후
cd ../report-server
npm ci
```

## 소스 개발 세션: 권장 런처

프로젝트 루트 WSL에서 `node scripts/dev-session.mjs --fixture map --usb`로
환경 검사·ADB reverse·QR·자동 결과 요약을 이어갑니다. 무선은 `--usb`를 생략하면
ngrok를 시작합니다. [전체 스크립트 옵션](DEV-SCRIPTS.md)을 참고하세요.
아래는 런처 없이 직접 서버를 실행하는 수동 연결 절차입니다.

## 직접 서버 실행: 수동 USB 연결

PowerShell:

```powershell
& "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" reverse tcp:8787 tcp:8787
```

WSL의 `report-server`에서:

```bash
unset NIGHTPORT_PUBLIC_ORIGIN
bash build-map.sh
```

앱에서 새 QR을 스캔합니다. 기본 주소는 `http://127.0.0.1:8787`입니다.

## 직접 서버 실행: 수동 ngrok HTTPS

무선 지원 APK를 한 번 설치한 뒤에는 테스트 통신에 USB가 필요 없습니다.
폰과 PC가 같은 Wi-Fi일 필요도 없습니다. PC 서버와 ngrok은 계속 실행되어야 합니다.
증명 생성은 폰에서, 독립 검증은 PC에서 수행합니다.

1. [ngrok Linux 설치 안내](https://ngrok.com/downloads/linux)에 따라 **WSL에** 설치하고
   [계정 토큰](https://dashboard.ngrok.com/get-started/your-authtoken)을 등록합니다.
   토큰을 소스·보고서·채팅에 붙이지 마세요.

```bash
ngrok version
read -rsp 'ngrok authtoken: ' NGROK_SETUP_TOKEN; printf '\n'
ngrok config add-authtoken "$NGROK_SETUP_TOKEN"
unset NGROK_SETUP_TOKEN
```

2. WSL 터미널 A에서 터널을 실행하고 유지합니다.

```bash
ngrok http 8787
```

3. WSL 터미널 B의 `report-server`에서 ngrok 화면의 **실제 HTTPS 주소**를 입력합니다.
   주소에는 `/s/...` 경로를 붙이지 않습니다. 기존 QR 서버는 먼저 종료합니다.

```bash
read -rp 'ngrok HTTPS 주소: ' NIGHTPORT_PUBLIC_ORIGIN
export NIGHTPORT_PUBLIC_ORIGIN
bash build-map.sh
```

이미 만든 번들은 다시 컴파일하지 않고 실행할 수 있습니다.

```bash
node serve-verified.mjs /실제/번들/manifest.json 8787
```

4. 앱의 **QR 스캔**으로 새 QR을 읽습니다. 무선 연결에서는 외부 기준 해시를
   유지하기 위해 URL 단독 입력을 허용하지 않습니다. 전체 세션 JSON 붙여넣기는 가능합니다.
5. ngrok 주소가 바뀌면 환경변수를 바꿔 서버를 재시작하고 새 QR을 스캔합니다.
   USB로 돌아갈 때는 `unset NIGHTPORT_PUBLIC_ORIGIN`을 실행합니다.

서버는 여전히 WSL의 `127.0.0.1`에만 바인딩합니다. `NIGHTPORT_PUBLIC_ORIGIN`은
QR에 들어가는 공개 주소만 지정합니다. 앱은 HTTPS와 기존 USB loopback HTTP를
허용하며, 다른 호스트로의 HTTP 리디렉션은 따라가지 않습니다. 하위 케이스의
다운로드·업로드도 QR의 동일 호스트를 사용합니다. ngrok 무료 안내 페이지를
피하도록 요청 헤더를 설정합니다.

## 결과 확인

rc.4는 실행이 끝나면 **같은 터미널에** 케이스별 결과,
독립 증명 수, 실행 비교 수, 값 assertion 통과 수를 자동 표시합니다.
폰에서도 결과를 확인한 뒤 Ctrl+C로 서버를 종료하세요.
`summarize-suites.mjs`와 `check-map.mjs`를 별도 터미널에서 실행할 필요가 없습니다.

과거 보고서를 다시 볼 때만:

```bash
nightport report --session 세션_UUID
```

이 명령과 자동 요약은 rc.4부터 제공됩니다. rc.3 사용자는 위 npm 명령으로 업데이트하세요.
[설치부터 실행까지 통합하기](ONE-COMMAND.md)를 참고하세요.

| 표시 | 의미 |
|---|---|
| `independentlyVerified: true` | PC가 해당 호출의 증명을 검증함 |
| `executionComparison: MATCH` | PC 기준 실행과 폰이 보고한 실행 결과가 일치함 |
| 예상 거절 `PASS` | 관찰된 실패 단계·코드가 기대값과 일치함. 증명 검증과 다름 |
| `NOT_RUN` / `INCOMPLETE` | 일부 케이스가 실행되지 않았거나 완료되지 않음 |

`steps` 같은 진행 카운터는 Map 전체 스냅샷이 아닙니다. Map 예제는 회로 안의
assertion으로 실제 값을 검사합니다.

## 검증·프라이버시 한계

- 독립 검증 범위는 개별 호출 증명입니다. 전체 원장 상태 전이, 수수료·서명,
  온체인 배포, 소스 재현 빌드를 모두 검증하는 도구가 아닙니다.
- 폰이 보낸 실행 비교 데이터 자체가 증명과 암호학적으로 연결됐다는 뜻은 아닙니다.
- `privateTranscriptOutputs` 등 witness 출력이 PC로 전송될 수 있습니다.
  테스트용 값만 사용하세요. 이 도구는 비밀값 유출 검출기나 보안 감사 도구가 아닙니다.
- ngrok HTTPS 터널은 ngrok에서 TLS를 종료하므로 ngrok을 배제한 종단 간 암호화가 아닙니다.
  세션 QR은 접근 토큰을 포함합니다. 공개 공유하지 말고 사용 후 서버·터널을 종료하세요.
- 재시작·백그라운드 전환·모든 Android 기종의 동작까지 검증하지는 않습니다.

## 개발 검사와 상세 문서

프로젝트 루트 WSL에서:

```bash
node --test report-server/*.test.mjs scripts/dev-session.test.mjs
```

[입력](INPUTS.md) · [타입](TYPES.md) · [일괄 실행](SUITES.md) ·
[다중 회로](MULTICIRCUIT.md) · [연속 상태](SCENARIO.md) ·
[비공개 카운터](PRIVATE-COUNTER.md) · [Map](MAP-INSERT.md) ·
[실행 비교](EXECUTION-COMPARISON.md)

연결 실패 시: WSL 서버와 ngrok이 모두 실행 중인지, QR에 현재 HTTPS 주소가 들어있는지,
세션이 만료되지 않았는지 확인하세요. 브라우저에서 ngrok 도메인 루트만 열면
세션 토큰이 없어 `unauthorized`가 나올 수 있습니다. 이것만으로 연결 실패는 아닙니다.

원본 라이선스와 저작권 표시는 유지합니다. Kuira 원본 내용은
[README.UPSTREAM.md](README.UPSTREAM.md), [UPSTREAM-LICENSE](UPSTREAM-LICENSE)를 참고하세요.

## 한 명령으로 개발 세션 실행

프로젝트 루트 PowerShell에서 `./scripts/dev.ps1`을 실행하면 ngrok 주소 확인과 QR 서버 시작을 자동으로 처리합니다. 앱 변경 시에는 `-RebuildApk`를 붙이세요. [실행 스크립트 안내](DEV-SCRIPTS.md)를 참고하세요.

## 다른 프로젝트에서 CLI로 실행

`nightport inspect/init/pack/run`으로 외부 프로젝트의 컴파일 산출물과 테스트 설정을 지정할 수 있습니다. 파일 위치와 설정 이름은 자유이며, 현재 컴파일러 기본 산출물 구조와 지원 버전은 고정입니다. 설치·스키마·예시는 [PROJECT-CLI.md](PROJECT-CLI.md)를 참고하세요.
