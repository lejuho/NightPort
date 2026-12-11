# NightPort

English | [한국어](README.ko.md)

Run compiled Compact test bundles on an Android device without rebuilding the APK
for each supported contract. Scan a QR, download and hash-check artifacts, execute
with Kuira/QuickJS, generate a proof on-device, then verify the call proof on the PC.

## First PASS — no source build required

Start with the [precompiled BBoard walkthrough](FIRST-PASS.md): install the CLI,
APK and verifier, unpack the sample, scan a QR, then check the result using the
script included in the sample. No Rust, Compact compiler or repository checkout
is needed. Download the [example archive](https://github.com/lejuho/NightPort/releases/download/v0.6.1-rc.2/nightport-bboard-example-0.6.1-rc.2.tar.gz)
and [SHA256 checksum](https://github.com/lejuho/NightPort/releases/download/v0.6.1-rc.2/nightport-bboard-example-0.6.1-rc.2.tar.gz.sha256),
then follow the walkthrough.

| Component | Version / installation |
|---|---|
| npm CLI | `nightport-verified-session@0.6.1-rc.3` |
| Android APK and Linux x64 verifier | [v0.6.1-rc.2 prerelease](https://github.com/lejuho/NightPort/releases/tag/v0.6.1-rc.2) |
| PC | Node.js 22+, Linux x64; tested on Ubuntu 24.04 in WSL |
| Phone | Android 11+; validated on Samsung SM-F731N |

CLI rc.3 is a packaging update and intentionally uses APK/verifier rc.2.
In your intended WSL distribution (`wsl -d Ubuntu-24.04` from PowerShell):

```bash
npm install --prefix "$HOME/nightport-cli-npm" --ignore-scripts nightport-verified-session@0.6.1-rc.3
cli="$HOME/nightport-cli-npm/node_modules/.bin/nightport"
"$cli" --version
```

Continue with [verifier installation, sample extraction and first run](FIRST-PASS.md#2-install-the-cli-and-native-verifier).
BBoard passes when posting and owner deletion each have an independently verified
proof, non-owner deletion is rejected with rollback, all three execution
comparisons match, and all nine value assertions pass. The rejection is a device
observation, not a third independently verified proof. No on-chain submission.

## Connections

- USB: adb reverse forwards port 8787; the default session uses loopback HTTP.
- Wireless: run ngrok in the same WSL environment as the server. Set
  NIGHTPORT_PUBLIC_ORIGIN to the actual HTTPS origin before starting the server.
  The QR preserves its session token, expiry and bundle hash. Child cases and
  report uploads stay on that origin. The release APK includes HTTPS support.
- The server continues listening on 127.0.0.1. Public origin configuration changes
  the advertised URL, not the listening interface. HTTP redirects are disabled.

The [first-PASS guide](FIRST-PASS.md) covers USB, wireless and report commands.
For your own compiled contracts, continue with [the project CLI guide](PROJECT-CLI.md).

## Scope

Pinned versions: Compact 0.31.0, compact-runtime 0.16.0, Kuira 0.1.0-alpha05.
Supports typed test inputs, restricted witness policies, multi-circuit suites and
sequential state fixtures. Counter, strings, mutable private-counter and Map
insertion/readback fixtures have been exercised on a device. Other types and
lifecycle extensions require their own test evidence.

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
