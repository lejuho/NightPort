# NightPort

> [Published rc.5 vs development features / 배포본과 개발 기능](RELEASE-STATUS.md)

English | [한국어](README.ko.md)

Run compiled Compact test bundles on an Android device without rebuilding the APK
for each supported contract. Scan a QR, download and hash-check artifacts, execute
with Kuira/QuickJS, generate a proof on-device, then verify the call proof on the PC.

## First PASS — no source build required

Install the CLI, then use `quickstart` to prepare the verifier and precompiled
BBoard example, check the environment and show the QR. Results appear in the
same terminal. No Rust, Compact compiler or repository checkout is needed.
See the [first-PASS walkthrough](FIRST-PASS.md) for prerequisites and troubleshooting.

| Component | Version / installation |
|---|---|
| npm CLI | `nightport-verified-session@0.6.1-rc.5` |
| Android APK and Linux x64 verifier | [v0.6.1-rc.2 prerelease](https://github.com/lejuho/NightPort/releases/tag/v0.6.1-rc.2) |
| PC | Node.js 22+, Linux x64; tested on Ubuntu 24.04 in WSL |
| Phone | Android 11+; validated on Samsung SM-F731N |

CLI rc.5 intentionally uses the existing APK, verifier and example from rc.2.
In your intended WSL distribution (`wsl -d Ubuntu-24.04` from PowerShell):

```bash
npm install --global nightport-verified-session@0.6.1-rc.5
nightport --version
nightport quickstart --usb --install-apk
# If the release APK is already installed, omit --install-apk.
```

Scan the QR in NightPort and run the scenario. Confirm the result on the phone,
then press Ctrl+C. No second terminal or separate report script is needed.
BBoard passes when posting and owner deletion each have an independently verified
proof, non-owner deletion is rejected with rollback, all three execution
comparisons match, and all nine value assertions pass. The rejection is a device
observation, not a third independently verified proof. No on-chain submission.

## Connections

`nightport setup` prepares the components without starting a session.
`nightport report --session UUID` reads an older result. The guided menu also
offers **Install and run example**. See [the integrated workflow](ONE-COMMAND.md).

- USB: adb reverse forwards port 8787; the default session uses loopback HTTP.
- Wireless: install and authenticate ngrok in the same WSL environment, then use
  `quickstart --ngrok`. For an existing HTTPS tunnel use `--origin https://host`.
  The QR preserves its session token, expiry and bundle hash. Child cases and
  report uploads stay on that origin. The release APK includes HTTPS support.
- The server continues listening on 127.0.0.1. Public origin configuration changes
  the advertised URL, not the listening interface. HTTP redirects are disabled.

The [first-PASS guide](FIRST-PASS.md) covers USB, wireless and report commands.
For your own compiled contracts, continue with [the project CLI guide](PROJECT-CLI.md).

## Your project: paths and commands

```bash
nightport ui --lang en
```

rc.5 discovers compiled folders, tests and bundle manifests under your current
folder. Select a candidate, browse folders or type a path. rc.4 only offers typed
paths. Test inputs, witness logic and expected values still need editing.

For a command-line workflow, install Compact 0.31.0 first, then:

```bash
nightport compile --source contracts/counter.compact --managed build/counter
nightport inspect --managed ./build/counter
nightport init --managed ./build/counter --tests ./test/mobile.json
# Edit TODO inputs, witnesses, initialization and expected results.
nightport doctor --managed ./build/counter --tests ./test/mobile.json
nightport pack --managed ./build/counter --tests ./test/mobile.json --out ./mobile-bundle
nightport run --manifest ./mobile-bundle/manifest.json --usb
```

`compile` calls the installed pinned compiler; it does not install it. Compilation
and packing require new output directories. Skip compilation for existing artifacts.
No `node script.mjs` commands are required for the ordinary user workflow.

## Scope

Pinned versions: Compact 0.31.0, compact-runtime 0.16.0, Kuira 0.1.0-alpha05.
Supports typed test inputs, restricted witness policies, multi-circuit suites and
sequential state fixtures, typed initialization and restricted synchronous witness
modules. Documented device fixtures include Counter, strings, private counter, Map
lifecycle, Merkle membership, rollback, nullifier and BBoard authorization.
Each new contract or device still requires its own execution/proof evidence.

Independent verification checks individual call proofs, not complete ledger
transitions, fees, signatures or on-chain deployment. Execution comparison uses
phone-reported data; it is not cryptographically authenticated by that comparison.
Expected rejection observations are distinguished from verified proofs.

Use test values: witness outputs may be sent to the PC. HTTPS tunnels terminate
TLS at the tunnel provider; session QR codes contain bearer access tokens.

## Documentation

- [Inputs](INPUTS.md), [types](TYPES.md), [Hello World](HELLO-WORLD.md)
- [Suites](SUITES.md), [multi-circuit bundles](MULTICIRCUIT.md)
- [Scenarios](SCENARIO.md), [private counter](PRIVATE-COUNTER.md), [Map](MAP-INSERT.md)
- [Execution comparison and limits](EXECUTION-COMPARISON.md)
- [First PASS in English](FIRST-PASS.md) / [한국어](FIRST-PASS.ko.md)
- [Source-build reproduction in clean WSL](QUICKSTART-CLEAN.md) (maintainers; requires Rust and Compact)

## Upstream

Built on Kuira Starter and Kuira Android SDK. The original starter documentation
is preserved in [README.UPSTREAM.md](README.UPSTREAM.md); it describes the original
wallet/counter dApp, not the current NightPort testing screen. Preserve upstream
copyright notices and [UPSTREAM-LICENSE](UPSTREAM-LICENSE).
