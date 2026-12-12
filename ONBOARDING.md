# Guided terminal launcher / 터미널 메뉴

Published CLI **0.6.1-rc.4**: run `nightport` in an interactive terminal or
`nightport ui --lang en` / `nightport ui --lang ko`. Arrow keys select, Enter
continues, Escape goes back or cancels. `--plain` uses numbered menus.
`NIGHTPORT_LANG` also selects the language; no preference file is written.

The home menu offers Run a test, Check environment, View history and (Linux/WSL)
Install and run example. The last option invokes the published integrated
`quickstart --usb` flow and lets you opt into APK installation.

For your own project, choose **My compiled contract / 내 컨트랙트**. Enter the
compiled output path, create a test draft or enter an existing tests path, edit
TODO inputs/witnesses in your editor, then rerun the static check. The wizard
previews a new bundle directory next to the tests file and packs on confirmation.
It cannot infer business rules or make unfinished witnesses runnable.

Choose an existing bundle to enter its manifest path directly. Select USB,
ngrok or an existing HTTPS tunnel. USB authorization is still required;
multiple devices need a serial (`NIGHTPORT_DEVICE_SERIAL` in the TUI).
ngrok authentication must already be configured. Results appear in the same
terminal; confirm the phone result before Ctrl+C. History reads saved reports.

## Unreleased path picker / 미배포 경로 탐색

The development checkout adds automatic candidates, folder browsing and direct
input for managed directories, test JSON and bundle manifests. It also suggests
an unused filename for a new test draft. **These controls are not in npm rc.4.**
See [release status](RELEASE-STATUS.md) and [design details](design/screens.md).
The version string in a modified checkout is not proof that a feature is published.

## Source-only options

Built-in fixture compilation and optional debug APK rebuilds require a checkout;
the npm package does not ship the build scripts. From the checkout root:

```powershell
.\scripts\start.ps1 -Distro Ubuntu-24.04 -Lang ko
```

```bash
node report-server/project-cli.mjs ui --lang ko
```

The Windows launcher defaults to Ubuntu-24.04; select your actual distro.
Windows-hosted checkouts can use the existing `dev.ps1` APK rebuild path.
A rebuild/install needs USB even if the test uses wireless. Linux-home checkouts
must build/install separately. See [DEV-SCRIPTS.md](DEV-SCRIPTS.md).
