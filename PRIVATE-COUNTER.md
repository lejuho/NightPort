# Mutable private-state witness fixture

> Current baseline: CLI rc.4 + APK/verifier rc.2. [Installation](FIRST-PASS.md) ·
> [Release status](RELEASE-STATUS.md). Build/check scripts below are source-checkout
> regression tools, not npm commands. rc.4 displays results in the running terminal;
> confirm the phone result, then Ctrl+C. Additional checkers are optional and may
> test fixture-specific properties beyond the summary. Rebuild binaries only when
> changing their source; the released components already contain this support.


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

## Source fixture execution

From the checkout root in WSL, with Compact 0.31.0 and the released APK/verifier:

```bash
node scripts/dev-session.mjs --fixture private-counter --usb
```

Results appear in the same terminal. After phone completion and Ctrl+C, optional
fixture-specific regression checks run from `report-server`:

```bash
node check-private-counter.mjs
```

Expected: 3 PASS, 3 independent proofs, 3 execution/state MATCH. The public calls
counter is 0 -> 1 -> 2 -> 3. Each successful circuit checked its private witness
count against 1, 2 or 3. This verifies this fixture, not every private state type.
Native proof verification is still per-call, not full on-chain transition or
cryptographic authentication of phone-reported execution data.

## Validation

The compiled fixture includes a PC reset control; a phone run must independently produce
and verify the expected proofs. Unit/mock tests alone do not establish this result.
See [release status](RELEASE-STATUS.md) for the scope of published validation.
