# First PASS with NightPort

> [Published rc.5 vs development features / 배포본과 개발 기능](RELEASE-STATUS.md)

English | [한국어](FIRST-PASS.ko.md)

Use CLI **0.6.1-rc.5** with the existing **rc.2 APK, verifier and BBoard example**.
`quickstart` prepares the components, checks your environment and starts the QR
session. Results appear in the same terminal. No repository checkout, Rust,
Compact compiler, wallet or on-chain transaction is needed for the example.

## 1. Prepare the PC and phone

- Linux x64 with Node.js 22+, npm and tar. Tested on Ubuntu 24.04 in WSL.
- Android 11+ phone. Real-device validation used Samsung SM-F731N; other devices need their own validation.
- For USB, install Android platform-tools, enable USB debugging, connect the phone and accept its authorization prompt.

On Windows, select your intended WSL distribution in PowerShell:

```powershell
wsl --list --verbose
wsl -d Ubuntu-24.04
```

Substitute your distribution's name. Run the remaining commands in that same
Linux shell. Check `node --version` and `npm --version` before continuing.
Node/WSL/platform-tools installation and ngrok authentication are prerequisites;
NightPort does not install or configure those tools.

## 2. Install or update the CLI

```bash
npm install --prefix "$HOME/nightport-cli-npm" --ignore-scripts nightport-verified-session@0.6.1-rc.5
cli="$HOME/nightport-cli-npm/node_modules/.bin/nightport"
"$cli" --version
```

Expect `0.6.1-rc.5`. This updates the same prefix used for rc.3 without moving
reports. If you installed globally, use
`npm install --global nightport-verified-session@0.6.1-rc.5` and invoke `nightport`.
The CLI comes from npm; the APK, verifier and example come from
[GitHub Releases](https://github.com/lejuho/NightPort/releases/tag/v0.6.1-rc.2).
Installing npm alone does not install those components; the next command does.

## 3. Prepare and run in one command

Stop any older NightPort QR server with Ctrl+C first.
For a phone that already has the signed release APK:

```bash
"$cli" quickstart --usb
```

For a first APK installation or an explicit release update, use this instead:

```bash
"$cli" quickstart --usb --install-apk
```

This installs the verifier, downloads and hash-checks the public example,
extracts it into a new directory, optionally installs the APK, checks the
environment, configures ADB reverse and shows a QR. `--install-apk` uses
`adb install -r`; it never uninstalls the existing app. A debug/release signing
conflict stops installation for a manual decision about existing app data.

For multiple phones add `--serial DEVICE_SERIAL`. If ADB discovery fails, set
`NIGHTPORT_ADB` to its full executable path, for example
`/mnt/c/Users/YOUR_WINDOWS_USER/AppData/Local/Android/Sdk/platform-tools/adb.exe`.
An unauthorized phone needs its on-device USB debugging prompt accepted.

The menu alternative is `"$cli" ui --lang en` → **Install and run example**.
`"$cli" setup --usb` performs preparation only and prints the next run command.

Wireless: install and authenticate ngrok in the same WSL distribution, then use
`"$cli" quickstart --ngrok`. For an existing HTTPS tunnel to port 8787, use
`"$cli" quickstart --origin https://YOUR_ACTIVE_TUNNEL_HOST`.
`quickstart` defaults to USB; ordinary `run` without `--usb` or `--origin` starts ngrok.

## 4. Scan and confirm your first PASS

Open NightPort on the phone, scan the **new** QR and run the scenario.
Keep the phone app and PC terminal open. The current terminal automatically shows:

```text
PASS — Session result <UUID>
PASS post: PROOF VERIFIED / MATCH
PASS other-take-down: EXPECTED REJECTION (device observation) / MATCH
PASS author-take-down: PROOF VERIFIED / MATCH
2 independent proofs · 3/3 execution matches · 9/9 value assertions
```

No second terminal or report scripts are required. The server stays running so
that the phone can fetch its final result. Confirm completion on the phone, then
press Ctrl+C. Failed or unfinished cases are shown as FAIL/INCOMPLETE, not PASS.

To revisit a saved session later:

```bash
"$cli" history
"$cli" report --session YOUR_SESSION_UUID
```

Reports are stored in `~/.local/state/nightport/reports/verified`. If you set
`NIGHTPORT_DATA_DIR`, use the same value when reading past reports. The report
command reads existing PC results; it does not independently verify proofs again.

## If you get stuck

Record the failing step, command/error, CLI and Node versions, Linux/WSL
distribution, phone model/Android version, connection mode and session UUID.
Once a session exists, export diagnostics to a new file:

```bash
"$cli" diagnose --session YOUR_SESSION_UUID --out ./diagnostics.json
```

Review it before sharing. Do not share session QR codes/access tokens or real
secrets. Before a session exists, send the command and error instead.

Independent verification applies to the two successful call proofs. Expected
rejection, rollback, value comparisons and device metadata are observations,
not attestation or cryptographic binding of every reported value. No on-chain
submission or universal Compact/device compatibility is claimed. The example
uses public dummy witness keys filled with `0x42` and `0x99`.

The rc.4 local candidate completed real-device session
`c3a7bc73-bd59-4b57-8f40-4ed4d3cad284` with 2 proofs, 3 matches and 9 assertions.
This is maintainer validation; independent external-developer onboarding feedback
is still needed.

For your own contracts, see [PROJECT-CLI.md](PROJECT-CLI.md). Compiling your own
contract requires the pinned Compact toolchain; running this example does not.
The immutable rc.2 example archive includes an older manual installation guide;
use this page for the current integrated workflow.
