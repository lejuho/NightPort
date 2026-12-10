# NightPort 실행 스크립트

무선 지원 APK와 PC 검증기를 이미 설치한 개발 환경을 위한 실행 도구입니다.
ngrok은 WSL에 설치하고 authtoken을 한 번 등록해 두어야 합니다.
스크립트는 계정 토큰을 받거나 저장하지 않습니다.

## PowerShell에서 실행

프로젝트 루트에서:

```powershell
# 가장 자주 사용하는 명령: 무선 Map 테스트
.\scripts\dev.ps1

# 앱 코드가 바뀌었을 때: APK 빌드/설치 후 무선 테스트
.\scripts\dev.ps1 -RebuildApk

# Map 갱신·삭제 9단계
.\scripts\dev.ps1 -Fixture map-lifecycle

# 기존 USB 방식: adb reverse도 설정
.\scripts\dev.ps1 -Usb

# 특정 기기/WSL 배포판
.\scripts\dev.ps1 -RebuildApk -Serial R3CW60L3Y8Y -Distro Ubuntu
```

APK 설치 시에는 ADB로 연결되고 인증된 기기가 필요합니다. 설치한 뒤 무선
테스트는 케이블 없이 수행할 수 있습니다. `-RebuildApk` 없이 실행하면 ADB를
호출하지 않습니다(`-Usb` 제외).

Java/SDK 위치가 다르면 `-JavaHome`, `-SdkPath`를 지정합니다. Gradle의 SDK 위치는
기존 프로젝트 설정을 사용합니다. 여러 기기가 연결돼 있으면 `-Serial`이 필요합니다.

## WSL에서 바로 실행

프로젝트 루트에서:

```bash
node scripts/dev-session.mjs --fixture map
node scripts/dev-session.mjs --fixture map-lifecycle

# 이미 만든 번들: 컴파일 생략
node scripts/dev-session.mjs --manifest /실제/번들/manifest.json

# 이미 켜둔 터널을 사용: 이 터널은 종료하지 않음
node scripts/dev-session.mjs --fixture map --origin https://실제-ngrok-주소

# USB: Windows에서 adb reverse 설정이 선행되어야 함
node scripts/dev-session.mjs --fixture map --usb
```

PowerShell에서도 `-Manifest`와 `-Origin`을 사용할 수 있습니다. `-Manifest`에는
WSL 경로나 프로젝트 루트 기준 상대 경로를 넣습니다.

지원 fixture: map, map-lifecycle, private-counter, scenario, multicircuit, hello.
해당 build 스크립트가 프로젝트에 설치되어 있어야 합니다.

## 자동 처리

1. 기존 QR 서버가 8787 포트를 쓰는지 확인합니다.
2. 무선 모드는 ngrok을 시작하고 로컬 API(4040)에서 HTTPS 주소를 확인합니다.
3. `NIGHTPORT_PUBLIC_ORIGIN`을 자식 서버에 전달합니다.
4. fixture 빌드 스크립트 또는 기존 manifest 서버를 실행합니다.
5. QR을 스캔해 테스트합니다.
6. Ctrl+C 또는 세션 종료 시 이 스크립트가 시작한 서버·ngrok 프로세스 그룹을 정리합니다.

이미 켜진 8787 서버나 4040 ngrok이 있으면 임의로 종료하지 않고 중단합니다.
기존 터널은 `-Origin`/`--origin`으로 재사용할 수 있습니다. 자동 모드는 ngrok의
기본 로컬 검사 API(127.0.0.1:4040)가 켜져 있어야 합니다.

## 결과 확인

WSL, report-server에서:

```bash
node summarize-suites.mjs
node check-map.mjs
# 갱신·삭제 시나리오일 때
node check-map-lifecycle.mjs
```

검사한 범위: Node 옵션·터널 선택 테스트, JavaScript/PowerShell 구문 검사,
설치 스크립트 시험. 이 작성 환경에서는 WSL을 실행할 수 없어 실제 ngrok
기동·Ctrl+C 정리·PowerShell→WSL 통합 실행은 사용자 환경에서 확인해야 합니다.
