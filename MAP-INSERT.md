# Ledger Map insertion scenario

> Current baseline: CLI rc.5 + APK/verifier rc.2. [Installation](FIRST-PASS.md) ·
> [Release status](RELEASE-STATUS.md). Build/check scripts below are source-checkout
> regression tools, not npm commands. rc.5 displays results in the running terminal;
> confirm the phone result, then Ctrl+C. Additional checkers are optional and may
> test fixture-specific properties beyond the summary. Rebuild binaries only when
> changing their source; the released components already contain this support.


Uses the existing sequential runner and released rc.2 APK/verifier adapter 5.
No additional patch installation or binary rebuild is needed.

The real Compact ledger `Map<Uint<64>, Uint<64>>` stores key 7 / value 42, reads
it on the next call, stores key 9 / value 99, then checks both entries. Every
lookup is guarded by a membership assertion. Insertion also asserts absence
first: this fixture tests insertion, not replacing an existing entry.

`steps` is a public progress counter, NOT the contents or size of the Map.
Map values are checked by the circuits. No generic Map snapshot/iteration UI is
added. This does not establish support for nested Maps or all key/value types.

In WSL, from report-server:

```bash
bash build-map.sh
# After phone completion and Ctrl+C, optional detailed regression checks:
node summarize-suites.mjs
node check-map.mjs
```

Before QR serving, check-map-reference runs the compiled fixture through the
PC runtime, then asserts rejection for a lookup after state reset and for a
wrong expected value. These controls are PC execution tests, not phone proofs.

Completion: four independently verified phone call proofs, four PC/phone
execution comparisons MATCH, progress 0 -> 1 -> 2 -> 3 -> 4. No on-chain
submission or full ledger-transition verification is performed.

Run the compiled-fixture controls and phone session on the environment being tested.
A prior report is not evidence for a new run.

API reference: https://docs.midnight.network/compact/reference/ledger-adt
This reference tracks newer releases; the build script explicitly uses 0.31.0.
