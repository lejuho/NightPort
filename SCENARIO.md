# Sequential state scenarios (v1)

The existing suite remains fresh-state-per-case by default. Add
`"scenario":{"mode":"sequential-v1","fields":["round"]}` to a tests.json
configuration and `"ledgerAfter":{"round":"6"}` to each case. Integer ledger
expectations are decimal strings; booleans and strings keep their JSON type.
All named fields must have an expectation at every step.

`examples/scenario-counter.tests.json` runs increment, add(5), increment.
Expected public ledger: 0 -> 1 -> 6 -> 7. Each step produces its own proof.

## Implementation

- PC reference runs the scenario in one worker, carrying public/private state.
- Android retains an independent native state clone between SDK executions.
  Each SDK invocation gets its own disposable clone. Private state is encoded
  and restored with explicit bigint/bytes/array/object tags.
- A bridge callback captures the post-state before the SDK releases its handles.
  It is test infrastructure, not an additional contract witness/proof input.
- Only after PC verification and execution/state comparison PASS is the pending
  state committed as the next step's input. Failures stop subsequent execution.
- Server rejects later uploads until all previous steps PASS. Unexecuted cases
  remain NOT_RUN, so a failed/stopped scenario cannot become a completed PASS.
- Retained and pending state handles are released when the scenario exits.

## Installation and test

Apply install.ps1 to NightPort-organized in Windows PowerShell. It validates
the base files before copying and creates a timestamped backup. Rebuild and
install the APK; the native verifier remains adapterVersion 4 and needs no
change if the multi-circuit test already passed.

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

Stop the old QR server, then in WSL:

```bash
cd /mnt/c/Users/USER/source/NightPort-organized/report-server || exit 1
node --test *.test.mjs && bash build-scenario.sh
```

Scan the new QR once and execute. In another WSL terminal in report-server:

```bash
node summarize-suites.mjs
node check-scenario.mjs
```

Expected: 3/3 PASS, 3 verified proofs, 3 execution/state MATCH, 0 -> 1 -> 6 -> 7.
To exercise fail-stop behavior, create a separate configuration with an argument
rejected by the circuit. PC reference generation rejects it before issuing a QR.
Unexpected device execution/proving/upload/comparison failures stop the run.

## Current limits

Pinned Compact 0.31.0/runtime 0.16.0/Kuira alpha05. No assets, cross-contract
calls, on-chain state imports, constructor arguments or expected-rejection
steps in sequential mode. Non-asset zswap-local state is recreated each step.
Public assertions support integer, Boolean and string fields only. Private
state supports plain records, arrays, bigint, Uint8Array, null, safe integers,
strings and booleans; maps/classes/functions are rejected. This is an in-memory
session, with no resume after process death. Kuira state-handle integration is
version-specific and must be revalidated on SDK upgrades.

Proof validity is independently checked per call. Reported before/after fields
are compared with PC execution; they are not cryptographically bound to the
uploaded proof by this tool. It does not prove that a sequence was accepted by
the chain, nor check full ledger validity/fees/signatures.

## Validation before device test

79 Node tests passed, including out-of-order upload rejection, fail-stop gating
and missing/reset/tampered ledger comparisons. The real precompiled Counter
was run with PC runtime 0.16.0 and produced 0 -> 1 -> 6 -> 7. Kotlin compilation
passed. The generated Android JS wrapper was exercised with a mock native state
pool, carrying public state and private bigint data. Actual Android execution,
native-handle lifetime behavior and proofs for this new scenario still require
the device test above; mock tests are not evidence of cryptographic validity.
