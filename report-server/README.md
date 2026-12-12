# NightPort report server

CLI rc.4 runs compiled bundles on Android, receives results, verifies successful
call proofs with the native verifier and compares reported execution with the PC
reference. It supports multi-case/multi-circuit bundles and sequential scenarios.
Use [First PASS](../FIRST-PASS.md) for npm installation; this directory is source code.
See [release status](../RELEASE-STATUS.md) for development-only TUI features.

## Source execution

From this directory in Linux x64/WSL with Node 22+:

```bash
npm ci
node project-cli.mjs run --manifest /absolute/path/to/bundle/manifest.json --usb
```

The launcher checks the environment and configures ADB reverse. Without `--usb`
or `--origin`, it starts ngrok. Install the verifier via `setup` or `verifier install`;
see [RELEASE.md](../RELEASE.md). No fixture-specific APK rebuild is needed with rc.2.

Advanced direct server entry (transport must already be configured):

```bash
node serve-verified.mjs /absolute/path/to/bundle/manifest.json 8787
```

The optional third argument selects a verifier executable. Otherwise selection uses
`NIGHTPORT_NATIVE_VERIFIER`, the installed release, then the legacy Cargo build.
Direct execution writes `reports/verified`, `session.json` and `session-qr.png`
relative to the current directory. Run here to match source CLI report lookup.
The server listens on 127.0.0.1; `NIGHTPORT_PUBLIC_ORIGIN` advertises an HTTPS tunnel.
Sessions expire after 30 minutes. Use a new QR for a new run.

## Results and API

rc.4 prints results in the same terminal. Keep the server alive until the phone
receives its final result, then Ctrl+C. For a saved session:

```bash
node project-cli.mjs report --session YOUR_SESSION_UUID
node project-cli.mjs diagnose --session YOUR_SESSION_UUID --out ./diagnostics.json
```

`reports/verified/<session>/summary.json` summarizes suites; case results and fixture
snapshots live below that session. npm stores reports separately under
`~/.local/state/nightport/reports/verified`. Use `--reports` to select another store.

Session URLs use `/s/<token>` for bundles/files, preflight, suite execution and reports.
The server snapshots PC artifacts and keys; phone-provided PASS verdicts or keys do
not establish proof validity. Retries of identical reports are idempotent; conflicting
reports and reused suite runs are rejected. See server/suite tests for protocol details.

Successful proof PASS requires native verification and the three tamper controls.
Expected rejection is a device observation, not an independently verified proof.
Execution, rollback and assertion comparisons are not cryptographically bound to
all reported values. Witness outputs can be uploaded; use test data. There is no
on-chain submission or full ledger transition, fee or signature verification.

## Development checks

From the repository root:

```bash
node --test report-server/*.test.mjs scripts/dev-session.test.mjs
```

Mock/server tests do not replace real device proof validation. See
[project CLI](../PROJECT-CLI.md), [bundle guide](BUNDLE-GUIDE.md),
[developer scripts](../DEV-SCRIPTS.md) and [execution comparison](../EXECUTION-COMPARISON.md).
