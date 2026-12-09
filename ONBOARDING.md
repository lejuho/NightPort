# Guided terminal launcher

Run `nightport` in an interactive terminal, or `nightport ui`. Arrow keys select
an option; Enter continues; Escape cancels. `nightport ui --plain` uses numbered
menus. No new runtime dependencies are required.

The wizard selects a sample or an existing manifest, USB/ngrok/custom HTTPS,
and (for Windows-hosted projects) whether to rebuild/install the Android app.
It displays the command before starting it. It delegates execution to the
existing session runner; proving and verification behavior is unchanged.

On Windows, `scripts/start.ps1` enters Ubuntu-24.04 by default. Override with
`-Distro <name>`. In WSL, use `node report-server/project-cli.mjs ui` from the
checkout root, or your linked `nightport` command.

```powershell
.\scripts\start.ps1
```

```bash
nightport help
nightport help run
nightport run --help
nightport ui --plain
```

USB setup uses Windows ADB through the existing dev.ps1 for Windows-drive WSL
checkouts. Native Linux uses its installed adb. Only one authorized device is
accepted automatically. Wireless requires ngrok authentication already configured
in the chosen WSL distribution. The wizard does not request or store tokens.

For external projects, use the existing inspect/init/pack commands first. The
wizard accepts a completed manifest; it does not guess test inputs or witnesses.
The CLI's existing compiler, metadata and witness restrictions remain in place.

The new menu and help are English. Existing compiler/server/Android diagnostic
logs may still contain Korean; this change is not a full localization.
On Windows, rebuilding/installing the APK requires USB even if the subsequent
session uses a wireless tunnel. For a WSL checkout on the Linux filesystem,
build/install separately and use the installed APK option.

## Language / 언어

The wizard asks English / 한국어 unless --lang or NIGHTPORT_LANG is set.
No preference file is written. English remains the default for non-interactive help.

선택 화면에서 언어를 고르거나 아래처럼 지정하세요. 명령어·옵션명·원본 진단 로그는 변경하지 않습니다.

```powershell
.\scripts\start.ps1 -Lang ko
.\scripts\start.ps1 -Lang en
```

```bash
nightport ui --lang ko
nightport help --lang ko
nightport run --help --lang ko
export NIGHTPORT_LANG=ko
```
