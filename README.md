# NightPort

[Clean WSL USB quickstart](QUICKSTART-CLEAN.md)

English | [한국어](README.ko.md)

Run compiled Compact test bundles on an Android device without rebuilding the APK
for each supported contract. Scan a QR, download and hash-check artifacts, execute
with Kuira/QuickJS, generate a proof on-device, then verify the call proof on the PC.

## Connections

- USB: adb reverse forwards port 8787; the default session uses loopback HTTP.
- Wireless: run ngrok in the same WSL environment as the server. Set
  NIGHTPORT_PUBLIC_ORIGIN to the actual HTTPS origin before starting the server.
  The QR preserves its session token, expiry and bundle hash. Child cases and
  report uploads stay on that origin. Rebuild the APK once for HTTPS support.
- The server continues listening on 127.0.0.1. Public origin configuration changes
  the advertised URL, not the listening interface. HTTP redirects are disabled.

See [the Korean setup guide](README.ko.md) for build, USB, ngrok and report commands.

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

## Upstream

Built on Kuira Starter and Kuira Android SDK. The original starter documentation
is preserved in [README.UPSTREAM.md](README.UPSTREAM.md); it describes the original
wallet/counter dApp, not the current NightPort testing screen. Preserve upstream
copyright notices and [UPSTREAM-LICENSE](UPSTREAM-LICENSE).
