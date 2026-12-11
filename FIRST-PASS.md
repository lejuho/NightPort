# First PASS with the precompiled BBoard example

English | [한국어](FIRST-PASS.ko.md)

Use the same Android APK to post a message, reject deletion by another author,
then let the original author delete it. No repository checkout, Rust, Compact
compiler, wallet or on-chain transaction is needed for this example.

## 1. Prepare the PC and phone

- Linux x64 with Node.js 22+ and npm, curl, tar and sha256sum. Tested environment:
  Ubuntu 24.04 on WSL, Node 22.23.5. Native Windows CLI execution is unsupported.
- Android 11+ phone; release validation used Samsung SM-F731N. Other devices
  need their own validation.
- For USB: enable USB debugging, install Android platform-tools on Windows,
  connect the phone and accept its debugging authorization prompt.

On Windows, enter your intended distribution from PowerShell. Use an existing
Ubuntu 24.04 distribution; substitute its name if different:

```powershell
wsl --list --verbose
wsl -d Ubuntu-24.04
```

Run all subsequent shell commands in that same Linux distribution. Check
`node --version` and `npm --version` before continuing.

Install the signed `nightport-0.6.1-rc.2.apk` from
[the prerelease](https://github.com/lejuho/NightPort/releases/tag/v0.6.1-rc.2)
on the phone. Existing release installations need no reinstall. A debug-signed
app cannot be updated with the release signing key; do not remove an existing
app without first deciding whether to keep its local data.

## 2. Install the CLI and native verifier

CLI **0.6.1-rc.3** uses APK and verifier **0.6.1-rc.2**. The version difference
is intentional: rc.3 updated npm packaging.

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

Expect CLI `0.6.1-rc.3` and an installed verifier. The installer checks the
binary's size and SHA256 against the manifest; trust the source of that manifest.
No Rust build or npm postinstall is involved.

## 3. Unpack the example

Download the precompiled example and checksum from the same prerelease.
Do not substitute GitHub's source-code archive. In the supplied archive,
this guide is `README.md` and its Korean counterpart is `README.ko.md`.

```bash
cd "$HOME/nightport-downloads" || exit 1
curl --fail --location --proto '=https' --proto-redir '=https' \
  https://github.com/lejuho/NightPort/releases/download/v0.6.1-rc.2/nightport-bboard-example-0.6.1-rc.2.tar.gz \
  --output nightport-bboard-example-0.6.1-rc.2.tar.gz
curl --fail --location --proto '=https' --proto-redir '=https' \
  https://github.com/lejuho/NightPort/releases/download/v0.6.1-rc.2/nightport-bboard-example-0.6.1-rc.2.tar.gz.sha256 \
  --output nightport-bboard-example-0.6.1-rc.2.tar.gz.sha256
sha256sum --check nightport-bboard-example-0.6.1-rc.2.tar.gz.sha256 || exit 1
# Use a new directory; do not merge with an earlier extraction.
mkdir "$HOME/nightport-first-pass" || exit 1
tar -xzf nightport-bboard-example-0.6.1-rc.2.tar.gz -C "$HOME/nightport-first-pass"
cd "$HOME/nightport-first-pass/nightport-bboard-example" || exit 1
sha256sum --check SHA256SUMS || exit 1
```

The example contains only public test values, including dummy witness keys
filled with `0x42` and `0x99`. `PROVENANCE.json` lists the files and hashes.
Checksums detect changes; they do not authenticate an untrusted download source.

## 4. Run and scan

Stop any older NightPort QR server with Ctrl+C first. For USB:

```bash
cli="$HOME/nightport-cli-npm/node_modules/.bin/nightport"
unset NIGHTPORT_PUBLIC_ORIGIN
"$cli" doctor --environment --transport usb
"$cli" run --manifest ./bundle/manifest.json --usb
```

The runner discovers ADB and configures and checks `reverse tcp:8787 tcp:8787`.
If discovery fails, set `NIGHTPORT_ADB` to the actual executable, for example
`/mnt/c/Users/YOUR_WINDOWS_USER/AppData/Local/Android/Sdk/platform-tools/adb.exe`.
For multiple phones add `--serial YOUR_DEVICE_SERIAL`. An `unauthorized` phone
needs its on-device authorization prompt accepted before retrying.

Open NightPort on the phone, scan the **new** QR and run the scenario. Keep the
PC server and phone app open until all three cases finish. QR codes carry session
access tokens, not the circuit files; do not share the QR publicly.

For wireless, install and authenticate ngrok **in the same WSL distribution**,
then omit `--usb`. The runner starts ngrok. Alternatively provide
`--origin https://YOUR_ACTIVE_TUNNEL_HOST` for an already-running HTTPS tunnel to
port 8787. Keep the tunnel running; a changed URL needs a new session and QR.

## 5. Confirm this session's PASS

Open another terminal in the **same WSL distribution**:

```bash
cli="$HOME/nightport-cli-npm/node_modules/.bin/nightport"
"$cli" history
cd "$HOME/nightport-first-pass/nightport-bboard-example" || exit 1
read -r -p 'UUID of the session you just ran: ' session
node ./check-report.mjs "$session"
```

Expected: `PASS: 2 independent proofs, 3 execution matches, 9/9 value assertions`.
The included checker exits nonzero for missing, incomplete or failing reports.
It reads PC verification results; it does not run the verifier again. Select the
new session, not a previous PASS.

| Case | Required result |
|---|---|
| `post` | PROOF VERIFIED / MATCH |
| `other-take-down` | EXPECTED REJECTION + ROLLBACK / MATCH |
| `author-take-down` | PROOF VERIFIED / MATCH |

Reports default to `~/.local/state/nightport/reports/verified`. If you set
`NIGHTPORT_DATA_DIR`, set it identically in both terminals. The checker also
accepts an explicit `summary.json` path.

For a failure, export diagnostics to a new file:

```bash
"$cli" diagnose --session "$session" --out "./diagnostics-$session.json"
```

Review it before sharing. Record the failing step, CLI version, Linux/WSL
distribution, phone model/Android version and USB or wireless mode. If no report
exists yet, record the CLI error instead. Download failures usually need a check
of USB authorization/reverse forwarding, WSL localhost forwarding, or the active
HTTPS origin. No new session appears in history until reports have been written.

Independent verification applies to the two successful call proofs. Expected
rejection, rollback, execution/value comparisons and device metadata are device
observations, not attestation or cryptographic binding of every reported value.
No on-chain submission or universal Compact/device compatibility is claimed.

For your own compiled contracts, see
[PROJECT-CLI.md](https://github.com/lejuho/NightPort/blob/feature/nightport-organized/PROJECT-CLI.md).
Compiling your own contract requires the pinned Compact toolchain; running this
precompiled example does not.
