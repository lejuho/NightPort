# 새 WSL에서 USB로 시작하기

기존 Ubuntu-24.04는 유지합니다. 새 `NightPort-Clean`에 PC 도구를 설치하고, 커밋된 소스만 옮깁니다. 기존 APK와 Windows ADB는 사용합니다. APK를 소스부터 빌드하는 검증이나 공개 배포본 검증은 이번 범위가 아닙니다. 아래 절차는 실기기에서 완료 여부를 확인해야 하는 재현 절차이며 아직 새 WSL 성공 결과가 아닙니다.

## 1. 소스와 설치 버전 준비 — PowerShell

먼저 이번 패치와 앞선 변경을 검토하여 커밋하세요. `git status --short`가 비어야 합니다. 생성물·비밀키·node_modules를 추가하지 마세요.

```powershell
cd "$env:USERPROFILE\source\NightPort-organized"
.\scripts\export-clean-source.ps1 -OutDirectory "$env:USERPROFILE\Downloads\nightport-clean-source-01"
wsl --install Ubuntu-24.04 --name NightPort-Clean
```

설치 중 새 Linux 사용자와 비밀번호를 설정하세요. 같은 이름이 이미 있으면 재사용하거나 삭제하지 말고 먼저 상태를 확인하세요. `--name`을 지원하지 않으면 `wsl --help`와 공식 설치 문서를 확인하세요. 기존 배포판 unregister/export/import 또는 기본 배포판 변경은 필요 없습니다.

```powershell
wsl -d NightPort-Clean
```

## 2. 도구 설치 — 새 NightPort-Clean 터미널

```bash
test "$WSL_DISTRO_NAME" = NightPort-Clean || exit 1
sudo apt-get update
sudo apt-get install -y ca-certificates curl git build-essential pkg-config libssl-dev unzip
curl -fsSLo /tmp/nightport-nvm-install.sh https://raw.githubusercontent.com/nvm-sh/nvm/v0.41.0/install.sh
bash /tmp/nightport-nvm-install.sh
export NVM_DIR="$HOME/.nvm"
source "$NVM_DIR/nvm.sh"
nvm install 22.23.5
nvm alias default 22.23.5
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs -o /tmp/nightport-rustup.sh
sh /tmp/nightport-rustup.sh -y --profile minimal
source "$HOME/.cargo/env"
curl --proto '=https' --tlsv1.2 -LsSf https://github.com/midnightntwrk/compact/releases/latest/download/compact-installer.sh -o /tmp/nightport-compact-install.sh
sh /tmp/nightport-compact-install.sh
export PATH="$HOME/.local/bin:$PATH"
compact update 0.31.0
```

Node와 Compact 컴파일러는 기존 검증 버전에 맞춥니다. Rust 및 Compact 설치 관리자는 설치 시점 버전을 사용하며 `clean-setup.json`에 실제 버전을 기록합니다. 이는 도구 전체의 재현 가능한 고정 배포본이 아닙니다. 다운로드·빌드에는 인터넷과 디스크 공간이 필요합니다. `ngrok`는 설치하지 않습니다.

## 3. 소스만 풀고 새로 빌드

PowerShell에서 출력된 export 경로의 `C:\Users\USER\...` 부분을 `/mnt/c/Users/USER/...`로 바꾸어 입력하세요.

```bash
read -r -p '소스 내보내기 폴더의 WSL 경로: ' archive_dir
mkdir "$HOME/NightPort-clean" || exit 1
tar -xf "$archive_dir/source.tar" -C "$HOME/NightPort-clean"
cp "$archive_dir/SOURCE_REVISION" "$HOME/NightPort-clean/SOURCE_REVISION"
cd "$HOME/NightPort-clean" || exit 1
bash scripts/setup-clean-wsl.sh
bash scripts/reproduce-bboard.sh "$HOME/bboard-clean-01" usb
```

새 배포판의 홈에는 이전 npm/Rust/Compact 캐시를 복사하지 마세요. 검증기 빌드는 Cargo.lock을 사용합니다. `npm ci`는 이 새 소스 폴더의 의존성을 설치하고 `npm link`는 새 WSL에 CLI를 연결합니다. 오류가 발생하면 중단하고 해당 로그를 확인하세요. 실패 후 재시도는 캐시가 남을 수 있으므로 첫 시도와 구분하세요.

## 4. Windows USB 연결 후 새 세션 실행

기존 QR 서버가 실행 중이면 해당 터미널에서 Ctrl+C로 종료하세요. 여러 WSL 서버가 같은 8787 포트를 사용하지 않도록 합니다.

PowerShell:

```powershell
$adb = "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe"
& $adb devices
# 정확히 한 기기가 device 상태인지 확인하세요. 여러 대라면 -s <serial>을 추가합니다.
& $adb reverse tcp:8787 tcp:8787
if ($LASTEXITCODE -ne 0) { throw 'ADB reverse 실패' }
```

새 WSL:

```bash
cd "$HOME/bboard-clean-01" || exit 1
nightport run --manifest ./bundle/manifest.json --usb
```

같은 APK에서 새 QR을 스캔합니다. USB 환경 검사에서 ADB가 WARN이어도 Windows에서 reverse가 성공했으면 계속 진행할 수 있습니다. 다운로드가 실패하면 먼저 새 WSL 서버와 Windows localhost 전달을 확인하세요. 이 절차는 네트워크 접근 성공을 사전 보장하지 않습니다.

## 5. 새 보고서로만 완료 판정

별도 PowerShell에서 `wsl -d NightPort-Clean`으로 새 터미널을 연 뒤:

```bash
cd "$HOME/NightPort-clean/report-server" || exit 1
nightport history
read -r -p '이번 새 세션 UUID: ' session
node check-bboard-external.mjs "reports/verified/$session/summary.json"
node check-assertions.mjs "reports/verified/$session/summary.json"
nightport diagnose --session "$session" --out "$HOME/clean-bboard-diagnostics.json"
cat ../clean-setup.json
```

완료 기준: 증명 2개 독립 검증, 실행 비교 3개 일치, assertion 9개 통과, 타인 삭제 거절 및 rollback. 기존 Windows 작업 폴더의 보고서를 선택하면 새 환경 검증이 아닙니다. PC 빌드 성공만으로 실기기 PASS를 기록하지 않습니다.

공식 설치 참고: [WSL](https://learn.microsoft.com/windows/wsl/basic-commands), [Ubuntu named instances](https://ubuntu.com/wsl/docs/stable/howto/manage-and-configure/), [nvm](https://github.com/nvm-sh/nvm), [Rust](https://rustup.rs), [Compact](https://docs.midnight.network/getting-started/installation).
