# NightPort: one bundle, multiple circuits

This extension selects a circuit by each case's `circuit` field throughout
packing, Android execution, key installation, upload validation and native
verification. The bundle retains every circuit descriptor and artifact.
The native adapter is version 4; rebuild both APK and native verifier.

## First fixture

`mobile-contracts/multi-counter.compact` exposes `increment()` and
`add(n: Uint<16>)`. The suite runs increment, add(5), add(0), add(65535),
increment again, with one QR and no APK replacement between cases.
Each case starts from fresh constructor state. These are independent tests,
not a sequence accumulating a shared counter.

## Apply and build (Windows PowerShell)

Run the supplied install.ps1 with `-Project` pointing to NightPort-organized.
It validates all original files before copying and saves overwritten files in
nightport-backups. CRLF/LF differences are accepted; other edits are not.

```powershell
cd "$env:USERPROFILE\source\NightPort-organized"
$env:JAVA_HOME = 'C:\Program Files\Java\jdk-17'
.\gradlew.bat :app:assembleDebug --console=plain
if ($LASTEXITCODE -ne 0) { throw 'APK build failed' }
$adb = "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe"
& $adb install -r '.\app\build\outputs\apk\debug\app-debug.apk'
if ($LASTEXITCODE -ne 0) { throw 'APK install failed' }
& $adb reverse tcp:8787 tcp:8787
```

## Native build and session (WSL)

Stop any previous server on port 8787 first.

```bash
cd /mnt/c/Users/USER/source/NightPort-organized/native-verifier || exit 1
export CARGO_TARGET_DIR="$HOME/.cache/nightport-native-verifier/target"
cargo test --locked && cargo build --release --locked
```

Only after that succeeds:

```bash
cd /mnt/c/Users/USER/source/NightPort-organized/report-server || exit 1
node --test *.test.mjs && bash build-multicircuit.sh
```

Scan the new QR in NightPort. The builder uses a fresh output directory each
time. In another WSL terminal:

```bash
cd /mnt/c/Users/USER/source/NightPort-organized/report-server || exit 1
node summarize-suites.mjs
node check-multicircuit.mjs
```

Expected suite: 5/5 PASS, 5 independent verifications, 5/5 execution MATCH.
The summary now includes circuitId. The control script selects the newest
multi-counter summary and requires PASS. It re-verifies one real proof per
circuit, then swaps transactions and verifier keys in temporary copies:
two baselines must pass and four substitutions must fail. Wrong keys have
their index hashes updated deliberately to exercise cryptographic verification,
not just file-integrity rejection. The original report files are preserved.
Results are saved as `cross-circuit-controls.json` beside the summary.
An explicit summary path and verifier binary may be passed as arguments.

## Scope and limits

- Pinned compactc 0.31.0, runtime 0.16.0, Kuira 0.1.0-alpha05.
- 1–16 exported proof-bearing impure circuits and 1–16 cases.
- No shared state between cases, cross-contract calls, asset transfers,
  constructor arguments or on-chain submission.
- Existing input types and fixed no-argument Uint<8> witnesses are preserved.
  Each case still supplies the compiler's full witness-name set.
- Native verification proves validity of the selected contract-call proof.
  It does not verify the whole ledger transition, fees or signatures.
- PC/phone execution comparison is a comparison of reported execution data;
  it is not an additional cryptographic binding of that data to the transaction.

## Validation before delivery

75 Node tests passed, including circuit-specific packing and selected verifier
routing (native calls mocked). Kotlin compilation of the NightPort classes
passed against cached Android/Kuira dependencies. Native Rust compilation,
Compact compilation and actual device proof tests must be run with the commands
above; they were not executed in the patch-building environment.
