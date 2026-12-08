# Mutable private-state witness fixture

`counter-uint8` is a restricted test witness policy, not arbitrary JavaScript.
Example: `{"kind":"counter-uint8","field":"privateCounter"}`.
It reads the named field (missing = 0), increments once, returns the new value
as Uint<8>, and returns an updated private-state object. Stored counter values
are decimal strings. Overflow, noncanonical values and unsafe field names fail.

Three `advance(expected)` calls expect 1, 2, 3. The Compact circuit asserts the
witness result, then increments public `calls`. Resetting private state would
return 1 on step two and violate `NIGHTPORT_PRIVATE_COUNTER`.

The existing scenario bridge carries the updated private-state object. This
fixture tests an actual changing field, rather than only a mocked state codec.
Other private-state fields are retained. Kuira alpha05's witness-return format
uses `|` delimiters; this provider rejects private-state JSON containing `|`.
Arbitrary Map/class/function private values remain unsupported.

## Privacy scope

Use test data only. The PC comparison receives `privateTranscriptOutputs`, so
witness return values are available to the PC. This fixture also deliberately
uses known expected counts. It is not a secrecy or non-disclosure test. The raw
private-state object is not added to the upload by this extension, but witness
outputs and uploaded execution data can reveal private information. Error logs
are not a privacy boundary either.

## Run

Apply install.ps1 in Windows PowerShell, then rebuild/install the APK.
Rebuild the Rust verifier in WSL (adapterVersion 5 now recognizes the new policy):

```bash
cd /mnt/c/Users/USER/source/NightPort-organized/native-verifier || exit 1
export CARGO_TARGET_DIR="$HOME/.cache/nightport-native-verifier/target"
cargo test --locked && cargo build --release --locked
```

After success, stop the previous QR server and run:

```bash
cd /mnt/c/Users/USER/source/NightPort-organized/report-server || exit 1
node --test *.test.mjs && bash build-private-counter.sh
```

The script compiles Compact, packages the fixture, then runs a real PC-runtime
positive scenario and a private-state-reset rejection control before serving
the QR. Scan once and run on the phone. Afterwards:

```bash
node summarize-suites.mjs
node check-private-counter.mjs
```

Expected: 3 PASS, 3 independent proofs, 3 execution/state MATCH. The public calls
counter is 0 -> 1 -> 2 -> 3. Each successful circuit checked its private witness
count against 1, 2 or 3. This verifies this fixture, not every private state type.
Native proof verification is still per-call, not full on-chain transition or
cryptographic authentication of phone-reported execution data.

## Validation at patch delivery

Node regression tests: 85 passed. Android Kotlin compilation checked separately.
WSL is inaccessible from the patch-building environment, so the new Compact
fixture and Rust verifier must be compiled using the commands above. Actual
phone execution and the compiled-fixture PC reset control are pending that run.
